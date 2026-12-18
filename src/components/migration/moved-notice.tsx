"use client";

import { ArrowRight, CheckCircle2, Store } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { MOVED_REDIRECT_SECONDS, TABWISE_POS_URL } from "@/lib/migration";

const NOTES = [
  "Sign-in with Sentrix SSO works the same way as before.",
  "Your day-to-day workflow stays the same: billing, bills, menu, inventory and reports are where you expect them.",
  "Your menu, bills, customers and reports are being carried over to Tabwise.",
  "Update your bookmarks and home-screen shortcuts to the new address.",
];

const TABWISE_HOST = new URL(TABWISE_POS_URL).host;

/** The notice shown on every old POS address. Sends staff to Tabwise after a countdown, or straight away. */
export function MovedNotice() {
  const [secondsLeft, setSecondsLeft] = useState(MOVED_REDIRECT_SECONDS);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (secondsLeft <= 0) {
      window.location.replace(TABWISE_POS_URL);
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [paused, secondsLeft]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground sm:px-8">
      <div className="w-full max-w-lg rounded-xl border bg-card p-6 text-card-foreground shadow-card sm:p-8">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Store className="size-6" aria-hidden />
        </span>

        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-balance">
          Thlush has moved to Tabwise, an upgraded unified platform
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This site is no longer in use. Everything now lives at{" "}
          <a href={TABWISE_POS_URL} className="font-medium text-foreground underline underline-offset-4">
            {TABWISE_HOST}
          </a>
          .
        </p>

        <h2 className="mt-6 text-sm font-semibold">What you need to know</h2>
        <ul className="mt-3 space-y-2.5">
          {NOTES.map((note) => (
            <li key={note} className="flex gap-2.5 text-sm">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>{note}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button asChild size="lg" className="sm:flex-1">
            <a href={TABWISE_POS_URL}>
              Go to Tabwise now
              <ArrowRight aria-hidden />
            </a>
          </Button>
          {paused ? null : (
            <Button variant="ghost" size="lg" onClick={() => setPaused(true)}>
              Stay on this page
            </Button>
          )}
        </div>

        {/* Only the stop is announced; a screen reader reading every tick would drown out the page. */}
        <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
          {paused ? (
            "Automatic redirect stopped. Use the button above when you're ready."
          ) : (
            <span aria-hidden>
              Taking you to Tabwise in <span className="tabular-nums">{secondsLeft}</span> second
              {secondsLeft === 1 ? "" : "s"}…
            </span>
          )}
        </p>
      </div>
    </main>
  );
}
