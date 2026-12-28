/** Is this address written out in the list? Unlike emailListed, "*" does not count. */
export function emailNamed(list: string | undefined, email: string): boolean {
  return email.trim() !== "" && (list ?? "").split(",").some((e) => e.trim().toLowerCase() === email.trim().toLowerCase());
}

/** Is this sign-in email in a comma-separated list such as REAL_PROVIDER_EMAILS? "*" lists everyone. */
export function emailListed(list: string | undefined, email: string): boolean {
  const entries = (list ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return entries.includes("*") || entries.includes(email.trim().toLowerCase());
}
