"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const SPLASH_MAX_MS = 2000;

export default function Home() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), SPLASH_MAX_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="relative flex flex-1 flex-col">
      <div
        aria-hidden={!showSplash}
        className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background transition-opacity duration-300 ${
          showSplash ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-border border-t-brand" />
        <span className="text-sm font-semibold tracking-wide text-brand">
          BiasharaBooks
        </span>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-6 bg-gradient-to-b from-brand/10 via-background to-background p-16 text-center">
        <h1 className="text-3xl font-bold text-foreground">
          Biashara<span className="text-brand">Books</span>
        </h1>
        <p className="max-w-md text-zinc-600 dark:text-zinc-400">
          Invoicing starter for Kenyan SMEs and freelancers.
        </p>
        <Link
          href="/login"
          className="rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-brand-foreground shadow-sm transition hover:opacity-90"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
