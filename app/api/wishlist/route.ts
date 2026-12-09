import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import {
  WISHLIST_COOKIE_NAME,
  findWishlistReadOnly,
  enrichWishlist,
} from "../../../lib/wishlist.ts";

export async function GET() {
  const cookieStore = await cookies();
  const existingToken = cookieStore.get(WISHLIST_COOKIE_NAME)?.value || null;
  const session = await auth();
  const userId = session?.user?.id || null;

  const wishlistDoc = await findWishlistReadOnly({
    wishlistToken: existingToken,
    userId,
  });

  const enriched = await enrichWishlist(wishlistDoc);
  return NextResponse.json({ wishlist: enriched });
}

