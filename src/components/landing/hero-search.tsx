"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function HeroSearch() {
  const [query, setQuery] = React.useState("");
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/browse?q=${encodeURIComponent(trimmed)}` : "/browse");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-xl items-center gap-2 rounded-2xl border border-stone-200 bg-white p-2 shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-[#0D9488]/30 dark:border-stone-800 dark:bg-stone-900"
    >
      <Search className="ml-3 h-5 w-5 shrink-0 text-stone-400" aria-hidden="true" />
      <Input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search espresso machines, bikes, books, tools..."
        aria-label="Search available items"
        className="border-0 bg-transparent px-2 shadow-none focus-visible:ring-0"
      />
      <Button type="submit" className="shrink-0 rounded-xl px-5">
        Search
      </Button>
    </form>
  );
}
