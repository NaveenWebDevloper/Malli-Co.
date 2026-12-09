import sharp from "sharp";
import { parseColorComponents } from "./colors.ts";

export type LabColor = [number, number, number];

export interface ExtractedColorCluster {
  rgb: [number, number, number];
  hex: string;
  lab: LabColor;
  ratio: number;
}

export interface ImageColorProfile {
  url: string;
  dominantHex: string;
  clusters: ExtractedColorCluster[];
}

export interface ColorImageAssignment {
  color: string;
  images: string[];
  primaryImage: string | null;
  sampledHex: string | null;
  matchDeltaE: number;
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [163, 151, 131];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function rgbToLab(rgb: [number, number, number]): LabColor {
  let [r, g, b] = rgb.map((c) => c / 255);
  r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
  g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
  b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;

  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.0;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function hexToLab(hex: string): LabColor {
  return rgbToLab(hexToRgb(hex));
}

export function deltaE76(a: LabColor, b: LabColor): number {
  const dl = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dl * dl + da * da + db * db);
}

function isLikelySkinTone(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < 95 || r <= g || g <= b) return false;
  if (r - min < 18 || Math.abs(r - g) < 12) return false;
  const sat = max === 0 ? 0 : (max - min) / max;
  return sat >= 0.18 && sat <= 0.56 && r >= 135 && g >= 85 && b >= 55;
}

/**
 * Extracts dominant garment foreground colors in CIELAB space from a product photo buffer.
 * Masks out studio white/grey backdrops and weights the central apparel torso/garment area.
 */
export async function extractGarmentColors(
  inputBuffer: Buffer,
  options?: { allowSkinLikeHues?: boolean; whiteTargetExpected?: boolean },
): Promise<{ dominantHex: string; clusters: ExtractedColorCluster[] }> {
  const width = 96;
  const height = 120;

  const { data } = await sharp(inputBuffer, { failOn: "none" })
    .rotate()
    .resize(width, height, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Estimate studio backdrop color from outer border strip
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgCount = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isBorder = y < 6 || y >= height - 6 || x < 6 || x >= width - 6;
      if (!isBorder) continue;
      const idx = (y * width + x) * 3;
      bgR += data[idx];
      bgG += data[idx + 1];
      bgB += data[idx + 2];
      bgCount++;
    }
  }

  const bgRgb: [number, number, number] =
    bgCount > 0 ? [bgR / bgCount, bgG / bgCount, bgB / bgCount] : [250, 250, 250];
  const bgLab = rgbToLab(bgRgb);
  const bgMax = Math.max(...bgRgb);
  const bgMin = Math.min(...bgRgb);
  const bgIsNeutral = bgMax - bgMin < 24 && bgMax > 175;

  // Quantize garment pixels into 16x16x16 bins
  const bins = new Map<
    string,
    { rSum: number; gSum: number; bSum: number; weight: number }
  >();

  let totalWeight = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Skip outer margins
      if (y < 14 || y > height - 6 || x < 10 || x > width - 10) continue;

      const idx = (y * width + x) * 3;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const chroma = max - min;

      // Skip bright studio background unless product explicitly expects White/Cream
      if (!options?.whiteTargetExpected && min > 218 && chroma < 24) {
        continue;
      }

      const pxLab = rgbToLab([r, g, b]);
      if (bgIsNeutral && deltaE76(pxLab, bgLab) < 15) {
        continue;
      }

      if (!options?.allowSkinLikeHues && isLikelySkinTone(r, g, b)) {
        continue;
      }

      // Higher weight in central torso/garment area, favor colored pigments on patterned garments
      const inCenterTorso = y >= 28 && y <= 104 && x >= 20 && x <= width - 20;
      const w = inCenterTorso ? (chroma > 28 ? 3.0 : 1.2) : chroma > 28 ? 1.5 : 0.6;

      const qr = r >> 4;
      const qg = g >> 4;
      const qb = b >> 4;
      const key = `${qr}-${qg}-${qb}`;

      const entry = bins.get(key) || { rSum: 0, gSum: 0, bSum: 0, weight: 0 };
      entry.rSum += r * w;
      entry.gSum += g * w;
      entry.bSum += b * w;
      entry.weight += w;
      bins.set(key, entry);
      totalWeight += w;
    }
  }

  // Fallback pass without strict white/skin filtering if image masked too aggressively
  if (totalWeight === 0) {
    for (let y = 26; y < height - 10; y++) {
      for (let x = 22; x < width - 22; x++) {
        const idx = (y * width + x) * 3;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
        const entry = bins.get(key) || { rSum: 0, gSum: 0, bSum: 0, weight: 0 };
        entry.rSum += r;
        entry.gSum += g;
        entry.bSum += b;
        entry.weight += 1;
        bins.set(key, entry);
        totalWeight += 1;
      }
    }
  }

  const rawClusters: ExtractedColorCluster[] = Array.from(bins.values())
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 12)
    .map((entry) => {
      const rgb: [number, number, number] = [
        entry.rSum / entry.weight,
        entry.gSum / entry.weight,
        entry.bSum / entry.weight,
      ];
      return {
        rgb,
        hex: toHex(rgb[0], rgb[1], rgb[2]),
        lab: rgbToLab(rgb),
        ratio: entry.weight / Math.max(1, totalWeight),
      };
    });

  // Merge neighboring bins within deltaE < 16
  const merged: ExtractedColorCluster[] = [];
  for (const cluster of rawClusters) {
    const existing = merged.find((m) => deltaE76(m.lab, cluster.lab) < 16);
    if (existing) {
      const combinedRatio = existing.ratio + cluster.ratio;
      const newRgb: [number, number, number] = [
        (existing.rgb[0] * existing.ratio + cluster.rgb[0] * cluster.ratio) / combinedRatio,
        (existing.rgb[1] * existing.ratio + cluster.rgb[1] * cluster.ratio) / combinedRatio,
        (existing.rgb[2] * existing.ratio + cluster.rgb[2] * cluster.ratio) / combinedRatio,
      ];
      existing.rgb = newRgb;
      existing.hex = toHex(newRgb[0], newRgb[1], newRgb[2]);
      existing.lab = rgbToLab(newRgb);
      existing.ratio = combinedRatio;
    } else {
      merged.push({ ...cluster });
    }
  }

  merged.sort((a, b) => b.ratio - a.ratio);
  const topClusters = merged.slice(0, 4);

  return {
    dominantHex: topClusters[0]?.hex || "#A39783",
    clusters: topClusters,
  };
}

