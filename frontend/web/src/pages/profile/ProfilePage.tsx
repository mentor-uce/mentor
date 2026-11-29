import React, { useMemo, useState } from 'react';
import {
  AlertBanner,
  Button,
  DashboardLayout,
  DashboardNavItem,
  FormInput,
  StatusBadge,
} from '../../components';

export type UserRole = 'STUDENT' | 'TUTOR';

export interface ProfilePageProps {
  /** Navigation callback for SPA route transitions */
  onNavigate?: (path: string) => void;
  /** Optional initial verification state override; defaults to `?verified=false` check */
  initialEmailVerified?: boolean;
}

/**
 * Extracts up to two uppercase initials from a full name for the profile avatar.
 */
function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U'
  );
}

/**
 * ProfilePage (`/profile`)
 *
 * Implements the authenticated User Profile and Dual-Role Tutor Mode Activation
 * inside `DashboardLayout`, matching Mentor's Figma dashboard aesthetic:
 * - Personal Information card: editable full name & career, read-only `@uce.edu.ec`
 *   institutional email with verification badge, active role pills (`STUDENT` / `TUTOR`),
 *   and a "Guardar cambios" button with async loading and success feedback.
 * - Tutor Mode Activation module:
 *   - Locked state when institutional email is not yet verified.
 *   - Featured `noche` + gradient card (matching Figma's "Próxima tutoría" card)
 *     when verified and currently `STUDENT` only.
 *   - Accessible confirmation modal explicitly stating dual-role preservation
 *     (`STUDENT` + `TUTOR`), unlocking immediate Tutor Panel access upon confirmation.
 */
