/**
 * Shared institutional validation helpers for Mentor authentication flows.
 * Enforces the UCE domain invariant (`@uce.edu.ec`) across Login and Registration.
 */

const UCE_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@uce\.edu\.ec$/i;

/**
 * Checks whether an email address belongs strictly to the official
 * Universidad Central del Ecuador (`@uce.edu.ec`) domain.
 */
export function isValidUceEmail(email: string): boolean {
  return UCE_EMAIL_REGEX.test(email.trim());
}

/**
 * Validates minimum password length required for institutional accounts.
 */
export function isValidPassword(password: string): boolean {
  return password.length >= 8;
}
