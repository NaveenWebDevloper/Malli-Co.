import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { connectDB } from "../../../../lib/db.ts";
import {
  WISHLIST_COOKIE_NAME,
  findWishlistReadOnly,
  enrichWishlist,
} from "../../../../lib/wishlist.ts";
import { RemoveWishlistItemSchema } from "../../../../lib/validations/wishlist.ts";

export async function DELETE(req: NextRequest) {
  await connectDB();
  const cookieStore = await cookies();
  const existingToken = cookieStore.get(WISHLIST_COOKIE_NAME)?.value || null;
  const session = await auth();
  const userId = session?.user?.id || null;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = RemoveWishlistItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const wishlistDoc = await findWishlistReadOnly({
    wishlistToken: existingToken,
    userId,
  });

  if (!wishlistDoc) {
    const empty = await enrichWishlist(null);
    return NextResponse.json({ success: true, wishlist: empty });
  }

  if (parsed.data.clearAll) {
    wishlistDoc.items = [];
    await wishlistDoc.save();
  } else if (parsed.data.productId) {
    wishlistDoc.items = wishlistDoc.items.filter(
      (item) => item.productId.toString() !== parsed.data.productId,
    );
    await wishlistDoc.save();
  }

  const enriched = await enrichWishlist(wishlistDoc);
  return NextResponse.json({ success: true, wishlist: enriched });
}

