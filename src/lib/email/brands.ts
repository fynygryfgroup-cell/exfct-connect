/**
 * Lifecycle email brand kits. Mirrors brand-center src/data/collateral.ts
 * (COLLATERAL_PALETTES, COLLATERAL_ROUTES, CONTRACTING_ENTITY, IP_FOOTER) so an
 * email matches the DOCX and the site it belongs to. Never borrow another brand's
 * palette except through `standIn`, which the footer prints.
 */
export const EMAIL_BRANDS = ["civitas-group", "rtfct", "regulation-registry", "civitas-heart"] as const;
export type EmailBrand = (typeof EMAIL_BRANDS)[number];
export const isEmailBrand = (v: unknown): v is EmailBrand => typeof v === "string" && (EMAIL_BRANDS as readonly string[]).includes(v);

export const CONTRACTING_ENTITY = "CIVITAS GROUP LLC, a Delaware limited liability company (sole member: FYNYGRYF GROUP LLC)";
export const LEGAL_FOOTER = "© 2026 FYNYGRYF GROUP LLC. All Rights Reserved.";
export const FONT_STACK = "Montserrat, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
export const BRAND_ASSETS = "https://brand.fynygryfgroup.com/assets";

export interface EmailPalette {
  primary: string;
  structure: string;
  onStructure: string;
  accent: string;
  /** Text on accent-filled buttons. */
  onAccent: string;
  ground: string;
  ink: string;
  muted: string;
  /** Approved print baselines (brand-center CollateralPalette.layout): graphic = EXFCT, editorial = CIVITAS. */
  layout?: "graphic" | "editorial";
  /** Body ground under a layout family. */
  page?: string;
}

export interface EmailBrandKit {
  slug: EmailBrand;
  display: string;
  site: string;
  portalHost: string;
  connectHost: string;
  sigil: { src: string; width: number; height: number; alt: string };
  /** Wordmark image for the header band; brands without one show `display` as text. */
  wordmark?: { src: string; width: number; height: number; alt: string };
  palette: EmailPalette;
  standIn?: string;
}

const WHITE = "#FFFFFF";
const BUILT_HORIZON: EmailPalette = { primary: "#2E3D57", structure: "#2E3D57", onStructure: "#F2EFE6", accent: "#B87333", onAccent: "#FFFFFF", ground: WHITE, ink: "#1C2533", muted: "#6B6560", layout: "editorial", page: "#F2EFE6" };
const sigil = (key: string, alt: string, width = 48, height = 48) => ({ src: `${BRAND_ASSETS}/${key}`, width, height, alt });

export const EMAIL_BRAND_KITS: Record<EmailBrand, EmailBrandKit> = {
  "civitas-group": {
    slug: "civitas-group", display: "CIVITAS GROUP", site: "civitasllc.com", portalHost: "portal.exfct.com", connectHost: "connect.exfct.com",
    sigil: sigil("new-sigil/civitas-llc-sigil-sm.png", "CIVITAS GROUP"), palette: BUILT_HORIZON,
  },
  rtfct: {
    slug: "rtfct", display: "EXFCT", site: "exfct.com", portalHost: "portal.exfct.com", connectHost: "connect.exfct.com",
    sigil: sigil("new-sigil/rtfct-sigil-sm.png", "EXFCT"),
    palette: { primary: "#050505", structure: "#050505", onStructure: "#F0F0F0", accent: "#C9A227", onAccent: "#050505", ground: WHITE, ink: "#090909", muted: "#6B6560", layout: "graphic", page: "#F0F0F0" },
  },
  "regulation-registry": {
    slug: "regulation-registry", display: "REGULATION REGISTRY", site: "regulation-registry.com", portalHost: "portal.regulation-registry.com", connectHost: "connect.regulation-registry.com",
    // Stand-in sigil: the fyn-cite VERIFY badge until a Registry sigil is supplied.
    sigil: sigil("t00-00-14-brand-center/regulation-registry/fyn-cite-sigil.png", "fyn-cite VERIFY", 148, 20),
    wordmark: sigil("t00-00-14-brand-center/regulation-registry/registry-wordmark-v02.png", "REGULATION REGISTRY", 180, 47),
    palette: { primary: "#050505", structure: "#1A2730", onStructure: "#E6E6E6", accent: "#8A7020", onAccent: "#FFFFFF", ground: WHITE, ink: "#050505", muted: "#3E4E5A" },
  },
  "civitas-heart": {
    slug: "civitas-heart", display: "CIVITAS HEART", site: "civitasheart.com", portalHost: "portal.exfct.com", connectHost: "connect.exfct.com",
    sigil: sigil("new-sigil/civitas-heart-sigil-sm.png", "CIVITAS HEART"), palette: BUILT_HORIZON,
    standIn: "STAND-IN PALETTE: CIVITAS GROUP BUILT HORIZON until the CIVITAS HEART kit is supplied",
  },
};
