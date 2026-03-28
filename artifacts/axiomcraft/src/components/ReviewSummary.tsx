/**
 * ReviewSummary — offline summary generated from actual review data.
 * No API calls. Derives avg rating and quotes top reviews locally.
 */
import { useState } from "react";
import { Sparkles, ChevronDown, ChevronUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { ReviewItem } from "@/hooks/use-reviews";

interface Props {
  reviews: ReviewItem[];
}

export function ReviewSummary({ reviews }: Props) {
  const [expanded, setExpanded] = useState(true);

  if (reviews.length === 0) return null;

  const avg = (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1);
  const verified = reviews.filter((r) => r.verified).length;
  const top = [...reviews].sort((a, b) => b.helpfulCount - a.helpfulCount)[0];
  const summary = `${reviews.length} operator${reviews.length !== 1 ? "s" : ""} reviewed this unit — average rating ${avg}/5. ${verified} verified purchase${verified !== 1 ? "s" : ""}. Top-rated insight: "${top?.body?.slice(0, 120)}…"`;

  return (
    <div className="border border-primary/30 rounded-sm bg-primary/5 p-4 mb-6">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="flex items-center gap-2 w-full text-left"
      >
        <Sparkles className="w-4 h-4 text-primary shrink-0" />
        <span className="font-heading text-sm font-semibold text-primary">Operator Consensus</span>
        <span className="ml-auto text-muted-foreground">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="summary-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="mt-3 pt-3 border-t border-primary/20">
              <p className="text-sm text-muted-foreground leading-relaxed">{summary}</p>
              <p className="text-[10px] text-muted-foreground/50 font-mono mt-2">
                Synthesized from {reviews.length} field report{reviews.length !== 1 ? "s" : ""} · Offline consensus engine
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
