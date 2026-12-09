import React, { useState } from 'react';
import { CanamedLogoLonga } from '../../../shared/CanamedLogo';
import '../patient-serene.css';

export interface AdvancedRegistrationFormData {
  fullName: string;
  cpf: string;
  birthDate: string;
  phone: string;
  email: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  bloodType: string;
  lastMenstrualPeriod: string;
  allergies: string[];
  gestations: number;
  births: number;
  abortions: number;
  continuousMeds: string;
  insuranceName: string;
  insuranceCardNumber: string;
  insurancePlanTier: string;
  consentTelemedicine: boolean;
  consentLgpd: boolean;
  consentWhatsappReminders: boolean;
}

export interface AdvancedRegistrationPageProps {
  initialData?: Partial<AdvancedRegistrationFormData>;
  onBack?: () => void;
  onSaveDraft?: (data: AdvancedRegistrationFormData) => void;
  onSubmit?: (data: AdvancedRegistrationFormData) => void;
  onNavigateTab?: (tab: string) => void;
}

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const ALLERGY_OPTIONS = [
  'Dipirona',
  'Penicilina',
  'Anti-inflamatórios (AINEs)',
  'Sulfas',
  'Iodo / Contraste',
  'Nenhuma conhecida',
];
const INSURANCE_OPTIONS = [
  { id: 'bradesco', label: 'Bradesco Saúde' },
  { id: 'amil', label: 'Amil One' },
  { id: 'sulamerica', label: 'SulAmérica' },
  { id: 'omint', label: 'Omint' },
  { id: 'particular', label: 'Particular / Reemb.' },
];

