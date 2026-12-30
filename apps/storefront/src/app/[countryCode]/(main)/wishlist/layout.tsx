import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "The products you saved for later.",
  robots: { index: false },
};

export default function WishlistLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
