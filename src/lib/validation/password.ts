export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;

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
    { label: labels.length, met: password.length >= PASSWORD_MIN_LENGTH },
    { label: labels.upper, met: /[A-Z]/.test(password) },
    { label: labels.lower, met: /[a-z]/.test(password) },
    { label: labels.number, met: /\d/.test(password) },
  ];
}
