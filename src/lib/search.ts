import { productCategories } from "@/data/content";
import type { SearchableProduct } from "@/sanity/queries";

// ─── Metin hazırlama ────────────────────────────────────────────

const TR_FOLD: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

// "Sıvı pH Düşürücü" → "sivi ph dusurucu". Türkçe karakter ve büyük/küçük harf farkı aramayı etkilemesin.
export function normalize(text: string) {
  return text
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşüâîû]/g, (c) => TR_FOLD[c])
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const STOPWORDS = new Set(["ve", "ile", "icin", "bir", "bu", "da", "de", "mi", "en", "cok", "gibi", "olan", "veya", "ya"]);

function tokenize(text: string) {
  return normalize(text)
    .split(" ")
    .filter((t) => (t.length >= 2 || /^\d+$/.test(t)) && !STOPWORDS.has(t));
}

// ─── İlişkili kelimeler ─────────────────────────────────────────
// Aranan kelime bu listedekilere benziyorsa, yanındaki kelimeler de daha düşük ağırlıkla aranır.
// Örn. "ışık" aratan lambaları, "bulanık" aratan parlatıcı ve çöktürücüyü görür.
const RELATED: Record<string, string[]> = {
  isik: ["lamba", "aydinlatma", "led", "ampul"],
  aydinlatma: ["lamba", "led", "ampul", "trafo"],
  lamba: ["aydinlatma", "led", "ampul"],
  led: ["lamba", "ampul"],
  ampul: ["lamba", "led"],
  dezenfektan: ["klor", "dezenfeksiyon"],
  dezenfeksiyon: ["klor", "dezenfektan"],
  klor: ["dezenfeksiyon"],
  temizlik: ["supurge", "firca", "robot", "kepce", "temizleme"],
  temizleme: ["robot", "supurge", "temizlik"],
  supurge: ["robot", "temizlik"],
  robot: ["temizleme", "supurge"],
  bulanik: ["parlatici", "cokturucu", "berraklastirici"],
  berrak: ["parlatici", "cokturucu", "berraklastirici"],
  yosun: ["onleyici"],
  asit: ["ph"],
  sicaklik: ["termometre"],
  derece: ["termometre"],
  elektrik: ["pano", "kablo"],
  motor: ["pompa"],
  sirkulasyon: ["pompa", "filtre"],
  filtrasyon: ["filtre", "kum"],
  kum: ["filtre"],
  tesisat: ["boru", "fittings", "vana", "dirsek"],
  boru: ["fittings", "tesisat"],
  vana: ["fittings"],
  selale: ["perde"],
  perde: ["selale"],
  tasma: ["izgara", "savak", "skimmer", "suzgec"],
  savak: ["izgara", "tasma"],
  izgara: ["savak", "tasma"],
  basamak: ["merdiven"],
  tuz: ["klor", "jenerator", "elektroliz"],
  kimyasal: ["klor", "ph"],
  bakim: ["kimyasal", "temizlik"],
  olcum: ["test", "termometre"],
  jakuzi: ["blower"],
  masaj: ["blower"],
};
const RELATED_WEIGHT = 0.6;

// ─── Kelime benzerliği ──────────────────────────────────────────

function editDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

function commonPrefix(a: string, b: string) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

// Aranan kelime (q) ile üründeki kelimenin (t) ne kadar örtüştüğü: 0 (hiç) – 1 (aynı)
function similarity(q: string, t: string) {
  if (q === t) return 1;
  if (/^\d+$/.test(q)) return 0; // Sayılar ("56", "304") yalnızca birebir eşleşsin
  if (q.length >= 3 && t.startsWith(q)) return 0.85; // yarım yazılmış: "pomp" → "pompasi"
  if (t.length >= 4 && q.startsWith(t)) return 0.8; // ekli aranmış: "lambasi" → "lamba"
  const prefix = commonPrefix(q, t);
  if (prefix >= 5 && prefix >= Math.min(q.length, t.length) - 3) return 0.75; // aynı kök: "pompalari" ↔ "pompasi"
  // Yazım hatası payı: kısa kelimelerde hiç yok ("isik" ≠ "isi"), uzunlarda 1–2 harf
  if (q.length >= 5) {
    const max = q.length >= 7 ? 2 : 1;
    if (editDistance(q, t, max) <= max) return 0.6;
    // Hatalı yazılmış yarım kelime: "termometere" → "termometreleri". Kısa kelimelerde kapalı ("kumu" ≠ "kumanda")
    if (q.length >= 6 && t.length > q.length && editDistance(q, t.slice(0, q.length), max) <= max) return 0.55;
  }
  return 0;
}

// ─── Arama dizini ───────────────────────────────────────────────

// Alan ağırlıkları: ürün adında geçen kelime, açıklamada geçenden daha önemlidir
const FIELD_WEIGHTS = { name: 3, options: 2, category: 1.5, tags: 1.5, description: 1 } as const;
type Field = keyof typeof FIELD_WEIGHTS;

