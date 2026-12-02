import { NextResponse } from "next/server";
import { buildMaterialList, getSteps, sanitizeAnswers } from "@/lib/quoteFlow";
import { renderQuoteExcel } from "@/lib/quoteExcel";
import { renderQuotePdf } from "@/lib/quotePdf";

const FORMATS = {
  pdf: { type: "application/pdf", render: renderQuotePdf },
  xlsx: {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    render: renderQuoteExcel,
  },
} as const;

// Teklif asistanının malzeme listesini PDF ya da Excel dosyası olarak döndürür.
// Liste, teklif e-postasında olduğu gibi doğrulanmış cevaplardan yeniden hesaplanır.
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const format = FORMATS[body.format as keyof typeof FORMATS];
    if (!format) {
      return NextResponse.json({ error: "Geçersiz dosya biçimi." }, { status: 400 });
    }

    const answers = sanitizeAnswers(body.answers);
    const answeredAll = getSteps(answers).every((s) => answers[s.key] !== undefined);
    if (!answeredAll || buildMaterialList(answers).length === 0) {
      return NextResponse.json(
        { error: "Malzeme listesi oluşturulamadı. Lütfen asistanı baştan deneyin." },
        { status: 400 }
      );
    }

    const file = await format.render(answers);
    const date = new Date().toISOString().slice(0, 10);

    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": format.type,
        "Content-Disposition": `attachment; filename="cevikeller-malzeme-listesi-${date}.${body.format}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Liste dosyası oluşturulamadı:", err);
    return NextResponse.json({ error: "Dosya oluşturulamadı." }, { status: 500 });
  }
}
