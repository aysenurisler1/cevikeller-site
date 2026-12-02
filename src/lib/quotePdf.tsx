import { readFileSync } from "node:fs";
import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { company, contact } from "@/data/content";
import { type Answers, buildMaterialList, buildPoolInfo, groupMaterialList } from "@/lib/quoteFlow";

// PDF'in yerleşik yazı tipleri ğ, ş, ı, İ harflerini içermediği için Inter dosyaları kullanılır.
// Bu dosyalar yayında da bulunsun diye next.config.ts içindeki outputFileTracingIncludes'a eklidir.
const FONT_DIR = path.join(process.cwd(), "src/assets/fonts");
Font.register({
  family: "Inter",
  fonts: [
    { src: path.join(FONT_DIR, "Inter-Regular.ttf") },
    { src: path.join(FONT_DIR, "Inter-Bold.ttf"), fontWeight: "bold" },
  ],
});
// Varsayılan heceleme İngilizceye göre çalışıyor; Türkçe kelimeler bölünmesin
Font.registerHyphenationCallback((word) => [word]);

// Dosya yolu verildiğinde logo Windows'ta çizilmiyor; içeriği okunup verilir
const LOGO = { data: readFileSync(path.join(process.cwd(), "public/logo.png")), format: "png" as const };

const NAVY = "#1b2a4a";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";

const s = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 10, color: "#1f2937", padding: 40, paddingBottom: 70 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logo: { width: 90, height: 44 },
  companyInfo: { alignItems: "flex-end", fontSize: 8, color: MUTED, lineHeight: 1.5 },
  title: { marginTop: 24, fontSize: 18, fontWeight: "bold", color: NAVY },
  date: { marginTop: 2, fontSize: 9, color: MUTED },
  section: { marginTop: 18 },
  sectionTitle: { fontSize: 11, fontWeight: "bold", color: NAVY, marginBottom: 6 },
  infoRow: { flexDirection: "row", paddingVertical: 2 },
  infoLabel: { width: 110, color: MUTED },
  tableHead: { flexDirection: "row", backgroundColor: "#f1f5f9", paddingVertical: 5, paddingHorizontal: 6, fontWeight: "bold" },
  row: { flexDirection: "row", paddingVertical: 5, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: LINE },
  colName: { flex: 1, paddingRight: 8 },
  colQty: { width: 120, textAlign: "right" },
  note: { fontSize: 8, color: MUTED, marginTop: 1 },
  footer: { position: "absolute", left: 40, right: 40, bottom: 30, fontSize: 8, color: MUTED, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 6 },
});

function QuotePdf({ answers }: { answers: Answers }) {
  const groups = groupMaterialList(buildMaterialList(answers));
  const date = new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });

  return (
    <Document title="Havuz Malzeme Listesi" author={company.shortName} language="tr">
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image'in alt özelliği yok */}
          <Image src={LOGO} style={s.logo} />
          <View style={s.companyInfo}>
            <Text>{company.legalName}</Text>
            <Text>{contact.addressWarehousePlaceholder}</Text>
            <Text>{contact.phonePlaceholder} · {contact.emailPlaceholder}</Text>
          </View>
        </View>

        <Text style={s.title}>Havuz Malzeme Listesi</Text>
        <Text style={s.date}>{date}</Text>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Havuz Bilgileri</Text>
          {buildPoolInfo(answers).map((i) => (
            <View key={i.label} style={s.infoRow}>
              <Text style={s.infoLabel}>{i.label}</Text>
              <Text>{i.value}</Text>
            </View>
          ))}
        </View>

        {groups.map((g) => (
          <View key={g.title} style={s.section}>
            <Text style={s.sectionTitle}>{g.title}</Text>
            <View style={s.tableHead}>
              <Text style={s.colName}>Malzeme</Text>
              <Text style={s.colQty}>Miktar</Text>
            </View>
            {g.items.map((item) => (
              <View key={item.name} style={s.row} wrap={false}>
                <View style={s.colName}>
                  <Text>{item.name}</Text>
                  {item.note && <Text style={s.note}>{item.note}</Text>}
                </View>
                <Text style={s.colQty}>{item.quantity}</Text>
              </View>
            ))}
          </View>
        ))}

        <View style={s.footer} fixed>
          <Text>
            Bu liste teklif asistanıyla oluşturulmuş bir ön listedir. Kesin miktar ve fiyat için bize ulaşın:{" "}
            {contact.phonePlaceholder} (telefon ve WhatsApp) · {contact.emailPlaceholder}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Sayfa ${pageNumber} / ${totalPages}`} style={{ marginTop: 2 }} />
        </View>
      </Page>
    </Document>
  );
}

export function renderQuotePdf(answers: Answers) {
  return renderToBuffer(<QuotePdf answers={answers} />);
}
