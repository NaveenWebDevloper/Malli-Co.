import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { connectDB } from "../lib/db.ts";
import { Product } from "../models/Product.ts";
import { Variant } from "../models/Variant.ts";
import { Media } from "../models/Media.ts";
import {
  extractGarmentColors,
  matchImagesToColors,
  type ImageColorProfile,
} from "../lib/color-image-matcher.ts";

function loadEnv() {
  if (process.env.MONGODB_URI || process.env.MONGODB_DIRECT_URI) return;

  for (const file of [".env.local", ".env"]) {
    const fullPath = path.resolve(process.cwd(), file);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, "utf-8");
      for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const [key, ...rest] = trimmed.split("=");
        if (key && rest.length > 0 && !process.env[key.trim()]) {
          process.env[key.trim()] = rest
            .join("=")
            .replace(/^["'](.*)["']$/, "$1")
            .trim();
        }
      }
      break;
    }
  }
}

async function loadImageBuffer(url: string): Promise<Buffer | null> {
  try {
    // 1. /api/media/<objectId>.ext -> directly from MongoDB Media collection
    const mediaMatch = url.match(/\/api\/media\/([a-f0-9]{24})/i);
    if (mediaMatch) {
      const mediaDoc = await Media.findById(mediaMatch[1]).lean();
      if (mediaDoc?.data) {
        return Buffer.isBuffer(mediaDoc.data)
          ? mediaDoc.data
          : Buffer.from(
              (mediaDoc.data as unknown as { buffer: ArrayBuffer }).buffer ||
                mediaDoc.data,
            );
      }
    }

    // 2. Local file in public/
    if (url.startsWith("/") && !url.startsWith("/api/")) {
      const localPath = path.resolve(process.cwd(), "public", url.replace(/^\/+/, ""));
      if (fs.existsSync(localPath)) {
        return fs.readFileSync(localPath);
      }
    }

    // 3. Remote HTTPS URL (ImageKit / R2 / etc.)
    if (url.startsWith("http://") || url.startsWith("https://")) {
      const res = await fetch(url);
      if (res.ok) {
        return Buffer.from(await res.arrayBuffer());
      }
    }
  } catch (err) {
    console.warn(`  [Warning] Failed to load image ${url}:`, err);
  }
  return null;
}

async function run() {
  loadEnv();
  const isApply = process.argv.includes("--apply");
  const modeLabel = isApply ? "APPLY (Writing to MongoDB)" : "DRY-RUN (Preview only)";

  console.log(`\n=== Automated Color-to-Variant Image Matcher (${modeLabel}) ===\n`);

  await connectDB();

  const products = await Product.find({ deletedAt: null, status: "ACTIVE" }).lean();
  let processedProducts = 0;
  let updatedProducts = 0;
  let updatedVariants = 0;

  for (const product of products) {
    const variants = await Variant.find({
      productId: product._id,
      deletedAt: null,
      status: "ACTIVE",
    }).lean();

    const colorGroups = new Map<string, typeof variants>();
    for (const v of variants) {
      const opts =
        v.options instanceof Map ? Object.fromEntries(v.options) : v.options || {};
      const colorName = (opts.Color || opts.color || "").trim();
      if (!colorName) continue;
      if (!colorGroups.has(colorName)) colorGroups.set(colorName, []);
      colorGroups.get(colorName)!.push(v);
    }

    const colorNames = Array.from(colorGroups.keys());
    const productImages = (product.images || []).filter(
      (img) => Boolean(img) && !img.includes("simulated_"),
    );

    if (colorNames.length <= 1 || productImages.length <= 1) {
      continue;
    }

    processedProducts++;
    console.log(`Product: ${product.name} (${product.slug})`);
    console.log(`  Colors (${colorNames.length}): ${colorNames.join(", ")}`);
    console.log(`  Images (${productImages.length})`);

    const hasSkinLikeHues = colorNames.some((c) =>
      /(cream|beige|tan|camel|biscuit|fawn|apricot|peach|ivory|taupe)/i.test(c),
    );
    const hasWhiteTarget = colorNames.some((c) =>
      /(white|cream|ivory|off white)/i.test(c),
    );

    const profiles: ImageColorProfile[] = [];
    for (const url of productImages) {
      const buf = await loadImageBuffer(url);
      if (!buf) continue;
      const extracted = await extractGarmentColors(buf, {
        allowSkinLikeHues: hasSkinLikeHues,
        whiteTargetExpected: hasWhiteTarget,
      });
      profiles.push({
        url,
        dominantHex: extracted.dominantHex,
        clusters: extracted.clusters,
      });
    }

    if (profiles.length <= 1) {
      console.log("  -> Skipped (fewer than 2 readable image buffers)\n");
      continue;
    }

    const assignments = matchImagesToColors(profiles, colorNames);
    const shortUrl = (u: string) => u.split("/").slice(-1)[0] || u;

    for (const a of assignments) {
      console.log(
        `  - ${a.color.padEnd(28)} -> [${a.images.map(shortUrl).join(", ")}] (sampled ${a.sampledHex || "n/a"}, dE=${a.matchDeltaE})`,
      );
    }

    if (isApply) {
      let productVariantWrites = 0;

      for (const assignment of assignments) {
        if (assignment.images.length === 0) continue;
        const groupVariants = colorGroups.get(assignment.color) || [];
        const targetIds = groupVariants.map((v) => v._id as mongoose.Types.ObjectId);

        if (targetIds.length > 0) {
          const res = await Variant.updateMany(
            { _id: { $in: targetIds } },
            { $set: { images: assignment.images } },
          );
          productVariantWrites += res.modifiedCount;
        }
      }

      if (productVariantWrites > 0) {
        updatedProducts++;
        updatedVariants += productVariantWrites;
      }
      console.log(`  ✓ Updated ${productVariantWrites} variant documents.\n`);
    } else {
      console.log("");
    }
  }

  console.log(
    `Summary: Analyzed ${processedProducts} multi-image/multi-color products.` +
      (isApply
        ? ` Modified ${updatedVariants} variants across ${updatedProducts} products.`
        : " Re-run with --apply to write changes to MongoDB."),
  );

  process.exit(0);
}

run().catch((err) => {
  console.error("Failed to match variant colors:", err);
  process.exit(1);
});

