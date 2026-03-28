/**
 * useReviews — offline-first review store backed by localStorage.
 *
 * On first boot seeds from /reviews.json into axiom_reviews.
 * Subsequent calls read/write axiom_reviews directly.
 * Votes are persisted in axiom_review_votes as { [reviewId]: boolean | null }.
 */
import { useState, useEffect, useCallback } from "react";

const REVIEWS_KEY = "axiom_reviews";
const VOTES_KEY = "axiom_review_votes";
const SEEDED_KEY = "axiom_reviews_seeded";

export interface ReviewItem {
  id: number;
  productId: number;
  rating: number;
  title: string;
  body: string;
  reviewer: string;
  tier: string;
  verified: boolean;
  photoUrl: string | null;
  helpfulCount: number;
  unhelpfulCount: number;
  createdAt: string;
}

function readAllReviews(): ReviewItem[] {
  try {
    const raw = localStorage.getItem(REVIEWS_KEY);
    if (raw) return JSON.parse(raw) as ReviewItem[];
  } catch {}
  return [];
}

function writeAllReviews(reviews: ReviewItem[]): void {
  try {
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
  } catch {}
}

function readVotes(): Record<number, boolean | null> {
  try {
    const raw = localStorage.getItem(VOTES_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {};
}

function writeVotes(votes: Record<number, boolean | null>): void {
  try {
    localStorage.setItem(VOTES_KEY, JSON.stringify(votes));
  } catch {}
}

async function seedIfNeeded(): Promise<void> {
  if (localStorage.getItem(SEEDED_KEY)) return;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}reviews.json`);
    if (!res.ok) return;
    const data: ReviewItem[] = await res.json();
    writeAllReviews(data);
    localStorage.setItem(SEEDED_KEY, "1");
  } catch {}
}

export function useProductReviews(productId: number) {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [votes, setVotes] = useState<Record<number, boolean | null>>({});

  const reload = useCallback(() => {
    const all = readAllReviews();
    const filtered = all.filter((r) => r.productId === productId);
    setReviews(filtered);
    setVotes(readVotes());
  }, [productId]);

  useEffect(() => {
    setIsLoading(true);
    seedIfNeeded().then(() => {
      reload();
      setIsLoading(false);
    });
  }, [productId, reload]);

  const addReview = useCallback(
    (draft: { rating: number; title: string; body: string; photoUrl: string }) => {
      const all = readAllReviews();
      const maxId = all.reduce((m, r) => Math.max(m, r.id), 0);
      const newReview: ReviewItem = {
        id: maxId + 1,
        productId,
        rating: draft.rating,
        title: draft.title,
        body: draft.body,
        reviewer: "OPERATOR_ANON",
        tier: "BRONZE OPERATOR",
        verified: false,
        photoUrl: draft.photoUrl || null,
        helpfulCount: 0,
        unhelpfulCount: 0,
        createdAt: new Date().toISOString(),
      };
      const updated = [newReview, ...all];
      writeAllReviews(updated);
      setReviews((prev) => [newReview, ...prev]);
      return newReview;
    },
    [productId],
  );

  const castVote = useCallback(
    (reviewId: number, isHelpful: boolean) => {
      const current = readVotes();
      const prev = current[reviewId];
      const toggled = prev === isHelpful ? null : isHelpful;
      current[reviewId] = toggled;
      writeVotes(current);
      setVotes({ ...current });

      const all = readAllReviews();
      const updated = all.map((r) => {
        if (r.id !== reviewId) return r;
        let h = r.helpfulCount;
        let u = r.unhelpfulCount;
        if (prev === true) h = Math.max(0, h - 1);
        if (prev === false) u = Math.max(0, u - 1);
        if (toggled === true) h += 1;
        if (toggled === false) u += 1;
        return { ...r, helpfulCount: h, unhelpfulCount: u };
      });
      writeAllReviews(updated);
      setReviews(updated.filter((r) => r.productId === productId));
    },
    [productId],
  );

  return { reviews, isLoading, votes, addReview, castVote };
}
