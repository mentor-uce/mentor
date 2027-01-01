import React from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { GatewayCatalogStatusPanel } from '@/features/catalog';
import { RealtimeStatusCard } from '@/features/realtime';
import {
  RequireAuth,
  RequireRole,
  RequireVerified,
  useAuth,
} from '@/features/identity';
import { AuthenticatedShellLayout, PublicAuthLayout } from '@/layouts';
import { MicrofrontendHost } from '@/microfrontends';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { UnauthorizedPage } from '@/pages/auth/UnauthorizedPage';
import { VerifyEmailPendingPage } from '@/pages/auth/VerifyEmailPendingPage';
import { VerifyEmailResultPage } from '@/pages/auth/VerifyEmailResultPage';
import { ServiceDetailPage } from '@/pages/catalog/ServiceDetailPage';
import { ServiceSearchPage } from '@/pages/catalog/ServiceSearchPage';
import { MyServicesPage } from '@/pages/tutor/MyServicesPage';
import { ServiceFormPage } from '@/pages/tutor/ServiceFormPage';
import { TutorSchedulePage } from '@/pages/tutor/TutorSchedulePage';
import { SessionPage } from '@/pages/bookings/SessionPage';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { PublicTutorProfilePage } from '@/pages/profile/PublicTutorProfilePage';
import { Badge, Button, CardContainer } from '@/shared/ui';
import { MyBookingsPage } from '@/pages/bookings/MyBookingsPage';
import { TutorBookingsPage } from '@/pages/tutor/TutorBookingsPage';

/**
 * Clean 404 Not Found view rendered inside `PublicAuthLayout` for unmatched routes.
 */
const NotFoundView: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-5 text-center">
      <Badge variant="error">Error 404</Badge>
      <h1 className="font-heading text-2xl font-bold text-noche">
        Página no encontrada
      </h1>
      <p className="font-sans text-sm leading-relaxed text-slate-600">
        La ruta solicitada no existe o fue movida dentro de la plataforma Mentor.
      </p>
      <Button variant="primary" fullWidth onClick={() => navigate('/login')}>
        Volver al inicio de sesión
      </Button>
    </div>
  );
};

/**
 * Initial authenticated dashboard overview linking to identity and role-authorized microfrontends.
 */
const DashboardHomeView: React.FC = () => {
  const navigate = useNavigate();
  const { hasRole } = useAuth();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl tablet:text-3xl font-bold text-noche">
          Bienvenido a Mentor
        </h1>
        <p className="font-sans text-sm text-slate-600">
          Plataforma de tutorías académicas entre pares de la Universidad Central del Ecuador.
        </p>
      </div>

      <div className="grid grid-cols-1 tablet:grid-cols-3 gap-6">
        <CardContainer variant="elevated" className="p-6 space-y-3">
          <Badge variant="info">Identidad</Badge>
          <h2 className="font-heading text-lg font-bold text-noche">
            Mi perfil y Modo Tutor
          </h2>
          <p className="font-sans text-sm text-slate-600">
            Administra tus datos de la UCE y activa tu rol dual.
          </p>
          <Button variant="primary" size="sm" onClick={() => navigate('/profile')}>
            Ir a Mi perfil
          </Button>
        </CardContainer>

        {hasRole('TUTOR') && (
          <CardContainer variant="dark" className="p-6 space-y-3">
            <Badge variant="confirmed" showDot>
              mfe-tutoring
            </Badge>
            <h2 className="font-heading text-lg font-bold text-white">
              Módulo de Tutorías
            </h2>
            <p className="font-sans text-sm text-slate-300">
              Punto de montaje federado para servicios, horarios y sesiones.
            </p>
            <Button variant="outline" size="sm" onClick={() => navigate('/tutor')}>
              Abrir /tutor
            </Button>
          </CardContainer>
        )}

        {hasRole('ADMIN') && (
          <CardContainer variant="elevated" className="p-6 space-y-3">
            <Badge variant="neutral">mfe-admin</Badge>
            <h2 className="font-heading text-lg font-bold text-noche">
              Panel Administrativo
            </h2>
            <p className="font-sans text-sm text-slate-600">
              Punto de montaje federado para moderación, reportes y métricas.
            </p>
            <Button variant="outline" size="sm" onClick={() => navigate('/admin')}>
              Abrir /admin
            </Button>
          </CardContainer>
        )}
      </div>

      <GatewayCatalogStatusPanel />
      <RealtimeStatusCard />
    </div>
  );
};

