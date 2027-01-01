import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertBanner, AuthSplitLayout, Button, FormInput } from '../../components';
import { useRegisterMutation } from '@/features/identity';
import { ApiGatewayError } from '@/services/api';
import { useAppStore } from '@/store';
import { isValidPassword, isValidUceEmail } from '../../utils/validation';

export interface RegisterPageProps {
  /** Optional navigation callback for standalone usage outside React Router */
  onNavigate?: (path: string) => void;
}

interface RegisterErrors {
  fullName?: string;
  email?: string;
  career?: string;
  password?: string;
  confirmPassword?: string;
}

/**
 * Extracts a single readable string from a backend validation detail entry.
 */
function extractFieldMessage(value: string | string[] | undefined): string | undefined {
  if (!value) return undefined;
  return Array.isArray(value) ? value[0] : value;
}

/**
 * RegisterPage (`/register`)
 *
 * Implements Student Registration inside `PublicAuthLayout` / `AuthSplitLayout`,
 * connected to `POST /auth/register` via `useRegisterMutation` (MEN-28):
 * - Enforces frontend validation (fullName >= 3, strict `@uce.edu.ec` email,
 *   required career, password >= 8, and exact confirmation match)
 * - Never renders any role selector (informs that all new accounts start as `STUDENT`)
 * - Handles loading and confirms email dispatch only when the backend reports it,
 *   and HTTP backend errors (409 Conflict, 400 Bad Request field errors, network errors)
 */
