/**
 * Connect Frame storefronts (brand-center frames.ts CONNECT_FRAME). One funnel serves
 * every brand; a storefront supplies the brand, the operating entity, the vertical and
 * where its catalogue and portal live. The host picks the storefront; EXFCT is the
 * default. Scaffold storefronts are registered but never selected, so they take no orders.
 */
export type VerticalKey = "RTFCT_SAAS" | "REGISTRY_SAAS" | "DESIGN_BUILD" | "ADVISORY";

export type OperatingEntity = {
  /** operating_entities.id in rtfct-connect-db. */
  id: string;
  legalName: string;
  address: string;
  /** stripe-entities.ts key the entity is paid through. */
  stripeEntity: string;
};

export type Storefront = {
  /** Brand Center feed slug. */
  key: string;
  brandName: string;
  hosts: readonly string[];
  entity: OperatingEntity;
  vertical: VerticalKey;
  /** engagements.product written for orders from this storefront. */
  product: string;
  status: "live" | "scaffold";
  portalUrl: string;
  /** The brand's sales site; the Connect frame's EXIT and retired page paths return here. */
  salesUrl: string;
};

export const CIVITAS_GROUP: OperatingEntity = {
  id: "civitas-group-llc",
  legalName: "CIVITAS GROUP LLC",
  address: "1501 Tulane Street, Houston, TX 77008",
  stripeEntity: "rtfct",
};

export const EXFCT_STOREFRONT: Storefront = {
  key: "rtfct",
  brandName: "EXFCT",
  hosts: ["connect.exfct.com", "connect.rtfct.net"],
  entity: CIVITAS_GROUP,
  vertical: "RTFCT_SAAS",
  product: "RTFCT",
  status: "live",
  portalUrl: "https://portal.exfct.com",
  salesUrl: "https://exfct.com",
};

export const STOREFRONTS: readonly Storefront[] = [
  EXFCT_STOREFRONT,
  {
    key: "regulation-registry",
    brandName: "REGULATION REGISTRY",
    hosts: ["connect.regulation-registry.com"],
    entity: { ...CIVITAS_GROUP, stripeEntity: "regulation-registry" },
    vertical: "REGISTRY_SAAS",
    product: "REGULATION_REGISTRY",
    status: "live",
    portalUrl: "https://portal.regulation-registry.com",
    salesUrl: "https://regulation-registry.com/pricing/",
  },
  {
    key: "leavitt-haas",
    brandName: "LEAVITT HAAS",
    hosts: [],
    entity: CIVITAS_GROUP,
    vertical: "DESIGN_BUILD",
    product: "DESIGN_BUILD",
    status: "scaffold",
    portalUrl: "",
    salesUrl: "",
  },
  {
    key: "rok-consulting",
    brandName: "ROK",
    hosts: [],
    entity: CIVITAS_GROUP,
    vertical: "ADVISORY",
    product: "ADVISORY",
    status: "scaffold",
    portalUrl: "",
    salesUrl: "",
  },
];

export function liveStorefrontForHost(host: string | null | undefined, registry: readonly Storefront[] = STOREFRONTS): Storefront | null {
  const h = (host ?? "").toLowerCase().split(":")[0] ?? "";
  return registry.find((s) => s.status === "live" && s.hosts.includes(h)) ?? null;
}

export function storefrontForHost(host: string | null | undefined, registry: readonly Storefront[] = STOREFRONTS): Storefront {
  return liveStorefrontForHost(host, registry) ?? EXFCT_STOREFRONT;
}
