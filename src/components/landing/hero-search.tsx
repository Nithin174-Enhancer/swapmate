"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HeroSearch({ className }: { className?: string }) {
  const [query, setQuery] = React.useState("");
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/browse?q=${encodeURIComponent(trimmed)}` : "/browse");
  };

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className={
        className ??
        "flex w-full max-w-2xl items-center gap-2 rounded-md border border-line bg-surface p-1.5 shadow-card transition-[border-color,box-shadow] focus-within:border-brand-secondary focus-within:ring-3 focus-within:ring-brand-secondary/20"
      }
    >
      <Search className="ml-2.5 h-5 w-5 shrink-0 text-ink-subtle" aria-hidden="true" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search textbooks, calculators, headphones, bikes…"
        aria-label="Search marketplace items"
        className="h-10 min-w-0 flex-1 bg-transparent px-1 text-sm text-ink placeholder:text-ink-subtle focus:outline-none sm:text-[0.9375rem]"
      />
      <Button type="submit" size="default" className="shrink-0 px-5">
        Search
      </Button>
    </form>
  );
}
