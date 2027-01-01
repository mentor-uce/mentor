import { describe, expect, it } from 'vitest';
import { ApiGatewayError } from '@/services/api';
import { resolveTutorActivationError } from './ProfilePage';

const err = (statusCode: number, code?: string) =>
  new ApiGatewayError({ statusCode, code, message: 'error' });

describe('resolveTutorActivationError', () => {
  it('shows the role assignment message for a 5xx TUTOR_ROLE_ACTIVATION_FAILED', () => {
    expect(resolveTutorActivationError(err(500, 'TUTOR_ROLE_ACTIVATION_FAILED'))).toMatch(
      /asignar el rol de Tutor/,
    );
  });

  it('shows the role assignment message for a 4xx TUTOR_ROLE_ACTIVATION_FAILED', () => {
    expect(resolveTutorActivationError(err(409, 'TUTOR_ROLE_ACTIVATION_FAILED'))).toMatch(
      /asignar el rol de Tutor/,
    );
  });

  it('keeps the identity unavailable message for KEYCLOAK_UNAVAILABLE', () => {
    expect(resolveTutorActivationError(err(503, 'KEYCLOAK_UNAVAILABLE'))).toMatch(/identidad/);
  });

  it('keeps the identity unavailable message for a generic 5xx', () => {
    expect(resolveTutorActivationError(err(500))).toMatch(/identidad/);
  });

  it('asks to verify the email for ACCOUNT_NOT_VERIFIED', () => {
    expect(resolveTutorActivationError(err(403, 'ACCOUNT_NOT_VERIFIED'))).toMatch(/Verifica/);
  });
});
