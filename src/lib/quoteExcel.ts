import ExcelJS from "exceljs";
import { company, contact } from "@/data/content";
import { type Answers, buildMaterialList, buildPoolInfo, groupMaterialList } from "@/lib/quoteFlow";

const NAVY = "FF1B2A4A";

// "36 m" → { amount: 36, unit: "m" }. Sayıyla başlamayan miktarlar ("Ekibimiz belirleyecek") olduğu gibi kalır.
function splitQuantity(quantity: string): { amount: number | string; unit: string } {
  const match = quantity.match(/^([\d.,]+)\s*(.*)$/);
  if (!match) return { amount: quantity, unit: "" };
  const amount = Number(match[1].replace(/\./g, "").replace(",", "."));
  return Number.isFinite(amount) ? { amount, unit: match[2] } : { amount: quantity, unit: "" };
}

export async function renderQuoteExcel(answers: Answers) {
  const wb = new ExcelJS.Workbook();
  wb.creator = company.shortName;
  const ws = wb.addWorksheet("Malzeme Listesi", { pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });

  ws.columns = [
    { key: "group", width: 14 },
    { key: "name", width: 52 },
    { key: "amount", width: 12 },
    { key: "unit", width: 22 },
    { key: "note", width: 40 },
  ];

  ws.addRow(["Havuz Malzeme Listesi"]).font = { bold: true, size: 16, color: { argb: NAVY } };
  ws.addRow([`${company.legalName}`]).font = { size: 9, color: { argb: "FF6B7280" } };
  ws.addRow([`${contact.phonePlaceholder} · ${contact.emailPlaceholder}`]).font = { size: 9, color: { argb: "FF6B7280" } };
  ws.addRow([new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })]).font = { size: 9, color: { argb: "FF6B7280" } };
  ws.addRow([]);

  ws.addRow(["Havuz Bilgileri"]).font = { bold: true, color: { argb: NAVY } };
  for (const info of buildPoolInfo(answers)) {
    const row = ws.addRow([info.label, info.value]);
    row.getCell(1).font = { color: { argb: "FF6B7280" } };
  }
  ws.addRow([]);

  const header = ws.addRow(["Grup", "Malzeme", "Miktar", "Birim", "Not"]);
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  });
  const headerRow = header.number;

  for (const g of groupMaterialList(buildMaterialList(answers))) {
    for (const item of g.items) {
      const { amount, unit } = splitQuantity(item.quantity);
      const row = ws.addRow({ group: g.title, name: item.name, amount, unit, note: item.note ?? "" });
      row.getCell("amount").alignment = { horizontal: "right" };
      row.eachCell((cell) => {
        cell.border = { bottom: { style: "thin", color: { argb: "FFE5E7EB" } } };
      });
    }
  }

  // Sütunlar Excel'de filtrelenebilsin
  ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: ws.rowCount, column: 5 } };

  ws.addRow([]);
  ws.addRow([
    `Bu liste teklif asistanıyla oluşturulmuş bir ön listedir. Kesin miktar ve fiyat için bize ulaşın: ${contact.phonePlaceholder}`,
  ]).font = { italic: true, size: 9, color: { argb: "FF6B7280" } };

  return Buffer.from(await wb.xlsx.writeBuffer());
}