/**
 * Scores perceptual CIELAB distance between an image's extracted clusters and a named color.
 * Handles two-tone names (e.g. "Brown & Mustard") by scoring against all target components.
 */
export function computeImageColorDistance(
  profile: ImageColorProfile,
  colorName: string,
): number {
  const componentHexes = parseColorComponents(colorName);
  const componentLabs = componentHexes.map(hexToLab);

  if (profile.clusters.length === 0) return 999;

  if (componentLabs.length === 1) {
    const targetLab = componentLabs[0];
    // Favor primary dominant cluster while still considering secondary pigment
    let best = Infinity;
    for (let i = 0; i < Math.min(3, profile.clusters.length); i++) {
      const c = profile.clusters[i];
      const d = deltaE76(targetLab, c.lab) + i * 6;
      if (d < best) best = d;
    }
    return best;
  }

  // Compound color (e.g. "Maroon & Mustard"): average best distance of both targets
  let total = 0;
  for (const targetLab of componentLabs) {
    let bestComponentDist = Infinity;
    for (let i = 0; i < Math.min(4, profile.clusters.length); i++) {
      const d = deltaE76(targetLab, profile.clusters[i].lab) + i * 3;
      if (d < bestComponentDist) bestComponentDist = d;
    }
    total += bestComponentDist;
  }
  return total / componentLabs.length;
}

/**
 * Finds minimum-cost assignment from images to colors (handling N <= 16 cleanly).
 * - Guarantees 1 distinct primary photo per color whenever `images.length >= colors.length`.
 * - Assigns extra angle shots to their closest matching color bucket.
 * - Matches each photo to a unique color cleanly when `images.length < colors.length`.
 */
