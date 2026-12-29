import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  AlertBanner,
  Button,
  DashboardLayout,
  DashboardNavItem,
  FormInput,
  StatusBadge,
} from '../../components';
import {
  useActivateTutorRoleMutation,
  useAuth,
  useCurrentUserQuery,
  UserRole,
  useUpdateProfileMutation,
} from '@/features/identity';
import { ApiGatewayError } from '@/services/api';
import { Spinner } from '@/shared/ui';
import { useAppStore } from '@/store';

export interface ProfilePageProps {
  /** Optional navigation callback for standalone usage outside React Router */
  onNavigate?: (path: string) => void;
  /** Optional initial verification state override for standalone previews */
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
 * Maps `POST /users/me/tutor-role` failures to a clear message for the user.
 * Backend codes: ACCOUNT_NOT_VERIFIED (403), KEYCLOAK_UNAVAILABLE (503),
 * TUTOR_ROLE_ACTIVATION_FAILED (4xx).
 */
export function resolveTutorActivationError(error: ApiGatewayError): string {
  if (error.code === 'ACCOUNT_NOT_VERIFIED') {
    return 'Verifica tu correo institucional @uce.edu.ec para activar el Modo Tutor.';
  }
  if (error.isNetworkError) {
    return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
  }
  // Check the specific error code before the generic 5xx fallback, otherwise a
  // 5xx TUTOR_ROLE_ACTIVATION_FAILED is misreported as identity service downtime.
  if (error.code === 'TUTOR_ROLE_ACTIVATION_FAILED') {
    return 'No pudimos asignar el rol de Tutor a tu cuenta. Inténtalo de nuevo o contacta a soporte.';
  }
  if (error.code === 'KEYCLOAK_UNAVAILABLE' || error.statusCode >= 500) {
    return 'El servicio de identidad no está disponible por ahora. Inténtalo de nuevo en unos minutos.';
  }
  return 'No se pudo activar el Modo Tutor en este momento.';
}

/**
 * ProfilePage (`/profile`)
 *
 * Connected to real Identity API endpoints via TanStack Query and `useAuth()` (MEN-28):
 * - Initial load (`GET /users/me` via `useCurrentUserQuery`): displays `Spinner` while
 *   fetching, initials avatar, editable name/career, read-only `@uce.edu.ec` email,
 *   verification status badge, and active role pills (`STUDENT`, `TUTOR`).
 * - Profile editing (`PUT /users/me` via `useUpdateProfileMutation`): syncs `useAuthStore`,
 *   displays a success toast notification on save or an `AlertBanner` on API failure.
 * - Dual-role Tutor Mode Activation (`POST /users/me/tutor-role` via `useActivateTutorRoleMutation`):
 *   - Locked when `emailVerified === false`.
 *   - Confirmation modal explicitly stating `STUDENT` role preservation + `TUTOR` addition.
 *   - Refreshes Keycloak OIDC token (`updateToken(-1)`), updates in-memory roles,
 *     and enables direct access to `/tutor`.
 */
export const ProfilePage: React.FC<ProfilePageProps> = ({
  onNavigate,
  initialEmailVerified,
}) => {
  const routerNavigate = useNavigate();
  const { user: authUser, isAuthenticated, logout } = useAuth();
  const addNotification = useAppStore((state) => state.addNotification);

  const profileQuery = useCurrentUserQuery(isAuthenticated);
  const updateProfileMutation = useUpdateProfileMutation();
  const activateTutorMutation = useActivateTutorRoleMutation();

  const resolvedProfile = profileQuery.data;
  const isEmailVerified =
    initialEmailVerified ??
    resolvedProfile?.emailVerified ??
    authUser?.emailVerified ??
    false;

  const institutionalEmail =
    resolvedProfile?.email ?? authUser?.email ?? 'usuario@uce.edu.ec';

  const activeRoles: UserRole[] =
    resolvedProfile?.roles ?? authUser?.roles ?? ['STUDENT'];

  const [fullName, setFullName] = useState(
    resolvedProfile?.fullName ?? authUser?.fullName ?? 'Estudiante UCE',
  );
  const [career, setCareer] = useState(
    resolvedProfile?.career ?? authUser?.career ?? 'Universidad Central del Ecuador',
  );
  const [profileError, setProfileError] = useState<string | undefined>();
  const [tutorError, setTutorError] = useState<string | undefined>();
  const [isTutorModalOpen, setIsTutorModalOpen] = useState(false);
  const [tutorActivatedBanner, setTutorActivatedBanner] = useState(false);

  // Sync local form fields whenever fresh profile data arrives from GET /users/me
  useEffect(() => {
    if (resolvedProfile) {
      setFullName(resolvedProfile.fullName);
      setCareer(resolvedProfile.career);
    } else if (authUser) {
      setFullName(authUser.fullName);
      setCareer(authUser.career);
    }
  }, [resolvedProfile, authUser]);

  const isTutorActive = activeRoles.includes('TUTOR');

  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      routerNavigate(path);
    }
  };

  const navItems: DashboardNavItem[] = [
    {
      id: 'home',
      label: 'Inicio',
      href: '/dashboard',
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
            href: '/tutor',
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
    setProfileError(undefined);

    const trimmedName = fullName.trim();
    const trimmedCareer = career.trim();

    if (trimmedName.length < 3 || trimmedCareer.length < 2) {
      setProfileError('El nombre completo (mín. 3 caracteres) y la carrera son obligatorios.');
      return;
    }

    updateProfileMutation.mutate(
      { fullName: trimmedName, career: trimmedCareer },
      {
        onSuccess: () => {
          addNotification({
            type: 'success',
            title: 'Perfil actualizado',
            message: 'Tus datos personales y académicos se guardaron correctamente.',
          });
        },
        onError: (error) => {
          setProfileError(
            error.message || 'No se pudieron guardar los cambios del perfil.',
          );
        },
      },
    );
  };

  const handleConfirmTutorActivation = () => {
    setTutorError(undefined);
    activateTutorMutation.mutate(undefined, {
      onSuccess: () => {
        setIsTutorModalOpen(false);
        setTutorActivatedBanner(true);
        addNotification({
          type: 'success',
          title: 'Modo Tutor activado',
          message: 'Conservas tu rol STUDENT y ahora también tienes el rol TUTOR.',
        });
      },
      onError: (error) => {
        setIsTutorModalOpen(false);
        setTutorError(resolveTutorActivationError(error));
      },
    });
  };

  // The header and the summary card show the saved name, never the text being typed in the form.
  const savedName = resolvedProfile?.fullName ?? authUser?.fullName ?? 'Estudiante UCE';

  if (profileQuery.isError && profileQuery.error.statusCode === 403) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (profileQuery.isLoading) {
    return (
      <DashboardLayout
        navItems={navItems}
        activeItemId="profile"
        user={{
          name: savedName,
          role: activeRoles.join(' · '),
          career,
        }}
        onLogout={() => void logout()}
        onNavigate={(item) => navigateTo(item.href)}
      >
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
          <Spinner size="lg" label="Cargando perfil institucional..." />
          <p className="font-sans text-sm text-slate-600">
            Cargando tu perfil institucional...
          </p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      navItems={navItems}
      activeItemId="profile"
      user={{
        name: savedName,
        role: activeRoles.join(' · '),
        career,
      }}
      onLogout={() => void logout()}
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

        {/* Backend Load Warning if GET /users/me failed */}
        {profileQuery.isError && (
          <AlertBanner
            variant="warning"
            title="Sincronización parcial"
            message={
              profileQuery.error.message ||
              'Mostrando información de tu sesión local mientras se restablece la conexión con el servidor.'
            }
          />
        )}

        {/* Tutor Activation Success Banner */}
        {tutorActivatedBanner && (
          <AlertBanner
            variant="success"
            title="¡Modo Tutor activado!"
            message="Conservas tu rol STUDENT y ahora cuentas con el rol TUTOR. Ya puedes acceder al Panel de Tutor."
            action={
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => navigateTo('/tutor')}
              >
                Ir al Panel de Tutor
              </Button>
            }
          />
        )}

        {tutorError && (
          <AlertBanner
            variant="error"
            title="Error al activar Modo Tutor"
            message={tutorError}
          />
        )}

        <div className="grid grid-cols-1 desktop:grid-cols-12 gap-6">
          {/* Left Column (7/12): Personal Information Card */}
          <section className="desktop:col-span-7 mentor-card p-6 tablet:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-mentor-border">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-indigo-soft font-heading text-lg font-bold text-indigo">
                  {getInitials(savedName)}
                </div>
                <div>
                  <h2 className="font-heading text-lg font-bold text-noche">
                    {savedName}
                  </h2>
                  <p className="font-sans text-xs text-slate-500">
                    Universidad Central del Ecuador
                  </p>
                </div>
              </div>

              {/* Active Role Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {activeRoles.map((role) => (
                  <StatusBadge
                    key={role}
                    variant={role === 'TUTOR' ? 'confirmed' : 'info'}
                    showDot={role === 'TUTOR'}
                  >
                    {role}
                  </StatusBadge>
                ))}
              </div>
            </div>

            {profileError && (
              <AlertBanner variant="error" message={profileError} />
            )}

            {/* Editable Profile Form (PUT /users/me) */}
            <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
              <FormInput
                label="NOMBRE COMPLETO"
                type="text"
                name="fullName"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setProfileError(undefined);
                }}
                disabled={updateProfileMutation.isPending}
                required
              />

              <FormInput
                label="CARRERA"
                type="text"
                name="career"
                value={career}
                onChange={(e) => {
                  setCareer(e.target.value);
                  setProfileError(undefined);
                }}
                disabled={updateProfileMutation.isPending}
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
                  isLoading={updateProfileMutation.isPending}
                >
                  {updateProfileMutation.isPending ? 'Guardando...' : 'Guardar cambios'}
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

                <Button type="button" variant="outline" fullWidth disabled>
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
                  onClick={() => navigateTo('/tutor')}
                >
                  Abrir Panel de Tutor (/tutor)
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
                disabled={activateTutorMutation.isPending}
                onClick={() => setIsTutorModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="primary"
                fullWidth
                isLoading={activateTutorMutation.isPending}
                onClick={handleConfirmTutorActivation}
              >
                {activateTutorMutation.isPending
                  ? 'Activando...'
                  : 'Confirmar y activar'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
