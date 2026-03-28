/**
 * ReviewVoteButtons — offline-first helpfulness voting.
 * Votes are persisted in axiom_review_votes via parent (useProductReviews).
 */
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUserStore } from "@/store/user-store";

interface Props {
  reviewId: number;
  helpful: number;
  unhelpful: number;
  myVote: boolean | null;
  onVote: (reviewId: number, isHelpful: boolean) => void;
}

export function ReviewVoteButtons({ reviewId, helpful, unhelpful, myVote, onVote }: Props) {
  const { user } = useUserStore();

  return (
    <div className="flex items-center gap-3 mt-3">
      <span className="text-xs text-muted-foreground font-mono">Helpful?</span>
      <button
        onClick={() => onVote(reviewId, true)}
        disabled={!user}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border text-xs font-mono transition-all",
          myVote === true
            ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
            : "border-border text-muted-foreground hover:border-emerald-500/50 hover:text-emerald-400",
          !user && "opacity-40 cursor-not-allowed",
        )}
      >
        <ThumbsUp className="w-3 h-3" />
        <span>{helpful}</span>
      </button>
      <button
        onClick={() => onVote(reviewId, false)}
        disabled={!user}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border text-xs font-mono transition-all",
          myVote === false
            ? "border-[#F04444] bg-[#F04444]/10 text-[#F04444]"
            : "border-border text-muted-foreground hover:border-[#F04444]/50 hover:text-[#F04444]",
          !user && "opacity-40 cursor-not-allowed",
        )}
      >
        <ThumbsDown className="w-3 h-3" />
        <span>{unhelpful}</span>
      </button>
      {!user && (
        <span className="text-[10px] text-muted-foreground font-mono">Sign in to vote</span>
      )}
    </div>
  );
}
