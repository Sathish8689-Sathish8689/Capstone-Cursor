/** Minimum password length (FR-01 / architecture). */
export const PASSWORD_MIN_LENGTH = 15;

export function isPasswordLengthValid(password: string): boolean {
  return typeof password === 'string' && password.length >= PASSWORD_MIN_LENGTH;
}
