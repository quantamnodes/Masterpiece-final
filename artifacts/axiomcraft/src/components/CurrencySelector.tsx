/**
 * CurrencySelector — V19 Global Exchange Nexus dropdown.
 * Flags, locale-aware names, last-synced badge, sync toast.
 */
import { useState, useRef, useEffect } from "react";
import { ChevronDown, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocalizationStore } from "@/stores/localization-store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const POPULAR = ["BDT", "USD", "EUR", "GBP", "JPY", "CAD", "AUD", "INR", "CHF", "CNY"];

export function CurrencySelector() {
  const { currency, rates, lastUpdated, syncStatus, setCurrency, loadRates } = useLocalizationStore();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  /* Boot: load rates (triggers 72hr silent uplink if stale) */
  useEffect(() => { loadRates(); }, [loadRates]);

  /* Spice 4 — Toast when silent uplink succeeds */
  const prevSyncStatus = useRef(syncStatus);
  useEffect(() => {
    if (prevSyncStatus.current !== "synced" && syncStatus === "synced") {
      toast({
        title: "[!] EXCHANGE RATES SYNCHRONIZED VIA GLOBAL UPLINK",
        description: "Live rates loaded from open.er-api.com",
        className: "bg-card border-primary text-foreground font-mono",
      });
    }
    prevSyncStatus.current = syncStatus;
  }, [syncStatus, toast]);

  /* Close on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const info      = rates[currency];
  const allCodes  = Object.keys(rates);
  const popular   = POPULAR.filter(c => allCodes.includes(c));
  const rest      = allCodes.filter(c => !POPULAR.includes(c)).sort();

  /* Spice 10 — Last synced label */
  const syncedLabel = lastUpdated
    ? `Synced ${new Date(lastUpdated).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
    : "Using offline baseline rates";

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono text-muted-foreground hover:text-foreground border border-transparent hover:border-border/60 rounded-sm transition-all"
        title="Switch display currency"
      >
        <span className="text-sm">{info?.flag ?? "💱"}</span>
        <span>{currency}</span>
        {syncStatus === "syncing" && (
          <RefreshCw className="w-2.5 h-2.5 animate-spin text-primary/60" />
        )}
        <ChevronDown className={cn("w-3 h-3 transition-transform", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-1 w-56 bg-card border border-border rounded-sm shadow-2xl z-[9999] overflow-hidden"
          >
            <div className="max-h-72 overflow-y-auto scrollbar-dark">

              {/* Popular */}
              <div className="px-3 py-2 text-[10px] font-mono text-muted-foreground/60 uppercase tracking-widest">
                Popular
              </div>
              {popular.map(code => {
                const c = rates[code]!;
                return (
                  <CurrencyOption
                    key={code} code={code} info={c}
                    selected={currency === code}
                    onSelect={() => { setCurrency(code); setOpen(false); }}
                  />
                );
              })}

              {/* All remaining */}
              {rest.length > 0 && (
                <>
                  <div className="px-3 py-2 text-[10px] font-mono text-muted-foreground/60 uppercase tracking-widest border-t border-border mt-1 pt-2">
                    All Currencies
                  </div>
                  {rest.map(code => {
                    const c = rates[code]!;
                    return (
                      <CurrencyOption
                        key={code} code={code} info={c}
                        selected={currency === code}
                        onSelect={() => { setCurrency(code); setOpen(false); }}
                      />
                    );
                  })}
                </>
              )}
            </div>

            {/* Spice 10 — Last synced badge */}
            <div className="border-t border-border/50 px-3 py-2 flex items-center justify-between gap-2">
              <p className="font-mono text-[9px] text-muted-foreground/50 uppercase tracking-wider truncate">
                {syncedLabel}
              </p>
              {syncStatus === "syncing" && (
                <RefreshCw className="w-2.5 h-2.5 animate-spin text-primary/50 shrink-0" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CurrencyOption({ code, info, selected, onSelect }: {
  code:     string;
  info:     { symbol: string; name: string; rate: number; flag: string };
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        "w-full flex items-center gap-2.5 px-3 py-2 text-sm transition-colors text-left",
        selected ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted"
      )}
    >
      {/* Spice 2 — Flag + code */}
      <span className="text-base leading-none w-5 shrink-0 text-center">{info.flag}</span>
      <div className="flex-1 min-w-0">
        <div className="font-mono text-xs font-semibold leading-none">{code}</div>
        <div className="text-[10px] text-muted-foreground leading-tight truncate">{info.name}</div>
      </div>
      <span className="font-mono text-xs text-muted-foreground shrink-0">{info.symbol}</span>
    </button>
  );
}
