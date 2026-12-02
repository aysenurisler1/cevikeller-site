"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FaSearch } from "react-icons/fa";
import type { SearchSuggestion } from "@/app/api/search/route";

// Menüdeki arama kutusu. Yazdıkça ilgili ürünleri önerir; Enter'a basınca tüm sonuçlar sayfasına gider.
export default function SearchBox({ autoFocus = false, onNavigate }: { autoFocus?: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  // Sonuçlar hangi aramaya aitse onunla birlikte saklanır; eski aramanın sonuçları gösterilmez
  const [response, setResponse] = useState<{ q: string; results: SearchSuggestion[]; total: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const trimmed = query.trim();
  const current = response?.q === trimmed ? response : null;
  const results = current?.results ?? [];
  const total = current?.total ?? 0;

  // Her tuşta istek atmamak için yazmayı bıraktıktan kısa süre sonra aranır
  useEffect(() => {
    if (trimmed.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal });
        const data = await res.json();
        setResponse({ q: trimmed, results: data.results ?? [], total: data.total ?? 0 });
        setActive(-1);
      } catch {
        // Yeni harf yazıldığında eski istek iptal edilir; bu bir hata değildir
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  // Kutunun dışına tıklanınca öneriler kapansın
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function go(href: string) {
    setOpen(false);
    setQuery("");
    onNavigate?.();
    router.push(href);
  }

  function submit() {
    if (active >= 0 && results[active]) return go(`/urunler/${results[active].slug}`);
    if (query.trim()) go(`/arama?q=${encodeURIComponent(query.trim())}`);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, -1));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const showList = open && trimmed.length >= 2;

  return (
    <div ref={boxRef} className="relative w-full">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-white ring-1 ring-white/15 focus-within:bg-white focus-within:text-ink focus-within:ring-sun">
          <FaSearch className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <input
            type="search"
            value={query}
            autoFocus={autoFocus}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder="Ürün ara… (ör. klor, lamba, merdiven)"
            aria-label="Ürün ara"
            aria-controls={listId}
            aria-expanded={showList}
            aria-autocomplete="list"
            role="combobox"
            className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-current placeholder:opacity-60"
          />
        </label>
      </form>

      {showList && (
        <div className="absolute top-full right-0 left-0 z-50 mt-2 min-w-[320px] overflow-hidden rounded-2xl border border-line bg-white text-ink shadow-2xl">
          {!current ? (
            <p className="px-4 py-3 text-sm text-ink/60">Aranıyor…</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-ink/60">
              &ldquo;{trimmed}&rdquo; ile ilgili ürün bulunamadı.
            </p>
          ) : (
            <ul id={listId} role="listbox">
              {results.map((r, i) => (
                <li key={r.slug} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(`/urunler/${r.slug}`)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left ${i === active ? "bg-slate-100" : ""}`}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white">
                      {r.imageUrl ? (
                        // Küçük önizleme; Sanity zaten boyutlandırılmış görsel veriyor
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.imageUrl} alt="" className="h-full w-full object-contain" />
                      ) : (
                        <FaSearch className="h-3.5 w-3.5 text-ink/30" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-navy">{r.name}</span>
                      <span className="block truncate text-xs text-ink/55">
                        {r.matchedOptions.length > 0 ? r.matchedOptions.join(", ") : r.categoryName}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {total > 0 && (
            <button
              type="button"
              onClick={() => go(`/arama?q=${encodeURIComponent(query.trim())}`)}
              className="block w-full border-t border-line bg-slate-50 px-4 py-2.5 text-left text-sm font-medium text-teal-deep hover:bg-slate-100"
            >
              Tüm sonuçları gör ({total}) →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
