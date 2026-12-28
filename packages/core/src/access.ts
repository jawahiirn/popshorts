/** Is this sign-in email in a comma-separated list such as REAL_PROVIDER_EMAILS? "*" lists everyone. */
export function emailListed(list: string | undefined, email: string): boolean {
  const entries = (list ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return entries.includes("*") || entries.includes(email.trim().toLowerCase());
}
