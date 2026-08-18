/**
 * A consumer mailbox is not a tenant identity: provisioning from one would name
 * the tenant after the mail provider and collide with every other such signup.
 */
const CONSUMER_EMAIL_DOMAINS = new Set([
  "aol.com",
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "icloud.com",
  "live.com",
  "me.com",
  "msn.com",
  "outlook.com",
  "proton.me",
  "protonmail.com",
  "yahoo.com",
  "ymail.com",
]);

const DOMAIN =
  /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;

/**
 * The provisioner keys a tenant off a domain and the funnel never asks the
 * customer for one, so the corporate email's domain is the tenant identity.
 * Checked before signing as well as before provisioning, so a deal that cannot
 * become a tenant is refused rather than signed and invoiced.
 */
export function tenantDomainFromEmail(email: string): string | null {
  const domain = email.split("@")[1]?.trim().toLowerCase() ?? "";
  if (!DOMAIN.test(domain) || CONSUMER_EMAIL_DOMAINS.has(domain)) return null;
  return domain;
}
