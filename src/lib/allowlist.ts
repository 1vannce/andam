// One way to compare emails everywhere: ignore case and outer spaces.
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// `list` is the comma-separated ALLOWED_EMAILS value. An empty or missing list has nobody on it.
export function isAllowedEmail(
  email: string,
  list: string | undefined,
): boolean {
  const wanted = normalizeEmail(email);
  if (!wanted) return false;
  return (list ?? "").split(",").map(normalizeEmail).includes(wanted);
}
