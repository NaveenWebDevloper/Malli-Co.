import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { connectDB } from "../../../../lib/db.ts";
import {
  WISHLIST_COOKIE_NAME,
  getOrCreateWishlist,
  toggleWishlistProduct,
  enrichWishlist,
} from "../../../../lib/wishlist.ts";
import { ToggleWishlistSchema } from "../../../../lib/validations/wishlist.ts";

export async function POST(req: NextRequest) {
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

  const parsed = ToggleWishlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const wishlistDoc = await getOrCreateWishlist({
    wishlistToken: existingToken,
    userId,
  });

  const { added, foundProduct } = await toggleWishlistProduct(wishlistDoc, parsed.data);
  if (!foundProduct) {
    return NextResponse.json(
      { error: "Product not found or unavailable" },
      { status: 404 },
    );
  }

  const enriched = await enrichWishlist(wishlistDoc);
  const response = NextResponse.json({
    success: true,
    added,
    wishlist: enriched,
  });

  if (!existingToken || existingToken !== wishlistDoc.wishlistToken) {
    response.cookies.set(WISHLIST_COOKIE_NAME, wishlistDoc.wishlistToken, {
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      httpOnly: true,
      sameSite: "lax",
    });
  }

  return response;
}

