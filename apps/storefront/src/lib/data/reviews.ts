"use server";

import { reviewsApi, type ReviewPage } from "@lib/api/reviews";
import { sdk } from "@lib/config";
import { FetchError } from "@medusajs/js-sdk";
import { refresh, updateTag } from "next/cache";
import { getAuthHeaders } from "./cookies";

export type OwnReview = {
  id: string;
  rating: number;
  title: string | null;
  content: string;
  status: "pending" | "approved" | "rejected";
};

export type ReviewAccess =
  | { review: OwnReview; reason: "already_reviewed" }
  | {
      review: null;
      reason: "signed_out" | "not_purchased" | "not_delivered" | null;
    };

export type ReviewInput = { rating: number; title: string; content: string };

/** The first page of reviews. Null when it can't be loaded. */
export const listProductReviews = async (
  productId: string,
): Promise<ReviewPage | null> =>
  reviewsApi
    .list(productId, 0, {
      next: { revalidate: 60, tags: ["reviews"] },
      cache: "force-cache",
    })
    .catch((error) => {
      console.error("[Storefront] The reviews could not be loaded", error);
      return null;
    });

/** The customer's own review, or why they can't write one. */
export const getReviewAccess = async (
  productId: string,
): Promise<ReviewAccess> => {
  const signedOut = { review: null, reason: "signed_out" } as const;
  const headers = await getAuthHeaders();
  if (!headers.authorization) return signedOut;

  return sdk.client
    .fetch<ReviewAccess>("/store/reviews/me", {
      query: { product_id: productId },
      headers,
      cache: "no-store",
    })
    .catch((error) => {
      if (error instanceof FetchError && error.status === 401) return signedOut;
      throw error;
    });
};

/** Runs a change and returns the message to show when it fails. */
const changeReview = async (
  path: string,
  init: { method: "POST" | "DELETE"; body?: Record<string, unknown> },
): Promise<string | null> => {
  try {
    await sdk.client.fetch(path, { ...init, headers: await getAuthHeaders() });
  } catch (error) {
    const { status, message } = error as Partial<FetchError>;
    if (status === 401)
      return "Your session has expired. Please sign in again.";
    if (status === 400 && message) return message;
    return "Something went wrong and your change wasn't made. Please try again.";
  }
  updateTag("reviews");
  refresh();
  return null;
};

export const saveReview = async (
  productId: string,
  { rating, title, content }: ReviewInput,
  reviewId?: string,
) =>
  reviewId
    ? changeReview(`/store/reviews/${encodeURIComponent(reviewId)}`, {
        method: "POST",
        body: { rating, title, content },
      })
    : changeReview("/store/reviews", {
        method: "POST",
        body: { rating, title, content, product_id: productId },
      });

export const deleteReview = async (reviewId: string) =>
  changeReview(`/store/reviews/${encodeURIComponent(reviewId)}`, {
    method: "DELETE",
  });
