import React from 'react';
import { CanamedLogoLonga } from '../../../shared/CanamedLogo';
import '../patient-serene.css';

export interface PresentialConfirmationData {
  doctorName?: string;
  doctorCrm?: string;
  clinicName?: string;
  clinicAddress?: string;
  startsAt?: string;
  patientName?: string;
  mapLat?: number;
  mapLng?: number;
}

export interface PresentialAppointmentConfirmationPageProps {
  data?: PresentialConfirmationData;
  onBackHome?: () => void;
}

function formatDateTimePtBr(iso?: string): string {
  if (!iso) {
    return 'Data e horário confirmados com a clínica';
  }

  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

function buildIcsContent(data: Required<PresentialConfirmationData>): string {
  const start = new Date(data.startsAt);
  const validStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const end = new Date(validStart.getTime() + 30 * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cana Med Mulher//Agendamento Presencial//PT-BR',
    'BEGIN:VEVENT',
    `DTSTART:${fmt(validStart)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:Consulta Ginecológica — ${data.doctorName}`,
    `LOCATION:${data.clinicName} - ${data.clinicAddress}`,
    `DESCRIPTION:Paciente: ${data.patientName}. Chegue com 15 minutos de antecedência.`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

function buildGoogleCalendarUrl(data: Required<PresentialConfirmationData>): string {
  const start = new Date(data.startsAt);
  const validStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const end = new Date(validStart.getTime() + 30 * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Consulta Ginecológica — ${data.doctorName}`,
    dates: `${fmt(validStart)}/${fmt(end)}`,
    location: `${data.clinicName} - ${data.clinicAddress}`,
    details: `Paciente: ${data.patientName}. Chegue com 15 minutos de antecedência.`,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const PresentialAppointmentConfirmationPage: React.FC<
  PresentialAppointmentConfirmationPageProps
> = ({ data, onBackHome }) => {
  const resolved: Required<PresentialConfirmationData> = {
    doctorName: data?.doctorName?.trim() || 'Dra. Beatriz Faria',
    doctorCrm: data?.doctorCrm?.trim() || 'Ginecologia e Obstetrícia',
    clinicName: data?.clinicName?.trim() || 'Cana Med Mulher — Unidade Recife',
    clinicAddress: data?.clinicAddress?.trim() || 'Av. Agamenon Magalhães, 2615 — Recife - PE',
    startsAt: data?.startsAt || new Date().toISOString(),
    patientName: data?.patientName?.trim() || 'Paciente',
    mapLat: data?.mapLat ?? -8.0578,
    mapLng: data?.mapLng ?? -34.8829,
  };

  const doctorInitials =
    resolved.doctorName
      .replace(/^Dra?\.\s*/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'BF';

  const handleDownloadAppleIcs = () => {
    const ics = buildIcsContent(resolved);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'consulta-canamed.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const googleCalendarUrl = buildGoogleCalendarUrl(resolved);
  const googleMapsDirectionsUrl = `https://www.google.com/maps/search/?api=1&query=${resolved.mapLat},${resolved.mapLng}`;
  const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const embedMapUrl = googleMapsApiKey
    ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(googleMapsApiKey)}&q=${resolved.mapLat},${resolved.mapLng}&zoom=16`
    : `https://maps.google.com/maps?q=${resolved.mapLat},${resolved.mapLng}&z=16&output=embed`;

  return (
    <div className="serene-page min-h-screen flex flex-col bg-[#F7F8FA] text-[#1E293B]">
      {/* Cabeçalho Público Limpo */}
      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CanamedLogoLonga height={36} />
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F7ECF8] text-[#852A91] text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-[#852A91]" />
            <span>Agendamento Confirmado</span>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 lg:px-6 py-10 flex flex-col justify-center">
        {/* 1. Banner de Sucesso */}
        <section className="text-center mb-10">
          <div className="mx-auto w-20 h-20 rounded-full bg-[#F7ECF8] flex items-center justify-center text-[#852A91] mb-5 shadow-sm">
            <span className="material-symbols-outlined text-[42px]">check_circle</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-[#1E293B] mb-2">
            Agendamento Presencial Confirmado!
          </h1>
          <p className="text-sm lg:text-base text-[#64748B] max-w-xl mx-auto">
            Enviamos os detalhes e o comprovante para o seu WhatsApp.
          </p>
        </section>

        {/* Grid de 2 Colunas */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* 2. Coluna Esquerda — Resumo do Atendimento */}
          <section className="md:col-span-7 bg-white rounded-2xl p-6 lg:p-7 border border-slate-200 shadow-xs">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-9 h-9 rounded-full bg-[#F7ECF8] flex items-center justify-center text-[#852A91]">
                <span className="material-symbols-outlined text-[20px]">event_note</span>
              </div>
              <h2 className="text-lg font-bold text-[#1E293B]">Resumo do Atendimento</h2>
            </div>

            {/* Card da Médica */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 mb-6">
              <div className="w-14 h-14 rounded-full bg-[#F7ECF8] flex items-center justify-center text-[#852A91] font-bold text-lg border-2 border-white shadow-xs shrink-0">
                {doctorInitials}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-base font-bold text-[#1E293B] truncate">
                  {resolved.doctorName}
                </span>
                <span className="text-xs text-[#64748B] font-medium">{resolved.doctorCrm}</span>
              </div>
            </div>

            {/* Lista Limpa de Detalhes */}
            <div className="divide-y divide-slate-200">
              <div className="py-3.5 flex items-start gap-3.5">
                <span className="material-symbols-outlined text-[#852A91] mt-0.5">
                  local_hospital
                </span>
                <div className="flex flex-col">
                  <span className="text-xs text-[#64748B] font-semibold">Modalidade</span>
                  <span className="text-sm text-[#1E293B] font-semibold">
                    Presencial na Clínica
                  </span>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3.5">
                <span className="material-symbols-outlined text-[#852A91] mt-0.5">
                  location_on
                </span>
                <div className="flex flex-col w-full">
                  <span className="text-xs text-[#64748B] font-semibold">Unidade</span>
                  <span className="text-sm text-[#1E293B] font-semibold">
                    {resolved.clinicName}
                  </span>
                  <span className="text-xs text-[#64748B] mt-0.5">{resolved.clinicAddress}</span>

                  <div className="relative w-full h-[140px] mt-3 rounded-xl overflow-hidden border border-slate-200">
                    <iframe
                      title="Mapa da Unidade"
                      className="w-full h-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      src={embedMapUrl}
                    />
                  </div>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3.5">
                <span className="material-symbols-outlined text-[#852A91] mt-0.5">
                  calendar_today
                </span>
                <div className="flex flex-col">
                  <span className="text-xs text-[#64748B] font-semibold">Data e Horário</span>
                  <span className="text-sm text-[#1E293B] font-semibold">
                    {formatDateTimePtBr(resolved.startsAt)}
                  </span>
                </div>
              </div>

              <div className="pt-3.5 flex items-start gap-3.5">
                <span className="material-symbols-outlined text-[#852A91] mt-0.5">person</span>
                <div className="flex flex-col">
                  <span className="text-xs text-[#64748B] font-semibold">Paciente</span>
                  <span className="text-sm text-[#1E293B] font-semibold">
                    {resolved.patientName}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Coluna Direita — Orientações e Ações */}
          <aside className="md:col-span-5 flex flex-col gap-5">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-full bg-[#F7ECF8] flex items-center justify-center text-[#852A91]">
                  <span className="material-symbols-outlined text-[20px]">info</span>
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">Orientações para o dia</h2>
              </div>

              <ul className="space-y-3.5 m-0 p-0 list-none">
                <li className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-[#852A91] text-[18px] mt-0.5 shrink-0">
                    schedule
                  </span>
                  <span className="text-xs text-[#64748B] leading-relaxed">
                    Chegue com 15 minutos de antecedência.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-[#852A91] text-[18px] mt-0.5 shrink-0">
                    badge
                  </span>
                  <span className="text-xs text-[#64748B] leading-relaxed">
                    Apresente um documento oficial com foto e CPF na recepção.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-[#852A91] text-[18px] mt-0.5 shrink-0">
                    description
                  </span>
                  <span className="text-xs text-[#64748B] leading-relaxed">
                    Receitas e atestados digitais serão enviados pelo WhatsApp após o atendimento.
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-3">
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5">
                <p className="text-xs font-bold text-[#1E293B] text-center">
                  Adicionar ao Calendário
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href={googleCalendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#852A91] hover:bg-[#6F217B] text-white text-xs font-bold shadow-sm transition-all"
                  >
                    <span className="material-symbols-outlined text-[18px]">event</span>
                    <span>Google Calendar</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleDownloadAppleIcs}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#F7ECF8] hover:bg-[#EAD0EC] text-[#6F217B] border border-[#B77AD8]/40 text-xs font-bold transition-all"
                  >
                    <span className="material-symbols-outlined text-[18px]">calendar_add_on</span>
                    <span>iPhone (.ics)</span>
                  </button>
                </div>
              </div>

              <a
                href={googleMapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-white text-[#852A91] border border-[#852A91]/30 hover:bg-[#F7ECF8] text-sm font-bold transition-all"
              >
                <span className="material-symbols-outlined text-[18px]">map</span>
                <span>Como chegar (Google Maps)</span>
              </a>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold text-[#852A91] hover:bg-[#F7ECF8] transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                  <span>Voltar para a tela inicial</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Rodapé Discreto */}
      <footer className="w-full py-6 text-center">
        <p className="text-xs text-[#64748B]">
          Conformidade LGPD • Resolução CFM nº 2.314/2022
        </p>
      </footer>
    </div>
  );
};
