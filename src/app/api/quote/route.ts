import { NextResponse } from "next/server";
import { Resend } from "resend";
import { contact } from "@/data/content";
import { buildQuoteSummary, getSteps, sanitizeAnswers } from "@/lib/quoteFlow";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function POST(request: Request) {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.error("RESEND_API_KEY tanımlı değil — .env.local dosyasına ekle.");
    return NextResponse.json({ error: "Sunucu yapılandırma hatası." }, { status: 500 });
  }

  try {
    const body = await request.json();
    const name = text(body.name, 100);
    const phone = text(body.phone, 30);
    const email = text(body.email, 200);
    const note = text(body.note, 1000);

    if (!name || phone.replace(/\D/g, "").length < 10) {
      return NextResponse.json(
        { error: "Ad soyad ve geçerli bir telefon numarası zorunlu." },
        { status: 400 }
      );
    }
    if (email && !EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: "E-posta adresi geçersiz." }, { status: 400 });
    }

    const answers = sanitizeAnswers(body.answers);
    const answeredAll = getSteps(answers).every((s) => answers[s.key] !== undefined);
    if (!answeredAll) {
      return NextResponse.json(
        { error: "Teklif asistanındaki sorular eksik görünüyor. Lütfen baştan deneyin." },
        { status: 400 }
      );
    }

    const contactLines = [
      `Ad soyad: ${name}`,
      `Telefon: ${phone}`,
      email && `E-posta: ${email}`,
      note && `Not: ${note}`,
    ].filter(Boolean);

    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      // Resend hesabı doğrulanmış bir alan adına sahip olana kadar bu
      // varsayılan gönderici adresi kullanılıyor.
      from: "Çevikeller Web Sitesi <onboarding@resend.dev>",
      // FORM_TO_EMAIL tanımlı değilse sitede görünen firma adresine gönderilir
      to: process.env.FORM_TO_EMAIL || contact.emailPlaceholder,
      ...(email ? { replyTo: email } : {}),
      subject: `Teklif talebi — ${name}`,
      text: `${contactLines.join("\n")}\n\n${buildQuoteSummary(answers)}`,
    });

    if (error) {
      console.error("Resend hata:", error);
      return NextResponse.json({ error: "Talep gönderilemedi." }, { status: 502 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Teklif talebi hatası:", err);
    return NextResponse.json({ error: "Beklenmeyen bir hata oluştu." }, { status: 500 });
  }
}