export const AdvancedRegistrationPage: React.FC<AdvancedRegistrationPageProps> = ({
  initialData,
  onBack,
  onSaveDraft,
  onSubmit,
}) => {
  const [fullName, setFullName] = useState(initialData?.fullName ?? 'Mariana Clara Silveira');
  const [cpf, setCpf] = useState(initialData?.cpf ?? '382.491.028-55');
  const [birthDate, setBirthDate] = useState(initialData?.birthDate ?? '1994-08-14');
  const [phone, setPhone] = useState(initialData?.phone ?? '(11) 98452-3301');
  const [email, setEmail] = useState(initialData?.email ?? 'mariana.clara@email.com');
  const [emergencyContactName, setEmergencyContactName] = useState(
    initialData?.emergencyContactName ?? 'Lucas Silveira',
  );
  const [emergencyContactRelation, setEmergencyContactRelation] = useState(
    initialData?.emergencyContactRelation ?? 'Cônjuge',
  );
  const [bloodType, setBloodType] = useState(initialData?.bloodType ?? 'A+');
  const [lastMenstrualPeriod, setLastMenstrualPeriod] = useState(
    initialData?.lastMenstrualPeriod ?? '',
  );
  const [allergies, setAllergies] = useState<string[]>(initialData?.allergies ?? ['Dipirona']);
  const [customAllergyInput, setCustomAllergyInput] = useState('');
  const [showCustomAllergy, setShowCustomAllergy] = useState(false);
  const [gestations, setGestations] = useState(initialData?.gestations ?? 1);
  const [births, setBirths] = useState(initialData?.births ?? 0);
  const [abortions, setAbortions] = useState(initialData?.abortions ?? 0);
  const [continuousMeds, setContinuousMeds] = useState(
    initialData?.continuousMeds ?? 'Ácido Fólico 5mg, Ômega 3 DHA Materno',
  );
  const [insuranceName, setInsuranceName] = useState(initialData?.insuranceName ?? 'Bradesco Saúde');
  const [insuranceCardNumber, setInsuranceCardNumber] = useState(
    initialData?.insuranceCardNumber ?? '7048 2901 4489 001',
  );
  const [insurancePlanTier, setInsurancePlanTier] = useState(
    initialData?.insurancePlanTier ?? 'Top Nacional Plus - Obstetrícia',
  );
  const [consentTelemedicine, setConsentTelemedicine] = useState(
    initialData?.consentTelemedicine ?? true,
  );
  const [consentLgpd, setConsentLgpd] = useState(initialData?.consentLgpd ?? true);
  const [consentWhatsappReminders, setConsentWhatsappReminders] = useState(
    initialData?.consentWhatsappReminders ?? false,
  );
  const [isDirty, setIsDirty] = useState(false);

  const getFormData = (): AdvancedRegistrationFormData => ({
    fullName,
    cpf,
    birthDate,
    phone,
    email,
    emergencyContactName,
    emergencyContactRelation,
    bloodType,
    lastMenstrualPeriod,
    allergies,
    gestations,
    births,
    abortions,
    continuousMeds,
    insuranceName,
    insuranceCardNumber,
    insurancePlanTier,
    consentTelemedicine,
    consentLgpd,
    consentWhatsappReminders,
  });

  const handleBack = () => {
    if (isDirty) {
      const confirmLeave = window.confirm(
        'Você possui alterações não salvas no cadastro. Deseja realmente sair e descartar as alterações?',
      );
      if (!confirmLeave) return;
    }
    onBack?.();
  };

  const handleToggleAllergy = (item: string) => {
    setIsDirty(true);
    if (item === 'Nenhuma conhecida') {
      setAllergies(['Nenhuma conhecida']);
      return;
    }
    const filtered = allergies.filter((a) => a !== 'Nenhuma conhecida');
    if (filtered.includes(item)) {
      setAllergies(filtered.filter((a) => a !== item));
    } else {
      setAllergies([...filtered, item]);
    }
  };

  const handleAddCustomAllergy = () => {
    const trimmed = customAllergyInput.trim();
    if (!trimmed) return;
    setIsDirty(true);
    const filtered = allergies.filter((a) => a !== 'Nenhuma conhecida');
    if (!filtered.includes(trimmed)) {
      setAllergies([...filtered, trimmed]);
    }
    setCustomAllergyInput('');
    setShowCustomAllergy(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.(getFormData());
  };

  const handleDraft = () => {
    onSaveDraft?.(getFormData());
    setIsDirty(false);
  };

  const extraAllergies = allergies.filter(
    (a) => !ALLERGY_OPTIONS.includes(a),
  );

  return (
    <div className="serene-page min-h-screen bg-[#F7F8FA] text-[#1E293B]">
      {/* Top Header sem Sidebar e sem Plantão (usuário ainda sem cadastro completo) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="w-full max-w-[1360px] mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center">
            <CanamedLogoLonga height={36} />
          </div>

          <button
            aria-label="Voltar para a tela inicial"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            type="button"
            onClick={handleBack}
          >
            <span className="material-symbols-outlined text-base">arrow_back</span>
            <span>Voltar para a tela inicial</span>
          </button>
        </div>
      </header>

      <main className="w-full max-w-[1360px] mx-auto px-4 lg:px-8 py-6 lg:py-8 space-y-8">
        {/* Hero / Title Section with Multi-Step Progress Tracker (Stitch Web) */}
        <section className="bg-white rounded-2xl p-6 lg:p-8 border border-[#852A91]/15 shadow-sm relative overflow-hidden">
          <div className="hidden lg:block absolute -right-24 -top-24 w-80 h-80 bg-[#F7ECF8] rounded-full blur-3xl pointer-events-none opacity-80" />
          <div className="relative z-10 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-6">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F7ECF8] text-[#852A91] text-xs font-bold border border-[#B77AD8]/40 mb-3">
                <span className="material-symbols-outlined text-sm">verified_user</span>
                <span>Prontuário Médico Digital Conectado • CFM &amp; LGPD Compliant</span>
              </div>
              <h1 className="text-2xl lg:text-3xl font-extrabold text-[#1E293B] tracking-tight">
                Cadastro Avançado da Paciente
              </h1>
              <p className="text-sm lg:text-base text-[#64748B] mt-2 max-w-2xl leading-relaxed">
                Preencha suas informações clínicas e histórico para um acompanhamento médico contínuo, seguro e personalizado com a nossa equipe de ginecologia e obstetrícia.
              </p>
            </div>

            {/* Progress Indicator Pill Box */}
            <div className="xl:w-80 bg-[#F8F1FF]/70 border border-[#E2E6EC] rounded-xl p-4 shrink-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#852A91] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#852A91] animate-pulse" />
                  Passo 1 de 3
                </span>
                <span className="text-xs font-bold text-[#852A91] bg-[#F7ECF8] px-2.5 py-0.5 rounded-full">
                  75% Concluído
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#852A91] to-[#D83C91] transition-all duration-500"
                  style={{ width: '75%' }}
                />
              </div>
              <div className="flex items-center justify-between mt-2.5 text-[11px] text-slate-500 font-semibold">
                <span className="flex items-center gap-1 text-[#852A91]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#852A91]" /> 1. Dados Clínicos
                </span>
                <span>2. Exames</span>
                <span>3. Validação</span>
              </div>
            </div>
          </div>
        </section>

        {/* Main Grid: Form Sections (8 cols) + Supportive Summary Bento (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* FORM COLUMN */}
          <form
            className="lg:col-span-8 flex flex-col gap-6"
            id="clinical-record-form"
            onSubmit={handleSubmit}
          >
            {/* 1. IDENTIFICAÇÃO E CONTATO */}
            <section className="bg-white rounded-2xl p-6 lg:p-7 border border-slate-200 shadow-xs">
              <div className="flex items-center gap-3 pb-5 border-b border-slate-100 mb-6">
                <div className="w-10 h-10 rounded-xl bg-[#F7ECF8] flex items-center justify-center text-[#852A91] shrink-0">
                  <span className="material-symbols-outlined text-xl">badge</span>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#1E293B]">
                    1. Identificação e Contato
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Dados cadastrais básicos para emissão de pedidos e comunicação assistencial.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    htmlFor="full-name"
                  >
                    Nome Completo da Paciente <span className="text-[#852A91]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="full-name"
                      required
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setIsDirty(true);
                        setFullName(e.target.value);
                      }}
                      className="w-full h-11 px-4 pr-10 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                    />
                    <span className="material-symbols-outlined text-slate-400 absolute right-3.5 top-3 text-[20px]">
                      person
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    htmlFor="cpf-input"
                  >
                    CPF
                  </label>
                  <div className="relative">
                    <input
                      id="cpf-input"
                      type="text"
                      value={cpf}
                      onChange={(e) => {
                        setIsDirty(true);
                        setCpf(e.target.value);
                      }}
                      placeholder="000.000.000-00"
                      className="w-full h-11 px-4 pr-10 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                    />
                    <span className="material-symbols-outlined text-slate-400 absolute right-3.5 top-3 text-[20px]">
                      fingerprint
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    htmlFor="birth-date"
                  >
                    Data de Nascimento
                  </label>
                  <input
                    id="birth-date"
                    type="date"
                    value={birthDate}
                    onChange={(e) => {
                      setIsDirty(true);
                      setBirthDate(e.target.value);
                    }}
                    className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                  />
                </div>

                <div>
                  <label
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    htmlFor="phone-input"
                  >
                    Celular / WhatsApp
                  </label>
                  <div className="relative">
                    <input
                      id="phone-input"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setIsDirty(true);
                        setPhone(e.target.value);
                      }}
                      placeholder="(00) 00000-0000"
                      className="w-full h-11 px-4 pr-10 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                    />
                    <span className="material-symbols-outlined text-slate-400 absolute right-3.5 top-3 text-[20px]">
                      chat
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    htmlFor="email-input"
                  >
                    E-mail para Laudos
                  </label>
                  <div className="relative">
                    <input
                      id="email-input"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setIsDirty(true);
                        setEmail(e.target.value);
                      }}
                      placeholder="exemplo@email.com"
                      className="w-full h-11 px-4 pr-10 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                    />
                    <span className="material-symbols-outlined text-slate-400 absolute right-3.5 top-3 text-[20px]">
                      mail
                    </span>
                  </div>
                </div>

                {/* Contato de Emergência */}
                <div className="md:col-span-2 pt-2">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-[#852A91] text-lg">
                        emergency_home
                      </span>
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Contato de Emergência &amp; Parentesco
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        type="text"
                        aria-label="Nome do contato de emergência"
                        value={emergencyContactName}
                        onChange={(e) => {
                          setIsDirty(true);
                          setEmergencyContactName(e.target.value);
                        }}
                        placeholder="Nome do contato (Ex: Lucas Silveira)"
                        className="md:col-span-2 h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20"
                      />
                      <select
                        aria-label="Grau de parentesco"
                        value={emergencyContactRelation}
                        onChange={(e) => {
                          setIsDirty(true);
                          setEmergencyContactRelation(e.target.value);
                        }}
                        className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20"
                      >
                        <option value="Cônjuge">Cônjuge / Parceiro(a)</option>
                        <option value="Mãe">Mãe</option>
                        <option value="Pai">Pai</option>
                        <option value="Irmã(o)">Irmã(o)</option>
                        <option value="Outro">Outro familiar</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. HISTÓRICO GINECOLÓGICO & CLÍNICO */}
            <section className="bg-white rounded-2xl p-6 lg:p-7 border border-slate-200 shadow-xs">
              <div className="flex items-center gap-3 pb-5 border-b border-slate-100 mb-6">
                <div className="w-10 h-10 rounded-xl bg-[#F7ECF8] flex items-center justify-center text-[#852A91] shrink-0">
                  <span className="material-symbols-outlined text-xl">favorite</span>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#1E293B]">
                    2. Histórico Ginecológico &amp; Clínico
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Histórico clínico fundamental para segurança obstétrica e diagnóstica.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Tipo Sanguíneo */}
                <div>
                  <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Tipo Sanguíneo e Fator Rh
                  </span>
                  <div className="grid grid-cols-4 gap-2" id="blood-group-selector">
                    {BLOOD_TYPES.map((bt) => {
                      const isSelected = bloodType === bt;
                      return (
                        <button
                          key={bt}
                          type="button"
                          onClick={() => {
                            setIsDirty(true);
                            setBloodType(bt);
                          }}
                          className={`blood-chip h-10 rounded-xl text-xs font-bold flex items-center justify-center transition-all border ${
                            isSelected
                              ? 'active border-[#852A91] bg-[#F7ECF8] text-[#852A91]'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-[#852A91]'
                          }`}
                        >
                          {bt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* DUM */}
                <div>
                  <label
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                    htmlFor="dum-input"
                  >
                    Data da Última Menstruação (DUM)
                  </label>
                  <input
                    id="dum-input"
                    type="date"
                    value={lastMenstrualPeriod}
                    onChange={(e) => {
                      setIsDirty(true);
                      setLastMenstrualPeriod(e.target.value);
                    }}
                    className="w-full h-10 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                  />
                  <p className="text-xs text-[#64748B] mt-1.5 flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm text-[#852A91]">info</span>
                    Calcula a Idade Gestacional (IG) no Cartão da Gestante
                  </p>
                </div>

                {/* Alergias */}
                <div className="md:col-span-2">
                  <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Alergias a Medicamentos Conhecidas
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[...ALLERGY_OPTIONS, ...extraAllergies].map((item) => {
                      const selected = allergies.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => handleToggleAllergy(item)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                            selected
                              ? 'bg-[#F7ECF8] border-[#852A91] text-[#852A91] font-bold'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#852A91]'
                          }`}
                        >
                          {selected ? (
                            <span className="material-symbols-outlined text-sm">check</span>
                          ) : null}
                          <span>{item}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setShowCustomAllergy((prev) => !prev)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-dashed border-slate-300 text-slate-600 hover:text-[#852A91] hover:border-[#852A91] text-xs font-semibold"
                    >
                      <span className="material-symbols-outlined text-sm">add</span>
                      <span>Outra alergia</span>
                    </button>
                  </div>

                  {showCustomAllergy ? (
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={customAllergyInput}
                        onChange={(e) => setCustomAllergyInput(e.target.value)}
                        placeholder="Digite o nome do medicamento ou substância"
                        className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomAllergy}
                        className="px-4 h-9 rounded-lg bg-[#852A91] text-white text-xs font-bold"
                      >
                        Adicionar
                      </button>
                    </div>
                  ) : null}
                </div>

                {/* Histórico Obstétrico GPA */}
                <div className="md:col-span-2">
                  <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Histórico Obstétrico (GPA)
                  </span>
                  <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-center">
                      <span className="block text-xs font-bold text-slate-600">Gestações (G)</span>
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <button
                          type="button"
                          aria-label="Diminuir gestações"
                          onClick={() => {
                            setIsDirty(true);
                            setGestations(Math.max(0, gestations - 1));
                          }}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center text-sm font-bold"
                        >
                          -
                        </button>
                        <span
                          data-testid="gpa-gestations"
                          className="text-base font-bold text-[#852A91] w-6 text-center"
                        >
                          {gestations}
                        </span>
                        <button
                          type="button"
                          aria-label="Aumentar gestações"
                          onClick={() => {
                            setIsDirty(true);
                            setGestations(gestations + 1);
                          }}
                          className="w-8 h-8 rounded-lg bg-[#F7ECF8] text-[#852A91] hover:bg-[#B77AD8]/30 flex items-center justify-center text-sm font-bold"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-[11px] text-slate-500 mt-1 block">
                        Gestação atual inclusa
                      </span>
                    </div>

                    <div className="text-center border-l border-r border-slate-200 px-2">
                      <span className="block text-xs font-bold text-slate-600">Partos (P)</span>
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <button
                          type="button"
                          aria-label="Diminuir partos"
                          onClick={() => {
                            setIsDirty(true);
                            setBirths(Math.max(0, births - 1));
                          }}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center text-sm font-bold"
                        >
                          -
                        </button>
                        <span
                          data-testid="gpa-births"
                          className="text-base font-bold text-[#1E293B] w-6 text-center"
                        >
                          {births}
                        </span>
                        <button
                          type="button"
                          aria-label="Aumentar partos"
                          onClick={() => {
                            setIsDirty(true);
                            setBirths(births + 1);
                          }}
                          className="w-8 h-8 rounded-lg bg-[#F7ECF8] text-[#852A91] hover:bg-[#B77AD8]/30 flex items-center justify-center text-sm font-bold"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-[11px] text-slate-500 mt-1 block">
                        Normais / Cesáreas
                      </span>
                    </div>

                    <div className="text-center">
                      <span className="block text-xs font-bold text-slate-600">Abortos (A)</span>
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <button
                          type="button"
                          aria-label="Diminuir abortos"
                          onClick={() => {
                            setIsDirty(true);
                            setAbortions(Math.max(0, abortions - 1));
                          }}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center text-sm font-bold"
                        >
                          -
                        </button>
                        <span
                          data-testid="gpa-abortions"
                          className="text-base font-bold text-[#1E293B] w-6 text-center"
                        >
                          {abortions}
                        </span>
                        <button
                          type="button"
                          aria-label="Aumentar abortos"
                          onClick={() => {
                            setIsDirty(true);
                            setAbortions(abortions + 1);
                          }}
                          className="w-8 h-8 rounded-lg bg-[#F7ECF8] text-[#852A91] hover:bg-[#B77AD8]/30 flex items-center justify-center text-sm font-bold"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-[11px] text-slate-500 mt-1 block">
                        Espontâneo / Outros
                      </span>
                    </div>
                  </div>
                </div>

                {/* Medicamentos em Uso Contínuo */}
                <div className="md:col-span-2">
                  <label
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    htmlFor="supplements"
                  >
                    Uso Contínuo de Medicamentos ou Suplementação Gestacional
                  </label>
                  <textarea
                    id="supplements"
                    rows={2}
                    value={continuousMeds}
                    onChange={(e) => {
                      setIsDirty(true);
                      setContinuousMeds(e.target.value);
                    }}
                    placeholder="Ex: Ácido Fólico 5mg/dia, Sulfato Ferroso, Levotiroxina 50mcg..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                  />
                </div>
              </div>
            </section>

            {/* 3. CONVÊNIO OU REEMBOLSO */}
            <section className="bg-white rounded-2xl p-6 lg:p-7 border border-slate-200 shadow-xs">
              <div className="flex items-center gap-3 pb-5 border-b border-slate-100 mb-6">
                <div className="w-10 h-10 rounded-xl bg-[#F7ECF8] flex items-center justify-center text-[#852A91] shrink-0">
                  <span className="material-symbols-outlined text-xl">credit_card</span>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#1E293B]">
                    3. Convênio ou Reembolso
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Conecte sua cobertura médica para faturamento ágil de consultas e exames.
                  </p>
                </div>
              </div>

              <div className="mb-5">
                <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Operadora ou Modalidade
                </span>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {INSURANCE_OPTIONS.map((opt) => {
                    const isSelected = insuranceName === opt.label;
                    return (
                      <label
                        key={opt.id}
                        className={`flex items-center gap-2.5 p-3 rounded-xl cursor-pointer transition-colors border ${
                          isSelected
                            ? 'border-2 border-[#852A91] bg-[#F7ECF8]/60 font-bold text-[#852A91]'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#852A91]'
                        } ${opt.id === 'particular' ? 'col-span-2 md:col-span-2' : ''}`}
                      >
                        <input
                          type="radio"
                          name="insuranceName"
                          checked={isSelected}
                          onChange={() => {
                            setIsDirty(true);
                            setInsuranceName(opt.label);
                          }}
                          className="accent-[#852A91] h-4 w-4"
                        />
                        <span className="text-xs font-semibold">{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    htmlFor="card-number"
                  >
                    Número da Carteirinha
                  </label>
                  <input
                    id="card-number"
                    type="text"
                    value={insuranceCardNumber}
                    onChange={(e) => {
                      setIsDirty(true);
                      setInsuranceCardNumber(e.target.value);
                    }}
                    className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    htmlFor="plan-tier"
                  >
                    Plano / Categoria
                  </label>
                  <input
                    id="plan-tier"
                    type="text"
                    value={insurancePlanTier}
                    onChange={(e) => {
                      setIsDirty(true);
                      setInsurancePlanTier(e.target.value);
                    }}
                    className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm focus:outline-none focus:border-[#852A91] focus:ring-2 focus:ring-[#852A91]/20 transition-all"
                  />
                </div>
              </div>
            </section>

            {/* 4. SEGURANÇA, CONSENTIMENTO E LGPD */}
            <section className="bg-white rounded-2xl p-6 lg:p-7 border border-slate-200 shadow-xs">
              <div className="flex items-center gap-3 pb-5 border-b border-slate-100 mb-6">
                <div className="w-10 h-10 rounded-xl bg-[#F7ECF8] flex items-center justify-center text-[#852A91] shrink-0">
                  <span className="material-symbols-outlined text-xl">security</span>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#1E293B]">
                    4. Segurança, Consentimento e LGPD
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Seus dados de saúde são protegidos por sigilo médico e criptografia.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentTelemedicine}
                    onChange={(e) => {
                      setIsDirty(true);
                      setConsentTelemedicine(e.target.checked);
                    }}
                    className="mt-0.5 h-4 w-4 accent-[#852A91]"
                  />
                  <span className="text-xs text-slate-700 leading-snug">
                    <strong>Consentimento de Telemedicina:</strong> Autorizo o atendimento por vídeo-chamada e emissão de laudos e atestados digitais conforme resolução CFM nº 2.314/2022.
                  </span>
                </label>

                <label
                  htmlFor="consent-lgpd"
                  className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer"
                >
                  <input
                    id="consent-lgpd"
                    type="checkbox"
                    checked={consentLgpd}
                    onChange={(e) => {
                      setIsDirty(true);
                      setConsentLgpd(e.target.checked);
                    }}
                    className="mt-0.5 h-4 w-4 accent-[#852A91]"
                  />
                  <span className="text-xs text-slate-700 leading-snug">
                    Declaro a veracidade dos dados clínicos fornecidos e autorizo a{' '}
                    <strong>Cana Med Mulher</strong> a armazenar e processar meu prontuário ginecológico e obstétrico em conformidade com as resoluções do CFM e a LGPD (Lei 13.709/18).
                  </span>
                </label>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentWhatsappReminders}
                    onChange={(e) => {
                      setIsDirty(true);
                      setConsentWhatsappReminders(e.target.checked);
                    }}
                    className="mt-0.5 h-4 w-4 accent-[#852A91]"
                  />
                  <span className="text-xs text-slate-700 leading-snug">
                    Receber lembretes de consultas, orientações gestacionais e avisos de exames diretamente no WhatsApp cadastrado.
                  </span>
                </label>
              </div>
            </section>

            {/* FORM ACTION BUTTONS */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2 pb-6">
              <button
                type="button"
                onClick={handleDraft}
                className="w-full sm:w-auto h-12 px-6 rounded-xl bg-white border border-[#852A91] hover:bg-[#F7ECF8] text-[#852A91] font-bold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-base">save</span>
                <span>Salvar rascunho</span>
              </button>

              <button
                type="submit"
                className="w-full sm:w-auto h-12 px-8 rounded-xl bg-[#852A91] hover:bg-[#6F217B] text-white font-bold text-sm shadow-md shadow-[#852A91]/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <span>Concluir Cadastro</span>
                <span className="material-symbols-outlined text-lg">check_circle</span>
              </button>
            </div>
          </form>

          {/* SUPPORTIVE LATERAL COLUMN (4 Cols - Desktop Bento) */}
          <aside className="lg:col-span-4 flex flex-col gap-6 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl p-6 border border-[#852A91]/15 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-[#F7ECF8] flex items-center justify-center text-[#852A91] mb-4">
                <span className="material-symbols-outlined text-2xl">shield_with_heart</span>
              </div>
              <h3 className="text-lg font-bold text-[#1E293B] mb-2">
                Por que o cadastro avançado?
              </h3>
              <p className="text-xs text-[#64748B] mb-5 leading-relaxed">
                Seu prontuário único permite que qualquer especialista da clínica tome decisões clínicas precisas, sem necessidade de repetir formulários a cada consulta.
              </p>

              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="w-8 h-8 rounded-lg bg-[#F7ECF8] flex items-center justify-center text-[#852A91] shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-lg">sync</span>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#1E293B]">Histórico sincronizado</h4>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-snug">
                      Seus obstetras e ginecologistas acessam a mesma linha do tempo clínica com segurança.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="w-8 h-8 rounded-lg bg-[#F7ECF8] flex items-center justify-center text-[#852A91] shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-lg">clinical_notes</span>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#1E293B]">Prescrições digitais CFM</h4>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-snug">
                      Receitas médicas com QR Code e validade jurídica direta nas farmácias parceiras.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="w-8 h-8 rounded-lg bg-[#F7ECF8] flex items-center justify-center text-[#852A91] shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-lg">pregnant_woman</span>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#1E293B]">Cartão da Gestante Digital</h4>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-snug">
                      Acesso imediato à curva de crescimento fetal, exames laboratoriais e DUM sempre à mão.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-[#F7ECF8] via-white to-[#F3EAFF] p-6 rounded-2xl border border-[#B77AD8]/40 shadow-xs">
              <div className="flex items-center gap-2.5 mb-2">
                <span className="material-symbols-outlined text-[#852A91] text-xl">
                  contact_support
                </span>
                <h3 className="text-sm font-bold text-[#1E293B]">
                  Precisa de auxílio no preenchimento?
                </h3>
              </div>
              <p className="text-xs text-[#64748B] mb-4 leading-relaxed">
                Nossa equipe de acolhimento e enfermagem está disponível para tirar dúvidas sobre suas guias ou dados obstétricos.
              </p>
              <a
                href="tel:08007702262"
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl border border-[#852A91] text-[#852A91] text-xs font-bold hover:bg-[#F7ECF8] transition-colors"
              >
                <span className="material-symbols-outlined text-base">support_agent</span>
                <span>Falar com Enfermeira Obstétrica</span>
              </a>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};
