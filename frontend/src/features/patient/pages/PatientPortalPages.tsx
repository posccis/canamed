import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { patientPaths } from '../../../navigation/routes';
import { type SereneNavTab } from '../components/PatientLayoutSerene';
import { useClinicBySlug } from '../useClinicBySlug';
import { PublicEntryLanding } from './PublicEntryLanding';
import { WalkInBookingPage } from './WalkInBookingPage';
import { GuestBookingFormPage } from './GuestBookingFormPage';
import { AdvancedRegistrationPage } from './AdvancedRegistrationPage';
import {
  PresentialAppointmentConfirmationPage,
  type PresentialConfirmationData,
} from './PresentialAppointmentConfirmationPage';
import { PatientDashboardPage } from './PatientDashboardPage';
import { DigitalPrenatalCardPage } from './DigitalPrenatalCardPage';
import { PatientLayoutSerene } from '../components/PatientLayoutSerene';

/**
 * Tela 1: Acolhimento e Entrada Pública (/p/:slug)
 */
export function PatientHomePage() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const paths = patientPaths(slug);
  const clinicState = useClinicBySlug(slug);

  return (
    <PublicEntryLanding
      clinicName={clinicState.status === 'ready' ? clinicState.clinic.name : 'Cana Med Mulher'}
      onSelectGuestBooking={() => navigate(paths.agendarAvulso)}
      onSelectCreateAccount={() => navigate(paths.cadastroAvancado)}
      onSelectLogin={() => navigate(paths.dashboard)}
    />
  );
}

/**
 * Tela 2: Agendamento Avulso e Seleção de Queixa (/p/:slug/agendar-avulso)
 */
export function PatientWalkInBookingPage() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const paths = patientPaths(slug);

  const handleNavigateTab = (tab: string) => {
    if (tab === 'inicio') navigate(paths.base);
    else if (tab === 'agendar') navigate(paths.agendarAvulso);
    else if (tab === 'consultas') navigate(paths.consultas);
    else if (tab === 'prenatal') navigate(paths.cartaoGestante);
    else if (tab === 'perfil') navigate(paths.cadastroAvancado);
  };

  return (
    <WalkInBookingPage
      onBack={() => navigate(paths.base)}
      onContinue={() => navigate(paths.cadastroRapido)}
      onNavigateTab={handleNavigateTab}
    />
  );
}

/**
 * Tela 3: Formulário de Agendamento Ágil (/p/:slug/cadastro-rapido)
 * RN-020 / [P0-2]: Sem bottom navigation para desempilhar teclado virtual.
 */
export function PatientGuestBookingPage() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const paths = patientPaths(slug);

  const handleNavigateTab = (tab: string) => {
    if (tab === 'inicio') navigate(paths.base);
    else if (tab === 'agendar') navigate(paths.agendarAvulso);
    else if (tab === 'consultas') navigate(paths.consultas);
    else if (tab === 'prenatal') navigate(paths.cartaoGestante);
    else if (tab === 'perfil') navigate(paths.cadastroAvancado);
  };

  return (
    <GuestBookingFormPage
      onBack={() => navigate('/')}
      onSuccess={(res) =>
        navigate(`${paths.base}/confirmacao-presencial`, {
          state: {
            doctorName: res.doctorName,
            startsAt: res.startsAt,
          } satisfies PresentialConfirmationData,
        })
      }
      onNavigateTab={handleNavigateTab}
    />
  );
}

/**
 * Tela de Confirmação de Agendamento Presencial (/p/:slug/confirmacao-presencial)
 */
export function PatientPresentialConfirmationPage() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const clinicState = useClinicBySlug(slug);
  const stateData = (location.state as PresentialConfirmationData | null) ?? undefined;

  return (
    <PresentialAppointmentConfirmationPage
      data={{
        ...stateData,
        clinicName:
          stateData?.clinicName ??
          (clinicState.status === 'ready' ? clinicState.clinic.name : undefined),
      }}
      onBackHome={() => navigate('/')}
    />
  );
}

/**
 * Tela 4: Cadastro Avançado e Histórico Ginecológico (/p/:slug/cadastro-avancado)
 * RN-020 / [P0-2]: Sem bottom navigation.
 */
export function PatientAdvancedRegistrationPage() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const paths = patientPaths(slug);

  const handleNavigateTab = (tab: string) => {
    if (tab === 'inicio') navigate(paths.base);
    else if (tab === 'agendar') navigate(paths.agendarAvulso);
    else if (tab === 'consultas') navigate(paths.consultas);
    else if (tab === 'prenatal') navigate(paths.cartaoGestante);
    else if (tab === 'perfil') navigate(paths.cadastroAvancado);
  };

  return (
    <AdvancedRegistrationPage
      onBack={() => navigate('/')}
      onSubmit={() => navigate(paths.dashboard)}
      onNavigateTab={handleNavigateTab}
    />
  );
}

/**
 * Tela 5: Dashboard da Paciente (/p/:slug/dashboard)
 */
function readPatientPortalSession(slug: string): { token?: string; patientName?: string } {
  try {
    const raw =
      localStorage.getItem(`canamed_patient_session_${slug}`) ??
      localStorage.getItem('canamed_patient_session');
    if (raw) {
      return JSON.parse(raw) as { token?: string; patientName?: string };
    }
  } catch {
    // ignore
  }
  return {};
}

