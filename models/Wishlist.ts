import mongoose, { Schema, Document, Model } from "mongoose";

export interface IWishlistItem {
  productId: mongoose.Types.ObjectId;
  preferredVariantId?: mongoose.Types.ObjectId | null;
  preferredColor?: string | null;
  addedAt: Date;
}

export const WishlistItemSchema = new Schema<IWishlistItem>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    preferredVariantId: {
      type: Schema.Types.ObjectId,
      ref: "Variant",
      default: null,
    },
    preferredColor: {
      type: String,
      trim: true,
      default: null,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

export interface IWishlist extends Document {
  wishlistToken: string;
  userId?: mongoose.Types.ObjectId | null;
  items: IWishlistItem[];
  createdAt: Date;
  updatedAt: Date;
}

const WishlistSchema = new Schema<IWishlist>(
  {
    wishlistToken: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },
    items: {
      type: [WishlistItemSchema],
      default: [],
    },
  },
  { timestamps: true },
);

// Explicit schema indexes (Rule 4)
WishlistSchema.index({ updatedAt: -1 });
WishlistSchema.index({ "items.productId": 1 });

export const Wishlist: Model<IWishlist> =
  (mongoose?.models && mongoose.models.Wishlist) ||
  mongoose.model<IWishlist>("Wishlist", WishlistSchema);

export default Wishlist;

