import React, { useState } from 'react';
import { AlertBanner, AuthSplitLayout, Button, FormInput } from '../../components';
import { isValidPassword, isValidUceEmail } from '../../utils/validation';

export interface RegisterPageProps {
  /** Navigation callback for SPA route transitions (e.g., to /verify-email or /login) */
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
 * RegisterPage
 *
 * Implements Student Registration inside `AuthSplitLayout`:
 * - Collects Full Name, Institutional Email (`@uce.edu.ec`), Career/Major, Password, and Confirmation
 * - Enforces real-time validation ensuring the email ends strictly in `@uce.edu.ec`
 * - Displays an informational banner clarifying that every new account starts with the
 *   `STUDENT` role (preventing privileged role self-assignment)
 * - Redirects to `/verify-email` upon valid submission
 */
export const RegisterPage: React.FC<RegisterPageProps> = ({ onNavigate }) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [career, setCareer] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [isLoading, setIsLoading] = useState(false);

  /** Real-time validation for the mandatory @uce.edu.ec domain */
  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEmail(value);

    setErrors((prev) => ({
      ...prev,
      email:
        value.trim().length > 0 && !isValidUceEmail(value)
          ? 'El correo debe terminar exclusivamente en @uce.edu.ec.'
          : undefined,
    }));
  };

  /** Real-time validation for password confirmation matching */
  const handleConfirmPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setConfirmPassword(value);

    setErrors((prev) => ({
      ...prev,
      confirmPassword:
        value.length > 0 && value !== password
          ? 'Las contraseñas no coinciden.'
          : undefined,
    }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const nextErrors: RegisterErrors = {};

    if (fullName.trim().length < 3) {
      nextErrors.fullName = 'Ingresa tu nombre completo.';
    }
    if (!isValidUceEmail(email)) {
      nextErrors.email = 'Solo se permiten correos institucionales @uce.edu.ec.';
    }
    if (career.trim().length < 3) {
      nextErrors.career = 'Indica tu carrera en la UCE.';
    }
    if (!isValidPassword(password)) {
      nextErrors.password = 'La contraseña debe tener al menos 8 caracteres.';
    }
    if (confirmPassword !== password || confirmPassword.length === 0) {
      nextErrors.confirmPassword = 'Las contraseñas deben coincidir.';
    }

    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    // Submit registration and redirect to email verification flow
    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
      const targetPath = `/verify-email?email=${encodeURIComponent(email.trim())}`;
      if (onNavigate) {
        onNavigate(targetPath);
      } else {
        window.location.assign(targetPath);
      }
    }, 700);
  };

  const handleLoginNavigation = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate('/login');
    }
  };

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
              if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
            }}
            error={errors.fullName}
            disabled={isLoading}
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
            disabled={isLoading}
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
              if (errors.career) setErrors((prev) => ({ ...prev, career: undefined }));
            }}
            error={errors.career}
            disabled={isLoading}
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
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={errors.password}
            disabled={isLoading}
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
            disabled={isLoading}
            required
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isLoading}
            >
              {isLoading ? 'Creando cuenta...' : 'Registrarme como Estudiante'}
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
              className="font-semibold text-indigo hover:text-indigo-hover hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo rounded"
            >
              Iniciar sesión
            </a>
          </p>
        </div>
      </div>
    </AuthSplitLayout>
  );
};
