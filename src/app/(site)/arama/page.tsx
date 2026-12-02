import type { Metadata } from "next";
import Link from "next/link";
import { FaSearch } from "react-icons/fa";
import { productCategories } from "@/data/content";
import { searchProducts } from "@/lib/search";
import { getSearchProducts } from "@/sanity/queries";

export const metadata: Metadata = {
  title: "Ürün Arama | Çevikeller",
  // Arama sonuç sayfaları arama motorlarında ayrı sayfa olarak çıkmasın
  robots: { index: false, follow: true },
};

export default async function SearchPage({ searchParams }: PageProps<"/arama">) {
  const raw = (await searchParams).q;
  const query = (Array.isArray(raw) ? raw[0] : raw ?? "").trim().slice(0, 100);
  const results = query ? searchProducts(await getSearchProducts(), query) : [];

  return (
    <div className="mx-auto max-w-6xl px-6 py-14">
      <h1 className="font-display text-3xl font-bold text-navy">Ürün Arama</h1>

      {/* JavaScript olmadan da çalışan basit arama formu */}
      <form action="/arama" className="mt-6 flex max-w-xl gap-2">
        <label className="flex flex-1 items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 focus-within:border-navy">
          <FaSearch className="h-3.5 w-3.5 text-ink/40" />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Ürün ara… (ör. klor, lamba, merdiven)"
            aria-label="Ürün ara"
            className="w-full bg-transparent text-sm outline-none"
          />
        </label>
        <button type="submit" className="rounded-full bg-sun px-6 py-2.5 font-display text-sm font-bold text-white">
          Ara
        </button>
      </form>

      {query && (
        <p className="mt-6 text-sm text-ink/60">
          &ldquo;{query}&rdquo; için {results.length > 0 ? `${results.length} ürün bulundu` : "sonuç bulunamadı"}.
        </p>
      )}

      {results.length > 0 && (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map(({ product, categoryName, matchedOptions }) => (
            <Link key={product._id} href={`/urunler/${product.slug}`}
              className="card-lift group flex gap-4 rounded-2xl border border-line bg-white p-4"
            >
              <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
                {product.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`${product.imageUrl}?w=200&h=200&fit=max`} alt={product.name} className="h-full w-full object-contain" />
                ) : (
                  <span className="text-xs text-ink/40">Fotoğraf yok</span>
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-medium text-teal-deep">{categoryName}</span>
                <span className="mt-0.5 block font-display text-base font-bold text-navy">{product.name}</span>
                {matchedOptions.length > 0 ? (
                  <span className="mt-1 block text-xs text-ink/60">Eşleşen çeşitler: {matchedOptions.join(", ")}</span>
                ) : (
                  product.description && <span className="mt-1 line-clamp-2 block text-xs text-ink/60">{product.description}</span>
                )}
                <span className="mt-2 block text-sm font-medium text-teal-deep group-hover:underline">İncele →</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Sonuç yoksa ya da arama yapılmadıysa kategorilere ve teklif asistanına yönlendir */}
      {results.length === 0 && (
        <div className="mt-8 rounded-2xl border border-line bg-surface p-6">
          <p className="text-sm text-ink/70">
            {query
              ? "Farklı bir kelime deneyebilir ya da kategorilere göz atabilirsiniz. Aradığınızı bulamazsanız bize sorun, tedarik edelim."
              : "Aramak istediğiniz ürünü yazın ya da kategorilere göz atın."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {productCategories.map((c) => (
              <Link key={c.slug} href={`/urunler#${c.slug}`}
                className="rounded-full border border-line bg-white px-4 py-1.5 text-sm text-navy hover:border-navy"
              >
                {c.name}
              </Link>
            ))}
          </div>
          {query && (
            <Link href="/iletisim" className="mt-5 inline-block text-sm font-medium text-teal-deep hover:underline">
              Bize ulaşın →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
