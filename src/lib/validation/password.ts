export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;
export const USERNAME_VALIDATION_REGEX =
  /^(?!(?:me|api|auth|home|null|admin|audit|roles|users|login|avatar|health|profile|discover|sessions|settings|password|messages|register|undefined|genealogies|permissions|system-audit|notifications|access-control|verify-email|reset-password|forgot-password)$)[a-zA-Z0-9]([._](?![._])|[a-zA-Z0-9]){1,18}[a-zA-Z0-9]$/i;

export interface PasswordRequirementLabels {
  lower: string;
  upper: string;
  length: string;
  number: string;
}

export function getPasswordRequirementChecks(
  password: string,
  labels: PasswordRequirementLabels,
): Array<{ met: boolean; label: string }> {
  return [
    {
      label: labels.length,
      met: password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH,
    },
    { label: labels.upper, met: /[A-Z]/.test(password) },
    { label: labels.lower, met: /[a-z]/.test(password) },
    { label: labels.number, met: /\d/.test(password) },
  ];
}
