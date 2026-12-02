import { NextResponse } from "next/server";
import { searchProducts } from "@/lib/search";
import { getSearchProducts } from "@/sanity/queries";

export type SearchSuggestion = {
  name: string;
  slug: string;
  categoryName: string;
  imageUrl?: string;
  matchedOptions: string[];
};

const SUGGESTION_LIMIT = 6;

// Menüdeki arama kutusu yazıldıkça açılan öneri listesi: /api/search?q=klor
export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 100);
  if (query.trim().length < 2) return NextResponse.json({ results: [], total: 0 });

  const all = searchProducts(await getSearchProducts(), query);
  const results: SearchSuggestion[] = all.slice(0, SUGGESTION_LIMIT).map((r) => ({
    name: r.product.name,
    slug: r.product.slug,
    categoryName: r.categoryName,
    imageUrl: r.product.imageUrl ? `${r.product.imageUrl}?w=96&h=96&fit=max` : undefined,
    matchedOptions: r.matchedOptions,
  }));

  return NextResponse.json({ results, total: all.length });
}