export const ProfilePage: React.FC<ProfilePageProps> = ({
  onNavigate,
  initialEmailVerified,
}) => {
  const isEmailVerified = useMemo(() => {
    if (typeof initialEmailVerified === 'boolean') return initialEmailVerified;
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('verified') !== 'false';
  }, [initialEmailVerified]);

  const [fullName, setFullName] = useState('Ana Lucía Torres');
  const [career, setCareer] = useState('Ingeniería en Ciencias de la Computación');
  const institutionalEmail = 'ana.torres@uce.edu.ec';

  const [roles, setRoles] = useState<UserRole[]>(['STUDENT']);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | undefined>();

  // Tutor Mode confirmation modal state
  const [isTutorModalOpen, setIsTutorModalOpen] = useState(false);
  const [isActivatingTutor, setIsActivatingTutor] = useState(false);
  const [tutorActivatedBanner, setTutorActivatedBanner] = useState(false);

  const isTutorActive = roles.includes('TUTOR');

  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.assign(path);
    }
  };

  // Sidebar navigation items adapted to active roles
  const navItems: DashboardNavItem[] = [
    {
      id: 'home',
      label: 'Inicio',
      href: '/profile',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      ),
    },
    {
      id: 'profile',
      label: 'Mi perfil',
      href: '/profile',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
    ...(isTutorActive
      ? [
          {
            id: 'tutor-panel',
            label: 'Panel de Tutor',
            href: '/profile#tutor',
            icon: (
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            ),
          },
        ]
      : []),
  ];

  const handleSaveProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileSaved(false);
    setProfileError(undefined);

    if (fullName.trim().length < 3 || career.trim().length < 3) {
      setProfileError('El nombre completo y la carrera deben tener al menos 3 caracteres.');
      return;
    }

    setIsSavingProfile(true);
    window.setTimeout(() => {
      setIsSavingProfile(false);
      setProfileSaved(true);
    }, 700);
  };

  const handleConfirmTutorActivation = () => {
    setIsActivatingTutor(true);
    window.setTimeout(() => {
      setIsActivatingTutor(false);
      setIsTutorModalOpen(false);
      setRoles((prev) => (prev.includes('TUTOR') ? prev : [...prev, 'TUTOR']));
      setTutorActivatedBanner(true);
    }, 800);
  };

  return (
    <DashboardLayout
      navItems={navItems}
      activeItemId="profile"
      user={{
        name: fullName,
        role: isTutorActive ? 'Estudiante · Tutor' : 'Estudiante',
        career,
      }}
      onLogout={() => navigateTo('/login')}
      onNavigate={(item) => navigateTo(item.href)}
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Page Header */}
        <header className="space-y-1">
          <h1 className="font-heading text-2xl tablet:text-3xl font-bold text-noche">
            Mi perfil
          </h1>
          <p className="font-sans text-sm text-slate-600">
            Administra tu información académica en la UCE y gestiona tus roles dentro de Mentor.
          </p>
        </header>

        {/* Success Feedback Banners */}
        {profileSaved && (
          <AlertBanner
            variant="success"
            title="Perfil actualizado"
            message="Tus datos personales y académicos se guardaron correctamente."
          />
        )}

        {tutorActivatedBanner && (
          <AlertBanner
            variant="success"
            title="¡Modo Tutor activado!"
            message="Ahora cuentas con los roles STUDENT y TUTOR. Puedes publicar servicios y definir tus horarios desde el Panel de Tutor."
            action={
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => navigateTo('/profile#tutor')}
              >
                Ir al Panel de Tutor
              </Button>
            }
          />
        )}

        <div className="grid grid-cols-1 desktop:grid-cols-12 gap-6">
          {/* Left Column (7/12): Personal Information Card */}
          <section className="desktop:col-span-7 mentor-card p-6 tablet:p-8 space-y-6">
            {/* Avatar & Identity Summary */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-mentor-border">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-indigo-soft font-heading text-lg font-bold text-indigo">
                  {getInitials(fullName)}
                </div>
                <div>
                  <h2 className="font-heading text-lg font-bold text-noche">
                    {fullName}
                  </h2>
                  <p className="font-sans text-xs text-slate-500">
                    Universidad Central del Ecuador
                  </p>
                </div>
              </div>

              {/* Active Role Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge variant="info">STUDENT</StatusBadge>
                {isTutorActive && (
                  <StatusBadge variant="confirmed" showDot>
                    TUTOR
                  </StatusBadge>
                )}
              </div>
            </div>

            {profileError && (
              <AlertBanner variant="error" message={profileError} />
            )}

            {/* Editable Profile Form */}
            <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
              <FormInput
                label="NOMBRE COMPLETO"
                type="text"
                name="fullName"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setProfileSaved(false);
                }}
                disabled={isSavingProfile}
                required
              />

              <FormInput
                label="CARRERA"
                type="text"
                name="career"
                value={career}
                onChange={(e) => {
                  setCareer(e.target.value);
                  setProfileSaved(false);
                }}
                disabled={isSavingProfile}
                required
              />

              {/* Read-only Institutional Email with Verification Status Badge */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="mentor-label">CORREO INSTITUCIONAL</span>
                  {isEmailVerified ? (
                    <StatusBadge variant="confirmed" showDot>
                      Verificado
                    </StatusBadge>
                  ) : (
                    <StatusBadge variant="pending" showDot>
                      Pendiente de verificación
                    </StatusBadge>
                  )}
                </div>
                <div className="rounded-xl bg-hielo px-4 py-2.5 border border-mentor-border font-sans text-sm font-medium text-noche select-all">
                  {institutionalEmail}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={isSavingProfile}
                >
                  {isSavingProfile ? 'Guardando...' : 'Guardar cambios'}
                </Button>
              </div>
            </form>
          </section>

          {/* Right Column (5/12): Tutor Mode Activation Module */}
          <aside className="desktop:col-span-5 space-y-6">
            {!isEmailVerified ? (
              /* Locked State: Email Not Verified */
              <div className="mentor-card p-6 space-y-4 opacity-90 bg-slate-50/80">
                <div className="flex items-center justify-between">
                  <span className="mentor-label">MODO TUTOR</span>
                  <StatusBadge variant="pending">Bloqueado</StatusBadge>
                </div>

                <h2 className="font-heading text-lg font-bold text-noche">
                  Activa tu perfil de Tutor
                </h2>

                <AlertBanner
                  variant="warning"
                  message="Verifica tu correo institucional @uce.edu.ec para activar el Modo Tutor."
                />

                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  disabled
                >
                  Activar Modo Tutor
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  fullWidth
                  onClick={() =>
                    navigateTo(
                      `/verify-email?email=${encodeURIComponent(institutionalEmail)}`,
                    )
                  }
                >
                  Ir a verificar mi correo
                </Button>
              </div>
            ) : !isTutorActive ? (
              /* Eligible State: Verified Student Ready for Dual Role */
              <div className="relative overflow-hidden rounded-2xl bg-noche p-6 text-white shadow-card">
                {/* Gradient accent bar matching Figma featured card */}
                <div
                  className="absolute inset-x-0 top-0 h-1.5 bg-gradient-cinta"
                  aria-hidden="true"
                />

                <div className="space-y-4 pt-1">
                  <span className="inline-block font-sans text-[11px] font-semibold uppercase tracking-label text-turquesa">
                    ENSEÑAR TAMBIÉN ES APRENDER
                  </span>

                  <h2 className="font-heading text-xl font-bold leading-snug text-white">
                    Comparte lo que dominas como Tutor UCE
                  </h2>

                  <p className="font-sans text-xs leading-relaxed text-slate-300">
                    Publica tutorías en tus materias aprobadas, define tus propios horarios y obtén ingresos verificados ayudando a tus compañeros.
                  </p>

                  <ul className="space-y-2 font-sans text-xs text-slate-200">
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-turquesa shrink-0" />
                      <span>Conservas tu cuenta y beneficios de Estudiante.</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-cielo shrink-0" />
                      <span>Pagos seguros liberados al cerrar cada sesión.</span>
                    </li>
                  </ul>

                  <div className="pt-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      fullWidth
                      onClick={() => setIsTutorModalOpen(true)}
                    >
                      Activar Modo Tutor
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              /* Active Dual-Role State: STUDENT + TUTOR */
              <div className="mentor-card p-6 space-y-4 border-turquesa/40">
                <div className="flex items-center justify-between">
                  <span className="mentor-label">MODO TUTOR</span>
                  <StatusBadge variant="confirmed" showDot>
                    Activo
                  </StatusBadge>
                </div>

                <h2 className="font-heading text-lg font-bold text-noche">
                  Rol de Tutor habilitado
                </h2>

                <p className="font-sans text-sm leading-relaxed text-slate-600">
                  Tu cuenta opera en modo dual (STUDENT + TUTOR). Ya puedes administrar tus servicios, horarios y solicitudes entrantes.
                </p>

                <Button
                  type="button"
                  variant="primary"
                  fullWidth
                  onClick={() => navigateTo('/profile#tutor')}
                >
                  Abrir Panel de Tutor
                </Button>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Dual-Role Confirmation Modal */}
      {isTutorModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-noche/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutor-modal-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 tablet:p-8 shadow-xl border border-mentor-border space-y-5">
            <div className="space-y-2">
              <StatusBadge variant="info">Activación de rol dual</StatusBadge>
              <h3
                id="tutor-modal-title"
                className="font-heading text-xl font-bold text-noche"
              >
                ¿Activar Modo Tutor en tu cuenta?
              </h3>
              <p className="font-sans text-sm leading-relaxed text-slate-600">
                Al confirmar, <strong>conservarás tu rol actual de Estudiante (STUDENT)</strong> y se sumará el <strong>rol de Tutor (TUTOR)</strong> a tu misma cuenta institucional.
              </p>
            </div>

            <div className="rounded-2xl bg-hielo p-4 border border-mentor-border space-y-1.5">
              <span className="mentor-label block">ROLES RESULTANTES</span>
              <div className="flex items-center gap-2 pt-1">
                <StatusBadge variant="info">STUDENT</StatusBadge>
                <span className="font-sans text-xs text-slate-400">+</span>
                <StatusBadge variant="confirmed" showDot>
                  TUTOR
                </StatusBadge>
              </div>
            </div>

            <div className="flex flex-col-reverse mobile-lg:flex-row gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                fullWidth
                disabled={isActivatingTutor}
                onClick={() => setIsTutorModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="primary"
                fullWidth
                isLoading={isActivatingTutor}
                onClick={handleConfirmTutorActivation}
              >
                {isActivatingTutor ? 'Activando...' : 'Confirmar y activar'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
