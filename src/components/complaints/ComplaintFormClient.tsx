"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Megaphone,
  MapPin,
  LocateFixed,
  Camera,
  CheckCircle2,
  Copy,
  ShieldCheck,
  Award,
  AlertCircle,
  Loader2,
  Trash2,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import type {
  MunicipalityDTO,
  PublicComplaintTrackingDTO,
} from "@/services/dataRepository/types";
import { formatCpf, formatPhone, isValidCpf } from "@/lib/utils";
import { isPointWithinBasin } from "@/data/basinGeo";

const MiniPickerMap = dynamic(() => import("@/components/map/MiniPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="h-64 w-full rounded-xl border border-slate-300 bg-slate-100 flex items-center justify-center text-xs text-slate-500">
      Carregando minimapa da bacia...
    </div>
  ),
});

interface ComplaintFormClientProps {
  municipalities: MunicipalityDTO[];
}

export function ComplaintFormClient({ municipalities }: ComplaintFormClientProps) {
  const defaultMun =
    municipalities.find((m) => m.slug === "ceara-mirim") || municipalities[0];

  const [reporterName, setReporterName] = useState("");
  const [reporterCpf, setReporterCpf] = useState("");
  const [reporterPhone, setReporterPhone] = useState("");
  const [category, setCategory] = useState<string>(APP_CONFIG.complaintCategories[0]);
  const [municipalityId, setMunicipalityId] = useState(defaultMun?.id || "");
  const [description, setDescription] = useState("");
  const [locationNote, setLocationNote] = useState("");
  const [lat, setLat] = useState<number | null>(defaultMun?.lat ?? -5.634);
  const [lng, setLng] = useState<number | null>(defaultMun?.lng ?? -35.425);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<PublicComplaintTrackingDTO | null>(null);
  const [copied, setCopied] = useState(false);

  const handleMunicipalityChange = (newId: string) => {
    setMunicipalityId(newId);
    const found = municipalities.find((m) => m.id === newId);
    if (found) {
      setLat(found.lat);
      setLng(found.lng);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus("Geolocalização não suportada neste navegador.");
      return;
    }
    setGpsStatus("Obtendo localização via GPS...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const gLat = Number(pos.coords.latitude.toFixed(5));
        const gLng = Number(pos.coords.longitude.toFixed(5));
        if (!isPointWithinBasin(gLat, gLng)) {
          setGpsStatus(
            `GPS detectou (${gLat}, ${gLng}), fora dos limites da Bacia do Rio Ceará-Mirim. Selecione o ponto clicando no minimapa.`
          );
          return;
        }
        setLat(gLat);
        setLng(gLng);
        setGpsStatus("Localização GPS capturada com sucesso dentro da bacia!");
      },
      () => {
        setGpsStatus(
          "Não foi possível obter o GPS. Clique diretamente no minimapa para marcar o local."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Envie um arquivo de imagem (JPG, PNG ou WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("A foto deve ter no máximo 5 MB.");
      return;
    }
    setError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 1024;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setPhotoUrl(canvas.toDataURL("image/jpeg", 0.78));
        } else {
          setPhotoUrl(String(reader.result));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidCpf(reporterCpf)) {
      setError("CPF inválido. Verifique os 11 dígitos informados.");
      return;
    }
    if (lat === null || lng === null) {
      setError("Marque o local da ocorrência no minimapa ou via GPS.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reporterName,
          reporterCpf,
          reporterPhone,
          category,
          description,
          photoUrl,
          municipalityId,
          lat,
          lng,
          locationNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao registrar denúncia.");
        return;
      }
      setCreated(data.tracking);
    } catch {
      setError("Falha de comunicação com o servidor. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="max-w-xl mx-auto px-4 py-8">
        <div className="civic-card p-6 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Denúncia Registrada com Sucesso!
            </h1>
            <p className="text-sm text-slate-600">
              Guarde o número de protocolo abaixo para acompanhar a análise técnica e a
              liberação do seu crédito ambiental.
            </p>
          </div>

          <div className="rounded-xl bg-[#EEF7FA] border border-[#AAD6E5] p-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0B4F6C]">
              Número do Protocolo
            </p>
            <p className="text-3xl font-mono font-extrabold text-[#0B4F6C] tracking-wider">
              {created.protocol}
            </p>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(created.protocol);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B4F6C] hover:underline"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? "Protocolo copiado!" : "Copiar protocolo"}
            </button>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-left flex items-start gap-3">
            <Award className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-950 space-y-1">
              <p className="font-bold text-sm">{APP_CONFIG.incentiveProgram.title}</p>
              <p>{APP_CONFIG.incentiveProgram.description}</p>
              <p className="font-semibold text-emerald-800">
                {APP_CONFIG.incentiveProgram.defaultDiscountLabel} (
                {APP_CONFIG.incentiveProgram.partner}).
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href={`/acompanhar?protocol=${encodeURIComponent(created.protocol)}`}
              className="flex-1 inline-flex items-center justify-center rounded-lg bg-[#0B4F6C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094159] transition"
            >
              Acompanhar Protocolo
            </Link>
            <Link
              href="/"
              className="flex-1 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Voltar ao Mapa
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF7FA] border border-[#AAD6E5] px-3 py-1 text-xs font-semibold text-[#0B4F6C]">
          <Megaphone className="w-3.5 h-3.5" />
          Canal Público de Denúncias Ambientais • Sem Login
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Denunciar Poluição ou Descarte Irregular
        </h1>
        <p className="text-sm text-slate-600">
          Ajude o {APP_CONFIG.committeeName} a proteger o Rio Ceará-Mirim. Denúncias
          validadas geram crédito simulado de desconto na conta de água.
        </p>
      </div>

      {/* Incentive Banner */}
      <div className="civic-card p-4 bg-gradient-to-r from-[#EEF7FA] to-white border-[#AAD6E5] flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#0B4F6C] text-[#01BAEF] flex items-center justify-center shrink-0">
          <Award className="w-5 h-5" />
        </div>
        <div className="text-xs sm:text-sm space-y-0.5">
          <p className="font-bold text-[#0B4F6C]">{APP_CONFIG.incentiveProgram.title}</p>
          <p className="text-slate-600">
            {APP_CONFIG.incentiveProgram.defaultDiscountLabel} via{" "}
            <strong>{APP_CONFIG.incentiveProgram.partner}</strong> após validação técnica.
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="civic-card p-5 sm:p-7 space-y-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Section 1: Citizen Data */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">1. Identificação do Cidadão</h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              Dados sigilosos (LGPD)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="reporterName" className="civic-label">
                Nome Completo *
              </label>
              <input
                id="reporterName"
                type="text"
                required
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Ex.: Maria Aparecida da Silva"
                className="civic-input"
              />
            </div>

            <div>
              <label htmlFor="reporterCpf" className="civic-label">
                CPF *
              </label>
              <input
                id="reporterCpf"
                type="text"
                inputMode="numeric"
                required
                value={reporterCpf}
                onChange={(e) => setReporterCpf(formatCpf(e.target.value))}
                placeholder="000.000.000-00"
                className="civic-input"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Usado apenas para validação do protocolo e liberação do desconto.
              </p>
            </div>

            <div>
              <label htmlFor="reporterPhone" className="civic-label">
                Telefone / WhatsApp *
              </label>
              <input
                id="reporterPhone"
                type="tel"
                required
                value={reporterPhone}
                onChange={(e) => setReporterPhone(formatPhone(e.target.value))}
                placeholder="(84) 99999-9999"
                className="civic-input"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Occurrence Data */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
            2. Detalhes da Ocorrência
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="category" className="civic-label">
                Categoria da Ocorrência *
              </label>
              <select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="civic-input"
              >
                {APP_CONFIG.complaintCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="municipality" className="civic-label">
                Município na Bacia *
              </label>
              <select
                id="municipality"
                value={municipalityId}
                onChange={(e) => handleMunicipalityChange(e.target.value)}
                className="civic-input"
              >
                {municipalities.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                    {m.isProvisional ? " (Inclusão provisória)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="description" className="civic-label">
              Descrição Detalhada *
            </label>
            <textarea
              id="description"
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva o que foi observado, horário aproximado, ponto de referência e impactos visíveis na água ou margem..."
              className="civic-input"
            />
          </div>

          {/* Photo Upload with Preview */}
          <div>
            <label className="civic-label">Foto da Ocorrência (Opcional — Recomendado)</label>
            {photoUrl ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoUrl}
                  alt="Prévia da foto da ocorrência"
                  className="w-full max-h-64 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotoUrl(null)}
                  className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-600 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover foto
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 px-4 py-6 cursor-pointer transition">
                <Camera className="w-7 h-7 text-[#0B4F6C] mb-1.5" />
                <span className="text-sm font-semibold text-slate-700">
                  Tirar foto ou selecionar da galeria
                </span>
                <span className="text-xs text-slate-500 mt-0.5">
                  JPG, PNG ou WebP até 5 MB
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Section 3: Geolocation */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#0B4F6C]" />
              3. Localização na Bacia do Rio Ceará-Mirim *
            </h2>
            <button
              type="button"
              onClick={handleUseGps}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B4F6C] bg-[#EEF7FA] px-3 py-1.5 text-xs font-semibold text-[#0B4F6C] hover:bg-[#D5EBF2] transition"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              Usar meu GPS
            </button>
          </div>

          {gpsStatus && (
            <p className="text-xs text-[#0B4F6C] bg-[#EEF7FA] rounded-lg px-3 py-2">
              {gpsStatus}
            </p>
          )}

          <p className="text-xs text-slate-500">
            Clique diretamente no minimapa abaixo para posicionar o marcador no local exato da
            ocorrência:
          </p>

          <MiniPickerMap
            lat={lat}
            lng={lng}
            onSelect={(newLat, newLng) => {
              setLat(newLat);
              setLng(newLng);
              setGpsStatus(null);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="civic-label">Latitude</label>
              <input
                type="text"
                readOnly
                value={lat !== null ? lat.toFixed(5) : ""}
                className="civic-input bg-slate-50 text-slate-600 font-mono text-xs"
              />
            </div>
            <div>
              <label className="civic-label">Longitude</label>
              <input
                type="text"
                readOnly
                value={lng !== null ? lng.toFixed(5) : ""}
                className="civic-input bg-slate-50 text-slate-600 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="locationNote" className="civic-label">
                Referência (Opcional)
              </label>
              <input
                id="locationNote"
                type="text"
                value={locationNote}
                onChange={(e) => setLocationNote(e.target.value)}
                placeholder="Ex.: Próximo à ponte"
                className="civic-input text-xs"
              />
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Seus dados pessoais não ficam públicos no mapa nem na consulta de protocolo.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B4F6C] px-6 py-3 text-sm font-bold text-white hover:bg-[#094159] disabled:opacity-60 shadow-sm transition"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Enviando denúncia...
              </>
            ) : (
              <>
                <Megaphone className="w-4 h-4 text-[#01BAEF]" />
                Enviar Denúncia e Gerar Protocolo
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