type IndexedProduct = {
  product: SearchableProduct;
  categoryName: string;
  fields: Record<Field, string[]>;
  normalizedName: string;
};

function indexProduct(product: SearchableProduct): IndexedProduct {
  const categoryName = productCategories.find((c) => c.slug === product.categorySlug)?.name ?? "";
  const options = product.options ?? [];
  const unique = (tokens: string[]) => [...new Set(tokens)];

  return {
    product,
    categoryName,
    normalizedName: normalize(product.name),
    fields: {
      name: unique(tokenize(product.name)),
      options: unique(options.flatMap((o) => tokenize(`${o.name} ${o.group ?? ""} ${o.code ?? ""}`))),
      category: unique(tokenize(categoryName)),
      tags: unique(tokenize([...(product.variants ?? []), ...(product.colors ?? [])].join(" "))),
      description: unique(tokenize([product.description ?? "", ...options.map((o) => o.description ?? "")].join(" "))),
    },
  };
}

function bestFieldScore(term: string, doc: IndexedProduct) {
  let best = 0;
  for (const field of Object.keys(FIELD_WEIGHTS) as Field[]) {
    let sim = 0;
    for (const t of doc.fields[field]) {
      sim = Math.max(sim, similarity(term, t));
      if (sim === 1) break;
    }
    best = Math.max(best, sim * FIELD_WEIGHTS[field]);
  }
  return best;
}

export type SearchResult = {
  product: SearchableProduct;
  categoryName: string;
  score: number;
  /** Aramayla eşleşen çeşit adları (ör. "süpürge" → "Alüminyum Flat Havuz Süpürgesi") */
  matchedOptions: string[];
};

// Ürünleri aranan kelimelere göre puanlar ve en ilgiliden başlayarak sıralar
export function searchProducts(products: SearchableProduct[], query: string, limit = 50): SearchResult[] {
  const queryTokens = [...new Set(tokenize(query))];
  if (queryTokens.length === 0 || products.length === 0) return [];

  const docs = products.map(indexProduct);
  const n = docs.length;

  // Her aranan kelime için doğrudan kelime + ilişkili kelimeler
  const termsPerToken = queryTokens.map((q) => {
    const terms = [{ term: q, weight: 1 }];
    for (const [key, related] of Object.entries(RELATED)) {
      if (similarity(q, key) >= 0.75) {
        for (const r of related) if (r !== q) terms.push({ term: r, weight: RELATED_WEIGHT });
      }
    }
    return terms;
  });

  // Nadir kelimeler daha belirleyicidir: neredeyse her üründe geçen "havuz" az, "termometre" çok puan getirir
  const idfCache = new Map<string, number>();
  const idf = (term: string) => {
    if (!idfCache.has(term)) {
      const df = docs.filter((d) => bestFieldScore(term, d) > 0).length;
      idfCache.set(term, Math.max(0.05, Math.log((n + 1) / (df + 0.5))));
    }
    return idfCache.get(term)!;
  };

  const normalizedQuery = queryTokens.join(" ");

  const results = docs.map((doc) => {
    let score = 0;
    let matched = 0;
    for (const terms of termsPerToken) {
      let tokenScore = 0;
      const ownIdf = idf(terms[0].term);
      for (const { term, weight } of terms) {
        const s = bestFieldScore(term, doc);
        // İlişkili kelime, aranan kelimenin kendisinden daha belirleyici sayılmasın
        const termIdf = term === terms[0].term ? ownIdf : Math.min(idf(term), ownIdf);
        if (s > 0) tokenScore = Math.max(tokenScore, s * weight * termIdf);
      }
      if (tokenScore > 0) matched++;
      score += tokenScore;
    }

    // Bütün kelimeleri karşılayan ürünler öne çıksın; aranan ifade adın içinde aynen geçiyorsa ek puan
    const coverage = matched / termsPerToken.length;
    score *= coverage === 1 ? 1.5 : coverage;
    if (doc.normalizedName.includes(normalizedQuery)) score *= 1.3;

    const allTerms = termsPerToken.flat();
    const matchedOptions = (doc.product.options ?? [])
      .filter((o) => {
        const tokens = tokenize(o.name);
        return allTerms.some(({ term }) => tokens.some((t) => similarity(term, t) >= 0.75));
      })
      .map((o) => o.name)
      .slice(0, 3);

    return { product: doc.product, categoryName: doc.categoryName, score, matchedOptions };
  });

  const ranked = results.filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
  if (ranked.length === 0) return [];

  // En iyi sonuca göre çok zayıf kalan eşleşmeler gösterilmez
  const cutoff = ranked[0].score * 0.15;
  return ranked.filter((r) => r.score >= cutoff).slice(0, limit);
}
