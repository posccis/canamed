import React, { useEffect, useState } from 'react';
import { CanamedLogoLonga } from '../../../shared/CanamedLogo';
import { formatCpf, formatPhone, isValidCpf } from '../../../utils/masks';
import { BookGuestResponse, patientApi } from '../patientApi';
import '../patient-serene.css';

export interface DoctorOption {
  id: string;
  name: string;
  crm?: string;
}

export interface GuestBookingFormPageProps {
  clinicId?: string;
  clinicLabel?: string;
  professionalId?: string;
  doctorName?: string;
  doctorCrm?: string;
  doctors?: DoctorOption[];
  selectedStartsAt?: string;
  initialSymptoms?: string;
  onBack?: () => void;
  onSuccess?: (response: BookGuestResponse) => void;
  onNavigateTab?: (tab: string) => void;
}

export const GuestBookingFormPage: React.FC<GuestBookingFormPageProps> = ({
  clinicId = '00000000-0000-0000-0000-000000000001',
  clinicLabel = 'Atendimento na Clínica',
  professionalId = '00000000-0000-0000-0000-000000000002',
  doctorName = 'Dra. Beatriz Faria',
  doctorCrm = 'Ginecologista e Obstetra',
  doctors,
  selectedStartsAt,
  initialSymptoms = '',
  onBack,
  onSuccess,
}) => {
  const defaultDate = selectedStartsAt
    ? selectedStartsAt.slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const [doctorOptions, setDoctorOptions] = useState<DoctorOption[]>(
    doctors && doctors.length > 0
      ? doctors
      : [{ id: professionalId, name: doctorName, crm: doctorCrm }],
  );
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(professionalId);
  const [appointmentDate, setAppointmentDate] = useState<string>(defaultDate);
  const [resolvedClinicId, setResolvedClinicId] = useState<string>(clinicId);
  const [resolvedClinicLabel, setResolvedClinicLabel] = useState<string>(clinicLabel);

  const [fullName, setFullName] = useState('');
  const [cpf, setCpf] = useState('');
  const [cpfError, setCpfError] = useState<string | null>(null);
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [allergy, setAllergy] = useState<'Nenhuma' | 'Dipirona' | 'AINEs'>('Nenhuma');
  const [pregnancyStatus, setPregnancyStatus] = useState<'sim' | 'nao' | 'nao_sabe'>('nao');
  const [symptoms, setSymptoms] = useState(initialSymptoms);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  useEffect(() => {
    if (doctors && doctors.length > 0) {
      return;
    }

    let cancelled = false;
    patientApi
      .getPortalMeta?.()
      .then((meta) => {
        if (cancelled || !meta) return;
        if (meta.clinicId) setResolvedClinicId(meta.clinicId);
        if (meta.clinicName) setResolvedClinicLabel(meta.clinicName);
        if (meta.professionals && meta.professionals.length > 0) {
          const mapped = meta.professionals.map((p) => ({
            id: p.id,
            name: p.name,
            crm: 'Ginecologia e Obstetrícia',
          }));
          setDoctorOptions(mapped);
          setSelectedDoctorId((current) =>
            mapped.some((m) => m.id === current) ? current : mapped[0].id,
          );
        }
      })
      .catch(() => {
        // Mantém fallback de profissional quando offline/em teste unitário
      });

    return () => {
      cancelled = true;
    };
  }, [doctors]);

  const activeDoctor =
    doctorOptions.find((d) => d.id === selectedDoctorId) ?? {
      id: selectedDoctorId,
      name: doctorName,
      crm: doctorCrm,
    };

  const doctorInitials =
    activeDoctor.name
      .replace(/^Dra?\.\s*/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'BF';

  const formattedDateDisplay = appointmentDate
    ? appointmentDate.split('-').reverse().join('/')
    : 'A definir';

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCpf(e.target.value);
    setCpf(formatted);
    if (formatted.length === 14) {
      setCpfError(isValidCpf(formatted) ? null : 'CPF inválido. Verifique os dígitos digitados.');
    } else {
      setCpfError(null);
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhone(e.target.value));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!fullName.trim()) {
      setGeneralError('Informe o nome completo da paciente.');
      return;
    }

    if (!cpf || !isValidCpf(cpf)) {
      setCpfError('CPF inválido. Verifique o número informado.');
      return;
    }

    if (!birthDate) {
      setGeneralError('Informe a data de nascimento para prescrição CFM.');
      return;
    }

    if (!phone || phone.replace(/\D/g, '').length < 10) {
      setGeneralError('Informe um WhatsApp válido com DDD.');
      return;
    }

    setIsSubmitting(true);
    setGeneralError(null);

    try {
      const startsAt =
        selectedStartsAt ||
        (appointmentDate ? `${appointmentDate}T14:00:00Z` : new Date().toISOString());

      const response = await patientApi.bookGuestAppointment({
        clinicId: resolvedClinicId,
        professionalId: activeDoctor.id,
        startsAt,
        patientName: fullName.trim(),
        cpf: cpf.trim(),
        phone: phone.trim(),
        birthDate,
        symptoms: symptoms.trim() || undefined,
        allergies: allergy === 'Nenhuma' ? undefined : allergy,
        isPregnant: pregnancyStatus === 'sim',
        wantsInvoice: false,
      });

      onSuccess?.(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Falha ao concluir agendamento avulso.';
      setGeneralError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="serene-page min-h-screen bg-[#F7F8FA] text-[#1E293B]">
      {/* Header limpo sem Sidebar e sem botão de Plantão */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="w-full max-w-[1360px] mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center">
            <CanamedLogoLonga height={36} />
          </div>

          <button
            aria-label="Voltar para a tela inicial"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            type="button"
            onClick={onBack}
          >
            <span className="material-symbols-outlined text-base">arrow_back</span>
            <span>Voltar para a tela inicial</span>
          </button>
        </div>
      </header>

      <main className="w-full max-w-[1360px] mx-auto px-4 lg:px-8 py-6 lg:py-8 space-y-8">
        {/* Hero Banner limpo orientado ao preenchimento */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#852A91] to-[#6F217B] p-6 lg:p-8 text-white shadow-md">
          <div className="hidden lg:block absolute -right-10 -bottom-10 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 max-w-3xl space-y-2">
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-white">
              Cadastro Rápido de Consulta Avulsa
            </h1>
            <p className="text-sm lg:text-base text-white/90 leading-relaxed">
              Preencha os campos do formulário abaixo com seus dados e escolha a médica e a data desejada para realizar o agendamento da sua consulta.
            </p>
          </div>
        </section>

        {/* Two-Column Workflow (8 cols Form + 4 cols Summary Card) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* COLUNA PRINCIPAL */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            <form className="space-y-6" id="emergency-guest-form" onSubmit={handleSubmit}>
              {generalError ? (
                <div
                  role="alert"
                  className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-base">error</span>
                  <span>{generalError}</span>
                </div>
              ) : null}

              {/* BLOCO 1: Dados Básicos + Escolha do Médico e Data */}
              <div className="bg-white rounded-2xl p-6 lg:p-7 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#F7ECF8] flex items-center justify-center text-[#852A91] shrink-0">
                      <span className="material-symbols-outlined text-[22px]">badge</span>
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#1E293B]">
                        1. Dados da Paciente e Agendamento
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Informe seus dados cadastrais, a profissional desejada e a data da consulta.
                      </p>
                    </div>
                  </div>
                  <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F7ECF8] text-[#852A91] shrink-0">
                    Passo 1 de 2
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Escolha do Médico */}
                  <div>
                    <label
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                      htmlFor="doctor-select"
                    >
                      Médica(o) <span className="text-[#852A91]">*</span>
                    </label>
                    <select
                      id="doctor-select"
                      value={selectedDoctorId}
                      onChange={(e) => setSelectedDoctorId(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-medium focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                    >
                      {doctorOptions.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Data da Consulta */}
                  <div>
                    <label
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                      htmlFor="appointment-date"
                    >
                      Data da Consulta <span className="text-[#852A91]">*</span>
                    </label>
                    <input
                      id="appointment-date"
                      type="date"
                      value={appointmentDate}
                      onChange={(e) => setAppointmentDate(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                      htmlFor="full-name"
                    >
                      Nome Completo da Paciente <span className="text-[#852A91]">*</span>
                    </label>
                    <input
                      id="full-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nome completo conforme documento"
                      className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        className="block text-xs font-bold text-slate-700 uppercase tracking-wider"
                        htmlFor="cpf-input"
                      >
                        CPF (Obrigatório CFM) <span className="text-[#852A91]">*</span>
                      </label>
                      <span className="text-[11px] text-[#852A91] font-semibold flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">lock</span>
                        Validação CFM
                      </span>
                    </div>
                    <input
                      id="cpf-input"
                      type="text"
                      value={cpf}
                      onChange={handleCpfChange}
                      placeholder="000.000.000-00"
                      maxLength={14}
                      className={`w-full h-11 px-4 rounded-xl border text-slate-800 text-sm focus:outline-none focus:ring-2 transition-all ${
                        cpfError
                          ? 'border-rose-500 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200'
                          : 'border-slate-300 bg-white focus:border-[#852A91] focus:ring-[#852A91]/20'
                      }`}
                    />
                    {cpfError ? (
                      <p className="text-xs text-rose-700 font-semibold mt-1">{cpfError}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                      htmlFor="birth-date"
                    >
                      Data de Nascimento <span className="text-[#852A91]">*</span>
                    </label>
                    <input
                      id="birth-date"
                      type="date"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                    />
                  </div>

                  <div>
                    <label
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                      htmlFor="phone-input"
                    >
                      WhatsApp para Receitas <span className="text-[#852A91]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="phone-input"
                        type="tel"
                        value={phone}
                        onChange={handlePhoneChange}
                        placeholder="(00) 00000-0000"
                        maxLength={15}
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                      />
                      <span className="material-symbols-outlined absolute left-3 top-3 text-slate-400 text-[20px]">
                        smartphone
                      </span>
                    </div>
                  </div>

                  <div>
                    <label
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                      htmlFor="email-input"
                    >
                      E-mail Principal
                    </label>
                    <div className="relative">
                      <input
                        id="email-input"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="exemplo@email.com"
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                      />
                      <span className="material-symbols-outlined absolute left-3 top-3 text-slate-400 text-[20px]">
                        mail
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* BLOCO 2: Triagem Rápida & Segurança Medicamentosa */}
              <div className="bg-white rounded-2xl p-6 lg:p-7 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#F7ECF8] flex items-center justify-center text-[#852A91] shrink-0">
                      <span className="material-symbols-outlined text-[22px]">health_and_safety</span>
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#1E293B]">
                        2. Triagem Rápida &amp; Segurança Medicamentosa
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Garante prescrições sem contraindicações para sua segurança clínica.
                      </p>
                    </div>
                  </div>
                  <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F7ECF8] text-[#852A91] shrink-0">
                    Passo 2 de 2
                  </span>
                </div>

                <div className="space-y-5">
                  <div>
                    <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Possui alergia medicamentosa comum?
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {(['Nenhuma', 'Dipirona', 'AINEs'] as const).map((item) => {
                        const selected = allergy === item;
                        return (
                          <label
                            key={item}
                            className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                              selected
                                ? 'border-2 border-[#852A91] bg-[#F7ECF8]/60 text-[#852A91] font-bold'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#852A91]'
                            }`}
                          >
                            <input
                              type="radio"
                              name="allergy"
                              checked={selected}
                              onChange={() => setAllergy(item)}
                              className="accent-[#852A91] h-4 w-4"
                            />
                            <span className="text-xs font-semibold">{item}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Você está gestante no momento?
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <label
                        className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border cursor-pointer text-xs transition-all ${
                          pregnancyStatus === 'sim'
                            ? 'border-2 border-[#852A91] bg-[#F7ECF8]/60 text-[#852A91] font-bold'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#852A91] font-semibold'
                        }`}
                      >
                        <input
                          type="radio"
                          name="pregnancy"
                          checked={pregnancyStatus === 'sim'}
                          onChange={() => setPregnancyStatus('sim')}
                          className="accent-[#852A91] h-4 w-4"
                        />
                        <span className="material-symbols-outlined text-[18px]">pregnant_woman</span>
                        <span>Sim, gestante</span>
                      </label>

                      <label
                        className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border cursor-pointer text-xs transition-all ${
                          pregnancyStatus === 'nao'
                            ? 'border-2 border-[#852A91] bg-[#F7ECF8]/60 text-[#852A91] font-bold'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#852A91] font-semibold'
                        }`}
                      >
                        <input
                          type="radio"
                          name="pregnancy"
                          checked={pregnancyStatus === 'nao'}
                          onChange={() => setPregnancyStatus('nao')}
                          className="accent-[#852A91] h-4 w-4"
                        />
                        <span>Não</span>
                      </label>

                      <label
                        className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border cursor-pointer text-xs transition-all ${
                          pregnancyStatus === 'nao_sabe'
                            ? 'border-2 border-[#852A91] bg-[#F7ECF8]/60 text-[#852A91] font-bold'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#852A91] font-semibold'
                        }`}
                      >
                        <input
                          type="radio"
                          name="pregnancy"
                          checked={pregnancyStatus === 'nao_sabe'}
                          onChange={() => setPregnancyStatus('nao_sabe')}
                          className="accent-[#852A91] h-4 w-4"
                        />
                        <span>Não tenho certeza</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-1.5 gap-1">
                      <label
                        className="block text-xs font-bold text-slate-700 uppercase tracking-wider"
                        htmlFor="symptoms-input"
                      >
                        Motivo resumido do atendimento
                      </label>
                      <span className="text-[11px] text-[#64748B]">
                        Ex: dor lombar, náuseas, dúvidas clínicas
                      </span>
                    </div>
                    <textarea
                      id="symptoms-input"
                      rows={2}
                      value={symptoms}
                      onChange={(e) => setSymptoms(e.target.value)}
                      placeholder="Descreva sucintamente o que está sentindo..."
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all resize-none"
                    />
                  </div>
                </div>
              </div>
            </form>
          </div>

          {/* COLUNA DIREITA: Resumo da Consulta */}
          <aside className="lg:col-span-4 flex flex-col gap-6 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-[#852A91]/15 shadow-xs p-6">
              <div className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 mb-5">
                <div className="relative shrink-0">
                  <div className="w-14 h-14 rounded-full bg-[#F7ECF8] flex items-center justify-center text-[#852A91] font-bold text-lg border-2 border-white shadow-xs">
                    {doctorInitials}
                  </div>
                  <div className="absolute -bottom-1 -right-1 bg-[#852A91] text-white p-1 rounded-full shadow-xs">
                    <span className="material-symbols-outlined text-[12px] block">verified</span>
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#1E293B] leading-snug truncate">
                    {activeDoctor.name}
                  </h3>
                  <p className="text-xs text-[#852A91] font-semibold">
                    {activeDoctor.crm ?? doctorCrm}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="bg-[#F8FAFC] rounded-xl p-3 border border-slate-200 flex flex-col">
                  <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px] text-[#852A91]">
                      calendar_month
                    </span>
                    Data
                  </span>
                  <span className="text-sm font-bold text-[#1E293B] mt-1">
                    {formattedDateDisplay}
                  </span>
                </div>
                <div className="bg-[#F8FAFC] rounded-xl p-3 border border-slate-200 flex flex-col">
                  <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px] text-[#852A91]">
                      meeting_room
                    </span>
                    Sala / Clínica
                  </span>
                  <span className="text-sm font-bold text-[#1E293B] mt-1 truncate">
                    {resolvedClinicLabel}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="submit"
                  form="emergency-guest-form"
                  disabled={isSubmitting}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#852A91] hover:bg-[#6F217B] disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-[#852A91]/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  <span>{isSubmitting ? 'Confirmando...' : 'Confirmar Agendamento'}</span>
                  <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                </button>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-[#64748B] text-[11px]">
                <span className="material-symbols-outlined text-[#852A91] text-[16px]">
                  verified_user
                </span>
                <span>Criptografia de ponta a ponta • Em conformidade com a LGPD e CFM</span>
              </div>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
};
