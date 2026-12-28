import { WEB_ORIGIN, expect, test } from './helpers';

// MEN-266: the verify-email screen in a real browser. `/verify-email` is a public route, so no login is
// needed; the resend endpoint (POST /auth/resend-verification) is answered by the test so the 1-minute
// rate limit of the real API (and the e-mail it would send) does not affect the run.
const EMAIL = 'e2e.student@uce.edu.ec';
const RESEND = /\/auth\/resend-verification$/;

test.describe('Verify email screen', () => {
  test('resends the verification e-mail and locks the button while the cooldown runs', async ({ page }) => {
    let body: unknown = null;
    await page.route(RESEND, async (route) => {
      body = route.request().postDataJSON();
      await route.fulfill({ status: 204 });
    });

    await page.goto(`${WEB_ORIGIN}/verify-email?email=${encodeURIComponent(EMAIL)}`);
    await expect(page.getByRole('heading', { name: 'Revisa tu correo institucional' })).toBeVisible();
    await expect(page.getByText(EMAIL)).toBeVisible();

    await page.getByRole('button', { name: 'Reenviar correo de verificación' }).click();

    await expect(page.getByText(`Enviamos un nuevo enlace de verificación a ${EMAIL}`)).toBeVisible();
    await expect(page.getByRole('button', { name: /Reenviar disponible en/ })).toBeDisabled();
    expect(body).toEqual({ email: EMAIL });
  });

  test('shows the rate-limit message on 429', async ({ page }) => {
    await page.route(RESEND, (route) =>
      route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'TOO_MANY_REQUESTS', status: 429 }),
      }),
    );

    await page.goto(`${WEB_ORIGIN}/verify-email?email=${encodeURIComponent(EMAIL)}`);
    await page.getByRole('button', { name: 'Reenviar correo de verificación' }).click();

    await expect(page.getByText(/demasiados correos seguidos/)).toBeVisible();
    // The resend button stays visible so the user can try again later.
    await expect(page.getByRole('button', { name: /Reenviar/ })).toBeVisible();
  });
});