export function matchImagesToColors(
  profiles: ImageColorProfile[],
  colorNames: string[],
): ColorImageAssignment[] {
  if (colorNames.length === 0) return [];
  if (profiles.length <= 1) {
    const fallbackUrl = profiles[0]?.url || null;
    return colorNames.map((color) => ({
      color,
      images: fallbackUrl ? [fallbackUrl] : [],
      primaryImage: fallbackUrl,
      sampledHex: null,
      matchDeltaE: 0,
    }));
  }

  const numImgs = profiles.length;
  const numCols = colorNames.length;
  const costMatrix: number[][] = profiles.map((p) =>
    colorNames.map((c) => computeImageColorDistance(p, c)),
  );

  // Hungarian / Munkres algorithm padded to square max(numImgs, numCols)
  const size = Math.max(numImgs, numCols);
  const INF = 1e6;
  const matrix: number[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) =>
      r < numImgs && c < numCols ? costMatrix[r][c] : INF,
    ),
  );

  // Standard 1-indexed O(n^3) Hungarian algorithm
  const u = new Array<number>(size + 1).fill(0);
  const v = new Array<number>(size + 1).fill(0);
  const p = new Array<number>(size + 1).fill(0);
  const way = new Array<number>(size + 1).fill(0);

  for (let i = 1; i <= size; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(size + 1).fill(Infinity);
    const used = new Array<boolean>(size + 1).fill(false);

    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;

      for (let j = 1; j <= size; j++) {
        if (!used[j]) {
          const cur = matrix[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j] < delta) {
            delta = minv[j];
            j1 = j;
          }
        }
      }

      for (let j = 0; j <= size; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }

      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }

  // Extract 1-to-1 primary matches
  const assignedImageForColor = new Map<number, number>(); // colorIdx -> imgIdx
  const assignedColorForImage = new Map<number, number>(); // imgIdx -> colorIdx

  for (let j = 1; j <= size; j++) {
    const rowIdx = p[j] - 1;
    const colIdx = j - 1;
    if (rowIdx >= 0 && rowIdx < numImgs && colIdx >= 0 && colIdx < numCols) {
      assignedImageForColor.set(colIdx, rowIdx);
      assignedColorForImage.set(rowIdx, colIdx);
    }
  }

  // Group images per color
  const colorImageLists: string[][] = colorNames.map(() => []);
  const primaryDeltaEs: number[] = colorNames.map(() => 999);

  for (let colIdx = 0; colIdx < numCols; colIdx++) {
    const imgIdx = assignedImageForColor.get(colIdx);
    if (imgIdx !== undefined) {
      const dist = costMatrix[imgIdx][colIdx];
      // When fewer images exist than colors, skip clearly mismatched pairings
      if (numImgs < numCols && dist > 45) {
        continue;
      }
      colorImageLists[colIdx].push(profiles[imgIdx].url);
      primaryDeltaEs[colIdx] = dist;
    }
  }

  // Distribute remaining extra images (when numImgs > numCols) to closest matching color
  for (let imgIdx = 0; imgIdx < numImgs; imgIdx++) {
    if (assignedColorForImage.has(imgIdx)) continue;
    let bestCol = 0;
    let bestCost = Infinity;
    for (let colIdx = 0; colIdx < numCols; colIdx++) {
      if (costMatrix[imgIdx][colIdx] < bestCost) {
        bestCost = costMatrix[imgIdx][colIdx];
        bestCol = colIdx;
      }
    }
    colorImageLists[bestCol].push(profiles[imgIdx].url);
  }

  return colorNames.map((color, colIdx) => {
    const matchedUrls = colorImageLists[colIdx];
    const primaryUrl = matchedUrls[0] || null;
    const primaryProfile = primaryUrl
      ? profiles.find((pr) => pr.url === primaryUrl)
      : undefined;

    return {
      color,
      images: matchedUrls,
      primaryImage: primaryUrl,
      sampledHex: primaryProfile?.dominantHex || null,
      matchDeltaE: Math.round(primaryDeltaEs[colIdx] * 10) / 10,
    };
  });
}
