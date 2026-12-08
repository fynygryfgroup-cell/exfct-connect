import { field, greet, val, type EmailTemplate } from "@/lib/email/templates/types";

export const WELCOME_PACKET: EmailTemplate = {
  id: "welcome-packet",
  title: "Trust-First welcome packet",
  description: "Portal and Connect access, vault provisioning confirmation and the SIMBIOpms kickoff checklist.",
  trigger: "Connect sendAccessLink -> notifyAccessReady (access_ready payload, email.*)",
  fields: [
    field("contact-name", "Recipient first name", true),
    field("company", "Client legal name", true),
    field("access-url", "One-time access link (https); it issues the credentials", true),
    field("expires-at", "When the access link expires", true),
    field("tenant-id", "Connect tenant id"),
    field("vault-bucket", "Client R2 vault bucket (<client-slug>-vlt)"),
    field("vault-status", "provisioned | pending"),
    field("portal-host", "Portal host, e.g. portal.exfct.com"),
    field("portal-url", "Portal sign-up link for the recipient (https)"),
    field("connect-host", "Connect host, e.g. connect.exfct.com"),
  ],
  build: (f, k) => {
    const pending = val(f, "vault-status") === "pending";
    return {
      subject: `Welcome to ${k.display}: your access for ${val(f, "company")}`,
      preheader: "Your one-time access link, vault confirmation and kickoff checklist.",
      title: "Welcome",
      blocks: [
        { kind: "p", text: greet(f) },
        { kind: "p", text: `${val(f, "company")} is provisioned. Trust first: nothing below is a password or a key. The link issues your credentials once, in your browser, and is then spent.` },
        { kind: "h", text: "Access" },
        { kind: "rows", rows: [
          ["Portal", val(f, "portal-host", k.portalHost)],
          ["Connect", val(f, "connect-host", k.connectHost)],
          ...(val(f, "tenant-id") ? [["Tenant", val(f, "tenant-id")] as [string, string]] : []),
          ["Link expires", val(f, "expires-at")],
        ] },
        { kind: "button", label: "Open your access link", href: val(f, "access-url") },
        { kind: "note", text: "If the link has expired or was opened by someone else, reply to this email and we will reissue it. We never send API keys by email." },
        { kind: "h", text: "Portal" },
        { kind: "p", text: `Your signed agreement, invoices, action items and meters are in the ${k.display} client portal. Create your login with this email address; your organization is already set up there.` },
        { kind: "button", label: "Open your client portal", href: val(f, "portal-url", `https://${val(f, "portal-host", k.portalHost)}/account/signup`) },
        { kind: "h", text: "Vault" },
        { kind: "rows", rows: [
          ["R2 vault", val(f, "vault-bucket", "Reported in the portal")],
          ["Status", pending ? "Provisioning: the portal shows it when ready" : "Provisioned"],
          ["Records folder", "08-VLT"],
        ] },
        { kind: "h", text: "SIMBIOpms kickoff checklist" },
        { kind: "list", ordered: true, items: [
          "Open the access link and store the key it issues in your secret manager",
          "Verify your domain: add the DNS TXT record shown in the portal",
          "Generate a scoped API key in Connect for each system in scope",
          `Make a first call to ${val(f, "connect-host", k.connectHost)} from a staging system`,
          "Seal your first record and confirm it in the portal",
          "Book the kickoff call: owners, milestones and the first QBR date",
        ] },
      ],
    };
  },
};
