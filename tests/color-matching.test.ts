import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { getColorHex, parseColorComponents } from "../lib/colors.ts";
import {
  extractGarmentColors,
  matchImagesToColors,
  rgbToLab,
  type ImageColorProfile,
} from "../lib/color-image-matcher.ts";

async function makeStudioGarmentPng(garmentRgb: [number, number, number]): Promise<Buffer> {
  const width = 60;
  const height = 80;
  const raw = Buffer.alloc(width * height * 3);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      const inGarment = y >= 22 && y <= 68 && x >= 16 && x <= 44;
      if (inGarment) {
        raw[idx] = garmentRgb[0];
        raw[idx + 1] = garmentRgb[1];
        raw[idx + 2] = garmentRgb[2];
      } else {
        // White studio background
        raw[idx] = 250;
        raw[idx + 1] = 250;
        raw[idx + 2] = 250;
      }
    }
  }

  return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

test("Color Palette & Compound Color Parsing", () => {
  assert.equal(getColorHex("Pink"), "#EC4899");
  assert.equal(getColorHex("Emerald Green"), "#059669");
  assert.equal(getColorHex("Dusty Pink & Grey."), "#DCAE96");

  const multi = parseColorComponents("Green & White with floral checks");
  assert.deepEqual(multi, ["#15803D", "#FFFFFF"]);

  const compound = parseColorComponents("Maroon & Mustard");
  assert.deepEqual(compound, ["#800000", "#D4AF37"]);
});

test("extractGarmentColors masks studio white background and isolates dress pixels", async () => {
  const pinkDress = await makeStudioGarmentPng([210, 20, 95]); // Vibrant magenta-pink dress
  const extracted = await extractGarmentColors(pinkDress);

  assert.ok(extracted.clusters.length > 0);
  const [r, g, b] = extracted.clusters[0].rgb;
  assert.ok(r > 180 && g < 60 && b > 60, `Expected pink pixels, got [${r},${g},${b}]`);
});

test("matchImagesToColors matches distinct dress photos 1-to-1 regardless of order", () => {
  const makeProfile = (url: string, rgb: [number, number, number]): ImageColorProfile => ({
    url,
    dominantHex: "#000000",
    clusters: [{ rgb, hex: "#000000", lab: rgbToLab(rgb), ratio: 1 }],
  });

  // Intentionally scrambled image order: Green first, Orange second, Pink third
  const profiles: ImageColorProfile[] = [
    makeProfile("/img-green.webp", [6, 110, 72]),
    makeProfile("/img-orange.webp", [215, 65, 25]),
    makeProfile("/img-pink.webp", [215, 25, 110]),
  ];

  const assignments = matchImagesToColors(profiles, ["Orange", "Pink", "Green"]);
  const map = new Map(assignments.map((a) => [a.color, a.images]));

  assert.deepEqual(map.get("Orange"), ["/img-orange.webp"]);
  assert.deepEqual(map.get("Pink"), ["/img-pink.webp"]);
  assert.deepEqual(map.get("Green"), ["/img-green.webp"]);
});

test("matchImagesToColors distributes extra angle photos and avoids severe mismatches when fewer photos exist", () => {
  const makeProfile = (url: string, rgb: [number, number, number]): ImageColorProfile => ({
    url,
    dominantHex: "#000000",
    clusters: [{ rgb, hex: "#000000", lab: rgbToLab(rgb), ratio: 1 }],
  });

  const fewerImgs: ImageColorProfile[] = [
    makeProfile("/black.jpg", [20, 20, 22]),
    makeProfile("/brown.jpg", [110, 62, 42]),
  ];

  const fewerResult = matchImagesToColors(fewerImgs, ["Black", "Brown", "Green"]);
  const fewerMap = new Map(fewerResult.map((a) => [a.color, a.images]));
  assert.deepEqual(fewerMap.get("Black"), ["/black.jpg"]);
  assert.deepEqual(fewerMap.get("Brown"), ["/brown.jpg"]);
  assert.deepEqual(fewerMap.get("Green"), []);
});

