"use client";

import { useState } from "react";
import { FaArrowLeft, FaCheckCircle, FaEnvelope, FaRedo, FaWhatsapp } from "react-icons/fa";
import { contact } from "@/data/content";
import { type Answers, buildQuoteSummary } from "@/lib/quoteFlow";

type Status = "actions" | "form" | "sending" | "sent";

const inputClass =
  "w-full rounded-xl border border-line px-3 py-2 text-sm text-ink outline-none focus:border-navy";

// Asistan bittiğinde listeyi firmaya iletmek için gösterilen alt panel
export default function QuoteRequest({
  answers,
  onRestart,
  onBack,
}: {
  answers: Answers;
  onRestart: () => void;
  onBack: () => void;
}) {
  const [status, setStatus] = useState<Status>("actions");
  const [form, setForm] = useState({ name: "", phone: "", email: "", note: "" });
  const [error, setError] = useState("");

  const whatsappText = `Merhaba, teklif asistanında oluşturduğum liste için fiyat teklifi almak istiyorum.\n\n${buildQuoteSummary(answers)}`;
  const whatsappUrl = `https://wa.me/${contact.whatsappNumber}?text=${encodeURIComponent(whatsappText)}`;

  function update(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || form.phone.replace(/\D/g, "").length < 10) {
      setError("Lütfen adınızı ve geçerli bir telefon numarası girin.");
      return;
    }

    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, answers }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Talep gönderilemedi.");
      setStatus("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Talep gönderilemedi.");
      setStatus("form");
    }
  }

  const restartButton = (
    <button type="button" onClick={onRestart}
      className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs text-ink/60 hover:bg-slate-50"
    >
      <FaRedo className="h-3 w-3" /> Baştan başla
    </button>
  );

  if (status === "sent") {
    return (
      <div className="space-y-3 text-center">
        <p className="flex items-center justify-center gap-2 text-sm font-bold text-navy">
          <FaCheckCircle className="h-4 w-4 text-green-600" /> Talebiniz bize ulaştı
        </p>
        <p className="text-xs text-ink/60">Ekibimiz en kısa sürede sizi arayacak.</p>
        {restartButton}
      </div>
    );
  }

  if (status === "form" || status === "sending") {
    return (
      <form onSubmit={submit} className="space-y-2">
        <input className={inputClass} placeholder="Ad soyad *" autoComplete="name"
          value={form.name} onChange={update("name")} />
        <input className={inputClass} placeholder="Telefon *" type="tel" autoComplete="tel"
          value={form.phone} onChange={update("phone")} />
        <input className={inputClass} placeholder="E-posta (isteğe bağlı)" type="email" autoComplete="email"
          value={form.email} onChange={update("email")} />
        <input className={inputClass} placeholder="Notunuz (isteğe bağlı)"
          value={form.note} onChange={update("note")} />
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={() => { setStatus("actions"); setError(""); }}
            className="rounded-xl border border-line px-4 py-2.5 text-sm text-navy hover:bg-slate-50"
          >
            Vazgeç
          </button>
          <button type="submit" disabled={status === "sending"}
            className="flex-1 rounded-xl bg-sun px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
          >
            {status === "sending" ? "Gönderiliyor…" : "Teklif İste"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={() => setStatus("form")}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-sun px-4 py-2.5 text-sm font-bold text-white"
      >
        <FaEnvelope className="h-4 w-4" /> Bu liste için teklif iste
      </button>
      <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white"
      >
        <FaWhatsapp className="h-4 w-4" /> WhatsApp&apos;tan gönder
      </a>
      <div className="flex">
        <button type="button" onClick={onBack}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs text-ink/60 hover:bg-slate-50"
        >
          <FaArrowLeft className="h-3 w-3" /> Son cevabı değiştir
        </button>
        {restartButton}
      </div>
    </div>
  );
}
