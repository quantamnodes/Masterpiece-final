import { ReactNode, useEffect } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

export function Layout({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <div className="min-h-screen flex flex-col relative bg-background text-foreground overflow-x-hidden selection:bg-primary selection:text-primary-foreground">
      {/* Decorative layers — z-0, pointer-events-none, no extra nav backgrounds */}
      <div className="fixed inset-0 bg-grid-pattern pointer-events-none z-0 opacity-40" style={{ background: undefined }}></div>
      <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(circle_at_50%_-20%,var(--glow-5),transparent_50%)]"></div>
      {/* MODULE 1: Navbar rendered with no wrapping element — single layer only */}
      <Navbar />
      {/* V24 MODULE 1: Spacer exactly 64px — matches hard-locked navbar height */}
      <div aria-hidden="true" style={{ height: "64px", flexShrink: 0 }} />
      <main className="flex-1 relative z-10">
        {children}
      </main>
      <Footer />
    </div>
  );
}
