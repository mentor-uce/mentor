import React from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthenticatedShellLayout, PublicAuthLayout } from '@/layouts';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { UnauthorizedPage } from '@/pages/auth/UnauthorizedPage';
import { VerifyEmailPendingPage } from '@/pages/auth/VerifyEmailPendingPage';
import { VerifyEmailResultPage } from '@/pages/auth/VerifyEmailResultPage';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { Badge, Button, CardContainer } from '@/shared/ui';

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
 * Initial authenticated dashboard placeholder ready to host internal modules
 * and remote microfrontends (`mfe-tutoring`, `mfe-admin`).
 */
const DashboardHomeView: React.FC = () => {
  const navigate = useNavigate();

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

      <div className="grid grid-cols-1 tablet:grid-cols-2 gap-6">
        <CardContainer variant="elevated" className="p-6 space-y-3">
          <Badge variant="info">Módulo de Identidad</Badge>
          <h2 className="font-heading text-lg font-bold text-noche">
            Mi perfil y Modo Tutor
          </h2>
          <p className="font-sans text-sm text-slate-600">
            Administra tus datos académicos de la UCE y activa tu rol dual para impartir tutorías.
          </p>
          <Button variant="primary" onClick={() => navigate('/profile')}>
            Ir a Mi perfil
          </Button>
        </CardContainer>

        <CardContainer variant="dark" className="p-6 space-y-3">
          <Badge variant="confirmed" showDot>
            Microfrontends listos
          </Badge>
          <h2 className="font-heading text-lg font-bold text-white">
            Tutorías y Administración
          </h2>
          <p className="font-sans text-sm text-slate-300">
            Espacio preparado en el shell para montar los módulos remotos de tutorías y administración.
          </p>
        </CardContainer>
      </div>
    </div>
  );
};

/**
 * AppRouter
 *
 * Declarative React Router v6+ route tree for the Mentor Web SPA (MEN-27):
 * - Public entry routes (`/login`, `/register`, `/verify-email`, `/verify-email/callback`, `/unauthorized`)
 * - Authenticated shell routes (`/dashboard`, `/profile`)
 * - Default redirect (`/` -> `/login`) and wildcard 404 fallback (`*`)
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

      {/* Authenticated Shell Routes */}
      <Route element={<AuthenticatedShellLayout />}>
        <Route path="/dashboard" element={<DashboardHomeView />} />
        <Route path="/profile" element={<ProfilePage onNavigate={navigate} />} />
      </Route>

      {/* Default Controlled Redirect */}
      <Route path="/" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};