/**
 * AppRouter
 *
 * Protected React Router v6+ hierarchy for the Mentor Web SPA (MEN-27 / MEN-28):
 * - Public entry routes: `/login`, `/register`, `/verify-email`, `/verify-email/callback`, `/unauthorized`
 * - Authenticated routes (`RequireAuth`): `/dashboard`, `/profile`
 * - Verified Student routes (`RequireAuth` + `RequireVerified` + `RequireRole(['STUDENT'])`): `/search`
 * - Verified Tutor routes (`RequireAuth` + `RequireVerified` + `RequireRole(['TUTOR'])`):
 *   `/tutor/services` (My services), `/tutor/services/new`, `/tutor/services/:serviceId/edit`,
 *   `/tutor/schedule` (My schedule)
 *   and `/tutor/*` (tutoring microfrontend)
 * - Verified Admin routes (`RequireAuth` + `RequireVerified` + `RequireRole(['ADMIN'])`): `/admin/*`
 * - Default `/` redirect to `/login` and wildcard `*` 404 fallback
 */
export const AppRouter: React.FC = () => {
  const navigate = useNavigate();

  return (
    <Routes>
      {/* Public Identity Routes */}
      <Route element={<PublicAuthLayout />}>
        <Route path="/login" element={<LoginPage onNavigate={navigate} />} />
        <Route path="/register" element={<RegisterPage onNavigate={navigate} />} />
        <Route
          path="/verify-email"
          element={<VerifyEmailPendingPage onNavigate={navigate} />}
        />
        <Route
          path="/verify-email/callback"
          element={<VerifyEmailResultPage onNavigate={navigate} />}
        />
        <Route
          path="/unauthorized"
          element={<UnauthorizedPage onNavigate={navigate} />}
        />
        <Route path="*" element={<NotFoundView />} />
      </Route>

      {/* Authenticated Shell Routes (RequireAuth) */}
      <Route element={<RequireAuth />}>
        <Route element={<AuthenticatedShellLayout />}>
          <Route
            element={<RequireRole allowedRoles={['STUDENT', 'TUTOR', 'ADMIN']} />}
          >
            <Route path="/dashboard" element={<DashboardHomeView />} />
          </Route>
          <Route path="/profile" element={<ProfilePage onNavigate={navigate} />} />

          {/* Verified Student Routes */}
          <Route element={<RequireVerified />}>
            <Route element={<RequireRole allowedRoles={['STUDENT']} />}>
              <Route path="/search" element={<ServiceSearchPage />} />
              <Route path="/search/:serviceId" element={<ServiceDetailPage />} />
              <Route path="/bookings" element={<MyBookingsPage />} />
            </Route>
          </Route>

          {/* Public tutor profile: any verified role */}
          <Route element={<RequireVerified />}>
            <Route path="/tutors/:id" element={<PublicTutorProfilePage />} />
          </Route>

          {/* Video session: student or tutor of the booking (the API enforces participation) */}
          <Route element={<RequireVerified />}>
            <Route element={<RequireRole allowedRoles={['STUDENT', 'TUTOR']} />}>
              <Route path="/session/:bookingId" element={<SessionPage />} />
            </Route>
          </Route>

          {/* Verified Tutor Routes */}
          <Route element={<RequireVerified />}>
            <Route element={<RequireRole allowedRoles={['TUTOR']} />}>
              <Route path="/tutor/services" element={<MyServicesPage />} />
              <Route path="/tutor/services/new" element={<ServiceFormPage />} />
              <Route path="/tutor/services/:serviceId/edit" element={<ServiceFormPage />} />
              <Route path="/tutor/schedule" element={<TutorSchedulePage />} />
              <Route path="/tutor/bookings" element={<TutorBookingsPage />} />
              <Route
                path="/tutor/*"
                element={<MicrofrontendHost remoteId="mfe-tutoring" />}
              />
            </Route>

            {/* Verified Admin Routes */}
            <Route element={<RequireRole allowedRoles={['ADMIN']} />}>
              <Route
                path="/admin/*"
                element={<MicrofrontendHost remoteId="mfe-admin" />}
              />
            </Route>
          </Route>
        </Route>
      </Route>

      {/* Default Controlled Redirect */}
      <Route path="/" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};