export const RegisterPage: React.FC<RegisterPageProps> = ({ onNavigate }) => {
  const routerNavigate = useNavigate();
  const addNotification = useAppStore((state) => state.addNotification);
  const registerMutation = useRegisterMutation();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [career, setCareer] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [serverError, setServerError] = useState<string | undefined>();

  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      routerNavigate(path);
    }
  };

  /** Real-time validation for the mandatory @uce.edu.ec domain (case-insensitive, trimmed) */
  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEmail(value);
    setServerError(undefined);

    const trimmed = value.trim();
    setErrors((prev) => ({
      ...prev,
      email:
        trimmed.length > 0 && !isValidUceEmail(trimmed)
          ? 'Solo se permiten correos institucionales @uce.edu.ec (no se admiten @gmail.com, @hotmail.com, etc.).'
          : undefined,
    }));
  };

  /** Real-time validation for password confirmation matching */
  const handleConfirmPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setConfirmPassword(value);
    setServerError(undefined);

    setErrors((prev) => ({
      ...prev,
      confirmPassword:
        value.length > 0 && value !== password
          ? 'Las contraseñas no coinciden.'
          : undefined,
    }));
  };

  const handleBackendError = (error: ApiGatewayError) => {
    if (error.statusCode === 409) {
      const conflictMsg =
        'Este correo institucional ya está registrado en Mentor. Inicia sesión o verifica tu bandeja.';
      setServerError(conflictMsg);
      setErrors((prev) => ({
        ...prev,
        email: 'Este correo @uce.edu.ec ya se encuentra registrado.',
      }));
      return;
    }

    if (error.statusCode === 400 || error.statusCode === 422) {
      const details = error.validationDetails;
      if (details) {
        setErrors((prev) => ({
          ...prev,
          fullName: extractFieldMessage(details.fullName) ?? prev.fullName,
          email: extractFieldMessage(details.email) ?? prev.email,
          career: extractFieldMessage(details.career) ?? prev.career,
          password: extractFieldMessage(details.password) ?? prev.password,
        }));
      }
      setServerError(
        error.message || 'Revisa los datos ingresados e inténtalo nuevamente.',
      );
      return;
    }

    if (error.isNetworkError) {
      setServerError(
        'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo nuevamente.',
      );
      return;
    }

    setServerError(
      error.message || 'Ocurrió un error inesperado al crear tu cuenta.',
    );
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(undefined);

    const trimmedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedCareer = career.trim();

    const nextErrors: RegisterErrors = {};

    if (trimmedName.length < 3) {
      nextErrors.fullName = 'El nombre completo debe tener al menos 3 caracteres.';
    }
    if (!normalizedEmail || !isValidUceEmail(normalizedEmail)) {
      nextErrors.email =
        'El correo es obligatorio y debe terminar exclusivamente en @uce.edu.ec.';
    }
    if (trimmedCareer.length < 2) {
      nextErrors.career = 'La carrera es obligatoria.';
    }
    if (!isValidPassword(password)) {
      nextErrors.password = 'La contraseña debe tener al menos 8 caracteres.';
    }
    if (confirmPassword !== password || confirmPassword.length === 0) {
      nextErrors.confirmPassword = 'Las contraseñas deben coincidir exactamente.';
    }

    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    registerMutation.mutate(
      {
        fullName: trimmedName,
        email: normalizedEmail,
        career: trimmedCareer,
        password,
      },
      {
        onSuccess: (response) => {
          const targetEmail = response.email || normalizedEmail;
          addNotification({
            type: 'success',
            title: 'Registro exitoso',
            message: response.verificationEmailSent
              ? `Enviamos un enlace de verificación a ${targetEmail}.`
              : 'Tu cuenta fue creada. Ya puedes iniciar sesión con tu correo institucional.',
          });
          navigateTo(response.verificationEmailSent
            ? `/verify-email?email=${encodeURIComponent(targetEmail)}`
            : '/login?registered=1');
        },
        onError: handleBackendError,
      },
    );
  };

  const handleLoginNavigation = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    navigateTo('/login');
  };

  const isPending = registerMutation.isPending;

  return (
    <AuthSplitLayout
      headline="Únete a la comunidad académica UCE"
      subtitle="Crea tu cuenta institucional para solicitar tutorías verificadas o compartir tu conocimiento cuando actives el Modo Tutor."
    >
      <div className="space-y-5">
        {/* Card Header */}
        <div className="space-y-1.5">
          <h1 className="font-heading text-2xl font-bold text-noche">
            Crear cuenta
          </h1>
          <p className="font-sans text-sm text-slate-600">
            Regístrate con tu correo institucional de la Universidad Central del Ecuador.
          </p>
        </div>

        {/* Role Invariant Notice: New accounts always start as STUDENT */}
        <AlertBanner
          variant="info"
          title="Cuenta inicial de estudiante (STUDENT)"
          message="Toda cuenta nueva inicia automáticamente con el rol STUDENT. Una vez verificado tu correo, podrás activar el Modo Tutor desde tu perfil."
        />

        {/* Backend Error Feedback Banner */}
        {serverError && (
          <AlertBanner
            variant="error"
            title="No se pudo completar el registro"
            message={serverError}
          />
        )}

        {/* Student Registration Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormInput
            label="NOMBRE COMPLETO"
            type="text"
            name="fullName"
            autoComplete="name"
            placeholder="Ana Lucía Torres"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setServerError(undefined);
              if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
            }}
            error={errors.fullName}
            disabled={isPending}
            required
          />

          <FormInput
            label="CORREO INSTITUCIONAL (@uce.edu.ec)"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="usuario@uce.edu.ec"
            value={email}
            onChange={handleEmailChange}
            error={errors.email}
            helperText="Exclusivo para estudiantes activos con dominio @uce.edu.ec"
            disabled={isPending}
            required
          />

          <FormInput
            label="CARRERA"
            type="text"
            name="career"
            placeholder="Ingeniería en Ciencias de la Computación"
            value={career}
            onChange={(e) => {
              setCareer(e.target.value);
              setServerError(undefined);
              if (errors.career) setErrors((prev) => ({ ...prev, career: undefined }));
            }}
            error={errors.career}
            disabled={isPending}
            required
          />

          <FormInput
            label="CONTRASEÑA"
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setServerError(undefined);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={errors.password}
            disabled={isPending}
            required
          />

          <FormInput
            label="CONFIRMAR CONTRASEÑA"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Repite tu contraseña"
            value={confirmPassword}
            onChange={handleConfirmPasswordChange}
            error={errors.confirmPassword}
            disabled={isPending}
            required
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isPending}
            >
              {isPending ? 'Creando cuenta...' : 'Registrarme como Estudiante'}
            </Button>
          </div>
        </form>

        {/* Link back to Login */}
        <div className="border-t border-mentor-border pt-4 text-center">
          <p className="font-sans text-sm text-slate-600">
            ¿Ya tienes una cuenta?{' '}
            <a
              href="/login"
              onClick={handleLoginNavigation}
              className="inline-block py-3 -my-3 font-semibold text-indigo hover:text-indigo-hover hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo rounded"
            >
              Iniciar sesión
            </a>
          </p>
        </div>
      </div>
    </AuthSplitLayout>
  );
};