export function PatientDashboardRoute() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const paths = patientPaths(slug);
  const session = readPatientPortalSession(slug);

  const handleTabChange = (tab: SereneNavTab) => {
    if (tab === 'inicio') navigate(paths.dashboard);
    else if (tab === 'agendar') navigate(paths.agendarAvulso);
    else if (tab === 'consultas') navigate(paths.consultas);
    else if (tab === 'cartao-gestante') navigate(paths.cartaoGestante);
    else if (tab === 'plantao') navigate(paths.agendarAvulso);
    else if (tab === 'perfil') navigate(paths.perfil);
  };

  return (
    <PatientLayoutSerene
      activeTab="inicio"
      hideBottomNav={true}
      onTabChange={handleTabChange}
      onLogout={() => navigate(paths.base, { replace: true })}
    >
      <PatientDashboardPage
        patientName={session.patientName}
        onBookAppointment={() => navigate(paths.agendarAvulso)}
        onNavigateSection={(section) => {
          if (section === 'cartao-gestante') navigate(paths.cartaoGestante);
          else if (section === 'consultas') navigate(paths.consultas);
          else if (section === 'exames') navigate(paths.cartaoGestante);
          else if (section === 'contato') navigate(paths.agendarAvulso);
        }}
        onNavigateTab={(tab) => {
          if (tab === 'inicio') navigate(paths.dashboard);
          else if (tab === 'agendar') navigate(paths.agendarAvulso);
          else if (tab === 'consultas') navigate(paths.consultas);
          else if (tab === 'prenatal') navigate(paths.cartaoGestante);
          else if (tab === 'perfil') navigate(paths.perfil);
        }}
      />
    </PatientLayoutSerene>
  );
}

/**
 * Tela 6: Cartão da Gestante Digital (/p/:slug/cartao-gestante)
 */
export function PatientPrenatalCardRoute() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const paths = patientPaths(slug);
  const session = readPatientPortalSession(slug);
  const sessionToken = session.token;

  const handleTabChange = (tab: SereneNavTab) => {
    if (tab === 'inicio') navigate(paths.dashboard);
    else if (tab === 'agendar') navigate(paths.agendarAvulso);
    else if (tab === 'consultas') navigate(paths.consultas);
    else if (tab === 'cartao-gestante') navigate(paths.cartaoGestante);
    else if (tab === 'plantao') navigate(paths.agendarAvulso);
    else if (tab === 'perfil') navigate(paths.perfil);
  };

  return (
    <PatientLayoutSerene
      activeTab="cartao-gestante"
      hideBottomNav={true}
      breadcrumbs={[
        { label: 'Início', href: paths.dashboard },
        { label: 'Pré-Natal', href: paths.dashboard },
        { label: 'Cartão da Gestante' },
      ]}
      onTabChange={handleTabChange}
      onLogout={() => navigate(paths.base, { replace: true })}
    >
      <DigitalPrenatalCardPage
        sessionToken={sessionToken}
        patientName={session.patientName || 'Paciente'}
        visits={sessionToken ? [] : undefined}
        documents={sessionToken ? [] : undefined}
        onBack={() => navigate(paths.dashboard)}
        onNavigateTab={(tab) => {
          if (tab === 'inicio') navigate(paths.dashboard);
          else if (tab === 'agendar') navigate(paths.agendarAvulso);
          else if (tab === 'consultas') navigate(paths.consultas);
          else if (tab === 'prenatal') navigate(paths.cartaoGestante);
          else if (tab === 'perfil') navigate(paths.perfil);
        }}
      />
    </PatientLayoutSerene>
  );
}

/**
 * Rotas de compatibilidade
 */
export function PatientBookingPage() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const paths = patientPaths(slug);

  return (
    <WalkInBookingPage
      onBack={() => navigate(paths.base)}
      onContinue={() => navigate(paths.cadastroRapido)}
    />
  );
}

export function PatientAppointmentsPage() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const paths = patientPaths(slug);

  return (
    <PatientLayoutSerene
      activeTab="consultas"
      onTabChange={(tab) => {
        if (tab === 'inicio') navigate(paths.dashboard);
        else if (tab === 'agendar') navigate(paths.agendarAvulso);
        else if (tab === 'cartao-gestante') navigate(paths.cartaoGestante);
      }}
      onLogout={() => navigate(paths.base, { replace: true })}
    >
      <PatientDashboardPage onBookAppointment={() => navigate(paths.agendarAvulso)} />
    </PatientLayoutSerene>
  );
}

export function PatientDocumentsPage() {
  return <PatientPrenatalCardRoute />;
}

export function PatientProfilePage() {
  const { slug = 'cana-med' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const paths = patientPaths(slug);

  return (
    <PatientLayoutSerene
      activeTab="perfil"
      onTabChange={(tab) => {
        if (tab === 'inicio') navigate(paths.dashboard);
        else if (tab === 'agendar') navigate(paths.agendarAvulso);
        else if (tab === 'cartao-gestante') navigate(paths.cartaoGestante);
      }}
      onLogout={() => navigate(paths.base, { replace: true })}
    >
      <AdvancedRegistrationPage
        onBack={() => navigate(paths.dashboard)}
        onSubmit={() => navigate(paths.dashboard)}
      />
    </PatientLayoutSerene>
  );
}

