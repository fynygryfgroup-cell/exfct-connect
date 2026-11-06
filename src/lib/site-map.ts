export type PageKey =
  | "paradigmAvalanche"
  | "paradigmStructuralEthics"
  | "home"
  | "safeHarbor"
  | "interceptor"
  | "activeKernel"
  | "policyIngestionRuntime"
  | "sovereignRuntime"
  | "anchor"
  | "vltImmunity"
  | "evidentiaryExport"
  | "sovereignExit"
  | "sovereignVault"
  | "whiteLabeling"
  | "communitySubstrate"
  | "agileOnboarding"
  | "dualTierScaling"
  | "managedInfrastructure"
  | "regulatoryAvalanche"
  | "jurisdictions"
  | "jurisdictionalComplexity"
  | "statutoryEnforcement"
  | "agenticIntercept"
  | "compassProtocol"
  | "udbpCompass"
  | "vanguardCohort"
  | "modularContracting"
  | "patchwork"
  | "healthcare"
  | "finance"
  | "insurance"
  | "humanResources"
  | "legalIndustry"
  | "trustManifest"
  | "developerQuickstart"
  | "developer"
  | "rtfctConnect"
  | "totalPerimeter"
  | "securityRedundancy"
  | "zeroTelemetry"
  | "vglLedger"
  | "originStructuralEthics"
  | "corporateProvenance"
  | "forge"
  | "vlt"
  | "sovereignAi"
  | "redundancy"
  | "legalCa"
  | "legalCo"
  | "legalTx"
  | "legalCryptography"
  | "grcIntegration"
  | "corporateEcosystem"
  | "contact"
  | "philosophy";

export type PageDefinition = {
  body: string | string[];
  bucketCode: string;
  bucketTitle: string;
  cta?: string;
  ctaHref?: string;
  h1: string;
  h2: string;
  href: string;
  label: string;
  pageNumber: "01" | "02" | "03" | "04" | "05" | "06";
  pageType: "Strategic" | "Technical" | "Case Study";
  title: string;
};

const primaryPages = {
  paradigmAvalanche: page({
    body: ["The window for experimental, unregulated enterprise AI has closed. With the activation of strict state-level intent, provenance, and transparency mandates—specifically Colorado SB 24-205, Texas TRAIGA, and California’s AB 2013 and SB 942—the operational reality for artificial intelligence has shifted. In this new landscape, relying on \"reasonable effort\" is a highly vulnerable posture.", "Aspirational governance is insufficient. Employee handbooks, annual compliance training, and after-the-fact dashboard audits provide minimal utility during rigorous legal discovery. When transparency is legally mandated, a corporate policy is merely a suggestion that failed. You do not need better guidelines; you need structural architecture.", "RTFCT provides the rigorous infrastructure designed to support your compliance objectives. We are the cryptographic evidence substrate built to evaluate AI interactions at the architectural layer. By integrating your General Counsel's matrix directly into your technical perimeter, we supply the unalterable, 1,095-day evidentiary record designed for modern audit readiness. We provide the structural environment to support your team's compliance efforts.", "Lean into the psychological safety of a defined perimeter. When boundaries are structural, your teams are positioned to innovate with greater confidence."],
    bucketCode: "01",
    bucketTitle: "The Paradigm",
    cta: "INITIALIZE YOUR SUBSTRATE",
    ctaHref: "/checkout/select",
    h1: "THE ERA OF ASPIRATIONAL GOVERNANCE IS OVER.",
    h2: "THE SAFE HARBOR",
    href: "/safe-harbor",
    label: "THE SAFE HARBOR",
    pageNumber: "01",
    pageType: "Strategic",
    title: "THE SAFE HARBOR",
  }),
  paradigmStructuralEthics: page({
    body: ["Most AI governance frameworks are inherently reactive. They analyze failures only during quarterly audits or long after a proprietary data leak has occurred. By the time a policy violation is flagged on a standard compliance dashboard, the context of the intent is lost.", "RTFCT shifts the focus to rigorous cryptographic evaluation architecture. The Forge is an asynchronous evaluation and logging gateway. Applications route payloads through dedicated evaluation webhooks; outcomes are gauged against your specific, pre-configured legal matrix.", "Every interaction is evaluated against that matrix. When an outcome contradicts the parameters you have established—whether based on state mandates, HIPAA constraints, or your internal IP protocols—The Forge flags the disposition and secures a forensically sound, cryptographic transcript of the evaluated interaction.", "This is not passive monitoring; it is automated, immutable logging of your defined policies against each evaluated payload. The Forge delivers the cryptographic evidence trail your organization needs to demonstrate rigorous chain-of-custody over digital intent."],
    bucketCode: "01",
    bucketTitle: "The Paradigm",
    h1: "EVIDENTIARY ARCHITECTURE.",
    h2: "THE EVALUATION GATEWAY",
    href: "/evaluation-gateway",
    label: "THE EVALUATION GATEWAY",
    pageNumber: "02",
    pageType: "Technical",
    title: "THE EVALUATION GATEWAY",
  }),
  activeKernel: page({
    body: ["RTFCT does not rely on post-event dashboards. The Forge is an asynchronous compliance evaluation gateway. Client applications submit AI prompts and model responses via dedicated evaluation endpoints; The Forge evaluates each payload against your General Counsel’s ingested legal parameters and records deterministic outcomes.", "If an evaluated outcome violates state mandates, HIPAA constraints, or your internal IP protocols, The Forge flags that disposition for follow-on handling and emits a court-ready, cryptographic transcript. Compliant outcomes are routed forward; flagged outcomes remain permanently evidenced in your Sovereign Vault.", "This is not monitoring alone. This is cryptographic evaluation paired with authoritative logging."],
    bucketCode: "03",
    bucketTitle: "The FORGE",
    h1: "PRE-EMPTIVE GATEWAY.",
    h2: "THE ACTIVE KERNEL",
    href: "/forge/active-kernel",
    label: "The Active Kernel",
    pageNumber: "01",
    pageType: "Strategic",
    title: "The Active Kernel",
  }),
  sovereignRuntime: page({
    body: "Encrypted Evidentiary Telemetry. To provide rigorous compliance oversight, payloads are securely routed through our dedicated evaluation webhooks to assess policy adherence. Raw payloads are never stored in plaintext on our servers. All evidentiary records—including the initial prompt, the evaluation rationale, and the final decision—are encrypted utilizing a Dual-Master Key Protocol (AES-256-GCM) before being committed to your Sovereign Vault.",
    bucketCode: "03",
    bucketTitle: "The FORGE",
    h1: "ENCRYPTED EVIDENTIARY TELEMETRY.",
    h2: "SOVEREIGN RUNTIME",
    href: "/forge/sovereign-runtime",
    label: "Sovereign Runtime",
    pageNumber: "02",
    pageType: "Technical",
    title: "Sovereign Runtime",
  }),
  vltImmunity: page({
    body: ["Compliance is no longer measured in policies; it is measured in data retention. Under emerging state mandates, an enterprise must be able to produce cryptographic proof of intent, provenance, and evaluation for every AI interaction. A missing log is treated the same as a guilty action.", "The VLT (Vault) is your enterprise's unalterable evidentiary core. While The Forge evaluates and records payloads in transit, The VLT secures data at rest. We designed this substrate to meet and exceed the 1,095-day statutory retention requirements established by state regulators, providing a continuous, unbroken audit trail of your organization's digital actions.", "Standard databases can be altered, overwritten, or quietly purged. The VLT operates on a fundamentally different paradigm. Once a transcript is cryptographically signed by The Forge and committed to The VLT, it becomes immutable. It cannot be edited by your engineers, it cannot be deleted by a rogue AI agent, and it cannot be altered by us.", "This is the foundation of your evidentiary defense. By anchoring your AI operations in a substrate of cryptographic truth, you provide your General Counsel with the precise, untampered evidence required to navigate regulatory scrutiny and discovery with absolute confidence."],
    bucketCode: "02",
    bucketTitle: "The VLT",
    cta: "SECURE YOUR EVIDENCE",
    ctaHref: "/checkout/select",
    h1: "IMMUTABLE RETENTION.",
    h2: "THE 1,095-DAY ANCHOR",
    href: "/1095-day-anchor",
    label: "THE 1,095-DAY ANCHOR",
    pageNumber: "01",
    pageType: "Strategic",
    title: "THE 1,095-DAY ANCHOR",
  }),
  evidentiaryExport: page({
    body: ["A compliance log locked in a database is technically secure, but legally useless. When a subpoena arrives, a regulatory auditor demands access, or an enterprise is forced to mount an evidentiary defense, raw JSON data is insufficient. The courts require pristine, interpretable, and mathematically verifiable evidence.", "RTFCT is engineered not just for retention, but for the \"Day After.\" The VLT features a specialized Document Generation Engine designed explicitly to produce forensically sound artifacts.", "FORENSIC ARTIFACT GENERATION When an authorized compliance officer initiates an export request (requiring the Client RSA-OAEP private key to unlock the silo), the engine does not merely dump database rows. It utilizes a high-fidelity rendering stack to compile the evidenced evaluation logs into standardized, highly structured legal PDFs.", "The engine currently generates two primary evidentiary artifacts:", "1. The Rejection Notice: A detailed breakdown of a specific flagged AI interaction, showing the exact prompt, the specific policy parameter that was violated, and the millisecond timestamp of the Forge evaluation.", "2. The Chain of Custody Report: A comprehensive, unalterable log proving that the specific record has never been decrypted, modified, or viewed by unauthorized personnel, supporting strict evidentiary disclosure standards.", "CRYPTOGRAPHIC ATTESTATION A PDF is only as strong as its mathematical provenance. Before any document is released from The VLT, the substrate applies HMAC-SHA256 hash-chained attestation binding the export. This seal cryptographically proves to an auditor that the document was generated directly by the RTFCT kernel and has not been altered by the enterprise or external counsel since its creation.", "By automating the generation of cryptographically attested, highly structured PDFs, RTFCT transforms evidentiary records into an immediate, deployable legal defense architecture."],
    bucketCode: "03",
    bucketTitle: "Solutions: Enterprise",
    h1: "THE DAY AFTER PROTOCOL.",
    h2: "EVIDENTIARY EXPORT",
    href: "/evidentiary-export",
    label: "EVIDENTIARY EXPORT",
    pageNumber: "03",
    pageType: "Technical",
    title: "EVIDENTIARY EXPORT",
  }),
  sovereignExit: page({
    body: [
      "True data sovereignty means that you—and only you—control the cryptographic keys to your evidence. If your vendor can be compelled by a subpoena to decrypt your data without your participation, your corporate perimeter is inherently compromised.",
      "The VLT employs a rigorous Dual-Master Key Protocol utilizing AES-256-GCM encryption. Every evidentiary log is wrapped with a Host AES key and your specific Client RSA-OAEP public key. CIVITAS GROUP LLC maintains the infrastructure, but we do not possess the mathematical capability to decrypt your data without your explicit, cryptographic consent.",
      "This architecture ensures absolute jurisdictional control. Because you hold the client-side keys, your evidence is structurally shielded from unauthorized third-party decryption. Whether you are conducting a covert internal audit, responding to a hostile regulatory inquiry, or defending against litigation, your encrypted logs are designed to be accessed entirely on your terms.",
      "Furthermore, our Chain of Custody middleware records every Vault touchpoint in HMAC-SHA256 hash-chained continuity. Decrypt, access, or retrieval attempts append custody receipts keyed to predecessor hashes—preserving pristine evidentiary lineage from Forge evaluation through formal evidentiary disclosure.",
    ],
    bucketCode: "02",
    bucketTitle: "The VLT",
    h1: "JURISDICTIONAL CONTROL.",
    h2: "CRYPTOGRAPHIC SOVEREIGNTY",
    href: "/cryptographic-sovereignty",
    label: "CRYPTOGRAPHIC SOVEREIGNTY",
    pageNumber: "02",
    pageType: "Technical",
    title: "CRYPTOGRAPHIC SOVEREIGNTY",
  }),
  dualTierScaling: page({
    body: ["The burden of the new AI regulatory landscape does not discriminate by company size. The requirement for a 1,095-day evidentiary log is universal. RTFCT offers two distinct architectures:", "*   **Enterprise Tier ($250k ACV):** Dedicated, single-tenant D1 and R2 instances. Isolated infrastructure for the global elite. Architected to support custom domain provisioning for Law Firm white-labeling.", "*   **Community Substrate (SMB):** Multi-tenant D1/R2 architecture utilizing modular add-on pricing, providing agile deployment for firms requiring 1,095-day compliance without enterprise overhead."],
    bucketCode: "04",
    bucketTitle: "Architecture & Deployment",
    h1: "ENTERPRISE DEFENSE. ACCESSIBLE SCALE.",
    h2: "DUAL-TIER SCALING",
    href: "/architecture/dual-tier-scaling",
    label: "Dual-Tier Scaling",
    pageNumber: "01",
    pageType: "Strategic",
    title: "Dual-Tier Scaling",
  }),
  communitySubstrate: page({
    body: ["The burden of the new AI regulatory landscape does not discriminate by company size. State mandates apply their transparency and intent requirements with equal force to massive enterprises, agile mid-market firms, and small businesses leveraging AI for competitive advantage. The requirement for a 1,095-day evidentiary log is universal.", "The Community Substrate delivers the exact same cryptographic rigor as our Enterprise tier, tailored for the scale and agility of both mid-market and small business operators. Built on a highly secure, multi-tenant architecture, this tier allows organizations to deploy The Forge kernel and secure their data in The VLT without the capital expenditure of a dedicated Sovereign Vault.", "You receive the same asynchronous evaluation pipeline, the same AES-256-GCM encryption, and the same unalterable audit trail. We utilize modular, seat-based pricing to ensure that structural ethics and evidentiary readiness are not restricted to the Fortune 500.", "Aspirational governance is a risk no company can afford. The Community Substrate provides the managed infrastructure required to innovate aggressively while maintaining the precise cryptographic evidence necessary for a robust evidentiary defense."],
    bucketCode: "04",
    bucketTitle: "Solutions: Agile Deployment",
    cta: "DEPLOY THE SUBSTRATE",
    ctaHref: "/checkout/select?tier=foundation",
    h1: "ENTERPRISE DEFENSE. ACCESSIBLE SCALE.",
    h2: "THE COMMUNITY SUBSTRATE",
    href: "/community-substrate",
    label: "THE COMMUNITY SUBSTRATE",
    pageNumber: "01",
    pageType: "Strategic",
    title: "THE COMMUNITY SUBSTRATE",
  }),
  agileOnboarding: page({
    body: ["Compliance infrastructure must not bottleneck innovation. We designed RTFCT to deploy with unparalleled speed, eliminating the need for lengthy, on-site consulting engagements or complex manual integrations.", "Our Agile Onboarding protocol provides a frictionless, self-serve gateway. Through a streamlined portal, your administrators can establish API keys, configure developer SDKs, and initialize The Forge evaluation endpoint in minutes.", "Compliance infrastructure must match your operational reality. We offer three distinct tiers of policy ingestion:", "1. The State Law Variant: For the small business owner, allowing strict adherence to baseline state AI mandates out-of-the-box.", "2. The Hybrid Model: Instantly apply pre-loaded industry standards while layering on proprietary project boundaries.", "3. Sovereign GC Control: For organizations with established legal matrices, our system seamlessly ingests your fully customized rules via API.", "We provide the technical evaluation layer; you simply define the boundaries. RTFCT integrates into your existing workflow, turning aspirational policies into structural realities without disrupting your development cycles."],
    bucketCode: "04",
    bucketTitle: "Solutions: Agile Deployment",
    h1: "FRICTIONLESS INTEGRATION.",
    h2: "AGILE ONBOARDING",
    href: "/agile-onboarding",
    label: "AGILE ONBOARDING",
    pageNumber: "02",
    pageType: "Technical",
    title: "AGILE ONBOARDING",
  }),
  sovereignVault: page({
    body: ["Reserved for institutional architectures demanding unalterable evidentiary defense, shared infrastructure is an unnecessary vulnerability. Commingling your highly sensitive evidentiary logs with other organizations on a multi-tenant database introduces unacceptable risks of data bleed and broadens the attack surface during legal discovery.", "The Enterprise tier of RTFCT provides you with a dedicated Sovereign Vault. You are not renting space in a shared system; you are commissioning a bespoke cryptographic silo. Every Enterprise deployment provisions a single-tenant database and an isolated storage architecture, logically isolated from all other tenant environments.", "Crucially, this is a fully managed environment. We design, deploy, and maintain the underlying architectural integrity of the vault, allowing you to benefit from our 5-Tier Redundancy protocol and cryptographic optimizations without exposing your internal teams to infrastructure maintenance. You define the compliance parameters; we maintain the rigorous, unalterable environment where those parameters are evaluated and logged.", "When facing rigorous state mandates or federal inquiries, The Sovereign Vault provides the highest echelon of architectural defense, managed entirely by infrastructure specialists."],
    bucketCode: "03",
    bucketTitle: "Solutions: Enterprise",
    cta: "COMMISSION YOUR VAULT",
    ctaHref: "/checkout/select?tier=sovereign",
    h1: "ISOLATED. DEDICATED. MANAGED.",
    h2: "THE SOVEREIGN VAULT",
    href: "/sovereign-vault",
    label: "THE SOVEREIGN VAULT",
    pageNumber: "01",
    pageType: "Strategic",
    title: "THE SOVEREIGN VAULT",
  }),
  whiteLabeling: page({
    body: ["RTFCT is designed to disappear. For our Enterprise and Law Firm partners, the substrate is most effective when it operates silently beneath your own institutional branding.", "The Sovereign Vault tier includes comprehensive white-labeling capabilities. Our managed infrastructure is built to support custom domains, allowing the entire evidentiary interface to resolve directly to your firm’s secure URL.", "All generated documentation—including forensically sound PDFs, cryptographic transcripts, and Chain of Custody logs—can be configured to carry your firm's logo, typography, and specific legal disclaimers. Because we maintain the proprietary generation stack and HMAC-SHA256 hash-chained attestation on our secure servers, your intellectual property and evidentiary mechanisms remain fiercely protected.", "By presenting RTFCT as a managed audit service under your own banner, your firm is positioned to standardize a rigorous compliance architecture across your enterprise clients without introducing third-party vendor friction. We provide the invisible, managed substrate; you provide the institutional authority."],
    bucketCode: "03",
    bucketTitle: "Solutions: Enterprise",
    h1: "INSTITUTIONAL AUTHORITY.",
    h2: "WHITE-LABELING",
    href: "/white-labeling",
    label: "WHITE-LABELING",
    pageNumber: "02",
    pageType: "Technical",
    title: "WHITE-LABELING",
  }),
  managedInfrastructure: page({
    body: ["To protect proprietary schemas and maintain an unalterable Chain of Custody, RTFCT explicitly rejects the \"Bring Your Own Vault\" (BYOV) model. Allowing external access to the database schemas breaks the evidentiary chain.", "While clients retain the RSA encryption keys, CIVITAS GROUP LLC remains the landlord of the fully managed silos. We design, deploy, and maintain the underlying architectural integrity of the vault, allowing you to benefit from our redundancy protocols and cryptographic optimizations without exposing your internal teams to infrastructure maintenance."],
    bucketCode: "04",
    bucketTitle: "Architecture & Deployment",
    h1: "TECHNICAL LANDLORD.",
    h2: "MANAGED INFRASTRUCTURE DOCTRINE",
    href: "/architecture/managed-infrastructure",
    label: "Managed Infrastructure Doctrine",
    pageNumber: "02",
    pageType: "Technical",
    title: "Managed Infrastructure Doctrine",
  }),
  jurisdictionalComplexity: page({
    body: ["The era of voluntary AI governance ended on January 1, 2026. A synchronized wave of state-level legislation has fundamentally altered the liability landscape for enterprise artificial intelligence. Regulators are no longer asking for corporate pledges; they are demanding algorithmic transparency, intent verification, and rigorous impact assessments.", "The activation of Colorado SB 24-205, Texas TRAIGA, and California’s AB 2013 and SB 942 has established a new baseline for legal discovery. These statutes enforce strict transparency mandates, requiring organizations to disclose training data provenance, prevent algorithmic discrimination in consequential decisions, and provide unalterable proof of compliance.", "Relying on a corporate policy or an after-the-fact monitoring dashboard is a profound liability when facing an audit under these laws. If your enterprise cannot produce a cryptographic transcript proving that an AI payload was evaluated against state mandates at the point of execution, you lack an evidentiary defense.", "RTFCT is built specifically to address the 2026 avalanche. We provide the integrated architectural evaluation required by modern statutes, ensuring your compliance is structural, provable, and immutable."],
    bucketCode: "05",
    bucketTitle: "Mandates",
    cta: "REVIEW THE MANDATES",
    ctaHref: "/mandates/statutory-enforcement",
    h1: "THE REGULATORY WINDOW HAS CLOSED.",
    h2: "2026 AVALANCHE",
    href: "/2026-avalanche",
    label: "2026 AVALANCHE",
    pageNumber: "01",
    pageType: "Strategic",
    title: "2026 AVALANCHE",
  }),
  statutoryEnforcement: page({
    body: ["The RTFCT substrate is designed to provide the evidentiary mechanisms necessary to navigate the specific technical requirements of emerging state AI laws.", "Colorado SB 24-205 (High-Risk AI & Algorithmic Discrimination) Colorado mandates that deployers of high-risk AI systems use reasonable care to protect consumers from algorithmic discrimination in consequential decisions (e.g., employment, financial services). It requires detailed impact assessments and incident reporting. The Forge’s asynchronous evaluation pipeline records the cryptographic logging required to show that intent was evaluated and discriminatory correlates surfaced prior to reliance on a model output.", "Texas TRAIGA (Prohibited Uses & Viewpoint Discrimination) Texas law explicitly prohibits the deployment of AI systems intended to unlawfully discriminate, engage in political viewpoint discrimination, or manipulate human behavior. RTFCT’s Bring Your Own Policy (BYOP) ingestion allows legal teams to encode these prohibitions into the gateway, where payloads are evaluated and flagged when they conflict with coded parameters.", "California AB 2013 & SB 942 (Transparency & Provenance) California has established rigorous requirements for training data transparency (AB 2013) and the mandatory inclusion of manifest and latent provenance disclosures in AI-generated content (SB 942). The VLT secures a 1,095-day unalterable record of all system provenance data, ensuring that your enterprise maintains the meticulous Chain of Custody required by California regulators.", "By integrating these statutory requirements directly into your technical perimeter, RTFCT transforms complex jurisdictional mandates into evaluated, logged, and mathematically verifiable posture."],
    bucketCode: "05",
    bucketTitle: "Mandates",
    h1: "STATUTORY ALIGNMENT.",
    h2: "JURISDICTIONAL DEEP DIVES",
    href: "/jurisdictional-deep-dives",
    label: "JURISDICTIONAL DEEP DIVES",
    pageNumber: "02",
    pageType: "Technical",
    title: "JURISDICTIONAL DEEP DIVES",
  }),
  udbpCompass: page({
    body: ["The ultimate realization of the RTFCT ecosystem extends to the absolute edge of your network. To secure mobile endpoints without violating employee privacy, the V3 roadmap introduces the RTFCT UDBP (Universal Digital Boundary Protocol).", "The UDBP is designed as a foundational, privacy-first evaluation layer focusing on \"Stewardship, not Spyware.\" Rather than relying on invasive Mobile Device Management (MDM) profiles or custom keyboards that monitor all employee activity, the UDBP utilizes non-invasive Mobile Application Management (MAM) containers.", "This architecture allows the RTFCT substrate to evaluate clipboard isolation cues and policy interactions on edge devices without compromising the personal privacy of the user. If an employee attempts to copy proprietary data from a secured corporate application and paste it into an unsanctioned, consumer-grade AI model on their personal device, the UDBP records the clipboard event, evaluates it against your legal matrix, and emits a flagged disposition when a violation is detected.", "By integrating the UDBP into the core substrate roadmap, RTFCT outlines cryptographic certainty from upstream evaluation endpoints through the contemplated mobile perimeter."],
    bucketCode: "06",
    bucketTitle: "Substrate Ecosystem",
    h1: "UNIVERSAL DIGITAL BOUNDARY PROTOCOL.",
    h2: "RTFCT UDBP",
    href: "/rtfct-udbp",
    label: "RTFCT UDBP",
    pageNumber: "02",
    pageType: "Technical",
    title: "RTFCT UDBP",
  }),
  vanguardCohort: page({
    body: [
      "The architectural roadmap of the Universal Digital Boundary Protocol (UDBP) is not developed in isolation. It is actively shaped by the Vanguard Cohort—an application-only consortium of General Counsels and Chief Information Security Officers operating at the Sovereign Vault tier. Members actively influence the trajectory of our edge evaluations and receive privileged, anonymized threat-intelligence briefings derived from cross-industry AI breach attempts.",
      "For select members, we offer Vanguard Design Partnerships. These deep-integration engagements allow enterprises to co-develop custom evaluation logic—such as sector-specific demographic bias rulesets—ensuring our evolving infrastructure aligns precisely with their proprietary risk matrices. Access to the Cohort and Design Partnerships is exclusively negotiated during the Sovereign Vault onboarding process.",
    ],
    bucketCode: "06",
    bucketTitle: "Substrate Ecosystem",
    cta: "COMMISSION YOUR VAULT",
    ctaHref: "/checkout/select?tier=sovereign",
    h1: "CONSORTIUM &\nCO-DEVELOPMENT.",
    h2: "THE VANGUARD COHORT & DESIGN PARTNERSHIPS",
    href: "/vanguard-cohort-design-partnerships",
    label: "THE VANGUARD COHORT & DESIGN PARTNERSHIPS",
    pageNumber: "03",
    pageType: "Strategic",
    title: "THE VANGUARD COHORT & DESIGN PARTNERSHIPS",
  }),
  modularContracting: page({
    body: ["CIVITAS GROUP LLC utilizes a Master Services Agreement (MSA) with entity-specific Service Schedules. This allows cross-pollination of products across the ecosystem while maintaining strict corporate veil protection and non-commingled Stripe routing.", "By maintaining this strict corporate veil, we isolate legal risk from the engineering core, ensuring that your enterprise interacts exclusively with a dedicated governance entity."],
    bucketCode: "06",
    bucketTitle: "The Ecosystem",
    h1: "ARCHITECTURAL INTENT.",
    h2: "MODULAR CONTRACTING",
    href: "/ecosystem/modular-contracting",
    label: "Modular Contracting",
    pageNumber: "02",
    pageType: "Technical",
    title: "Modular Contracting",
  }),
  agenticIntercept: page({
    body: ["As artificial intelligence evolves from passive chatbots into autonomous, multi-step agents, the attack surface for enterprise compliance expands exponentially. An autonomous agent executing API calls, accessing internal databases, and communicating across third-party services cannot be governed by a static policy document.", "The RTFCT substrate is engineered for this agentic future. Our V1 architecture secures the server-side gateway, but true structural ethics require Total Perimeter Defense. We are actively expanding the substrate's evaluation footprint to cover the breadth of your organization's digital posture.", "Through the forthcoming deployment of V2 Browser Extensions and V3 Mobile evaluation surfaces, The Forge will record and evaluate agentic intent across planned vectors. Whether an employee is using a sanctioned LLM on a corporate network or an autonomous agent is operating on a BYOD (Bring Your Own Device) mobile endpoint, the substrate roadmap targets consistent policy matrices.", "This is the evolution of evidentiary readiness: a roadmap toward continuous cryptographic instrumentation that records every autonomous disposition your policies require."],
    bucketCode: "06",
    bucketTitle: "Substrate Ecosystem",
    cta: "EXPLORE THE ROADMAP",
    ctaHref: "/ecosystem/udbp-compass",
    h1: "TOTAL PERIMETER DEFENSE.",
    h2: "AGENTIC EVALUATION",
    href: "/agentic-evaluation",
    label: "AGENTIC EVALUATION",
    pageNumber: "01",
    pageType: "Strategic",
    title: "AGENTIC EVALUATION",
  }),
  patchwork: page({
    body: ["The legal reality of enterprise artificial intelligence is not a monolith; it is a chaotic, rapidly shifting patchwork. With the federal government largely deferring to sector-specific agency enforcement, the regulatory vacuum has been filled by a barrage of overlapping state and municipal laws.", "A Fortune 500 company today is simultaneously navigating municipal algorithmic hiring laws, strict state-level transparency mandates, and aggressive federal agency audits based on expanded interpretations of existing statutes. In this fragmented environment, generic compliance software is a profound liability. Off-the-shelf templates assume a standardized legal reality that does not exist.", "To navigate this complexity, RTFCT offers exclusive Design Partnerships through our Vanguard Cohort. We do not guess your regulatory burden; we invite your General Counsel to map your organization's specific geographic and sector-based overlaps directly into The Forge.", "The Highest Common Denominator As the patchwork expands globally, the substrate offers a unique capability. Even if your enterprise operates primarily in unregulated states, your administrators can elect to universally evaluate against the strictest global statutes. By deploying rigorous, standardized evaluation matrices, RTFCT acts as structural mental insurance, future-proofing your organization against the inevitable expansion of AI legislation."],
    bucketCode: "07",
    bucketTitle: "Verticals",
    cta: "EXPLORE THE VANGUARD",
    ctaHref: "/verticals/healthcare",
    h1: "THE ILLUSION OF FEDERAL SAFEGUARDS.",
    h2: "THE PATCHWORK",
    href: "/patchwork",
    label: "THE PATCHWORK",
    pageNumber: "01",
    pageType: "Strategic",
    title: "THE PATCHWORK",
  }),
  healthcare: page({
    body: ["The integration of generative AI into healthcare accelerates diagnostic analysis, but it introduces catastrophic risk to Protected Health Information (PHI). Furthermore, the regulatory reality of this sector is not uniform. A massive, multi-state hospital network faces vastly different compliance burdens than a specialized primary care network or a medical device manufacturer.", "A generic \"Healthcare AI\" compliance tool is a dangerous oversimplification. True structural containment requires deep, sub-vertical precision.", "The Vanguard Application A multi-state hospital network is deploying LLMs for diagnostic assistance. Under sweeping new state health privacy mandates, the accidental inclusion of a single patient record in a prompt sent to an external model triggers severe federal HIPAA penalties.", "By joining the Vanguard Cohort, the network ingests their proprietary PHI definitions into The Forge. At the gateway, the substrate evaluates all outbound AI interactions against those definitions. When a clinician inadvertently includes unredacted patient context in an AI-bound payload, The Forge asynchronously records a PHI violation disposition and generates a cryptographic evidence trail of the exposure."],
    bucketCode: "07",
    bucketTitle: "Verticals",
    h1: "FORENSIC PHI EVALUATION.",
    h2: "HEALTHCARE",
    href: "/healthcare",
    label: "HEALTHCARE",
    pageNumber: "02",
    pageType: "Case Study",
    title: "HEALTHCARE",
  }),
  finance: page({
    body: ["Financial institutions operate under intense scrutiny from the SEC, FINRA, and the CFPB. The mandate to protect consumer PII at a retail bank is fundamentally different from the mandate to protect algorithmic trading strategies at a quantitative hedge fund. The immediate risk in this sector is unauthorized AI acting as a shadow fiduciary or leaking proprietary market models.", "The Vanguard Application A global wealth management firm deploys an internal AI assistant to help advisors summarize market research. However, SEC guidelines strictly prohibit AI from generating unverified financial advice that an advisor might pass to a client.", "Through a Vanguard Design Partnership, the firm co-develops and encodes bespoke \"robo-advising\" evaluation logic into the gateway. The Forge evaluates prompts and responses against these specific parameters, flagging potential investment recommendation patterns. The VLT secures a 1,095-day unalterable record of every advisor-AI interaction. When audited by FINRA, the firm produces pristine, cryptographic proof that supervisory policies were evidenced and surfaced, materially reducing the likelihood of unnoticed robo-advice drift."],
    bucketCode: "07",
    bucketTitle: "Verticals",
    h1: "SECURING THE FIDUCIARY PERIMETER.",
    h2: "FINANCIAL SERVICES",
    href: "/financial-services",
    label: "FINANCIAL SERVICES",
    pageNumber: "03",
    pageType: "Case Study",
    title: "FINANCIAL SERVICES",
  }),
  insurance: page({
    body: ["The insurance sector is currently facing the most aggressive algorithmic targeting by state regulators. Departments of Insurance across the country are issuing strict mandates requiring insurers to prove that their AI models do not result in unfair discrimination or proxy bias when determining premiums, coverage, or claims processing.", "The Vanguard Application A national P&C insurer utilizes an AI model to aggressively streamline claims processing and flag potential fraud. A state Division of Insurance issues a bulletin demanding proof that the insurer's algorithms do not result in unfair discrimination based on zip code proxies. Failure to produce testing logs results in immediate algorithm suspension.", "Through a Vanguard Design Partnership, the insurer encodes the state's specific demographic and proxy-bias rulesets into The Forge. Every AI evaluation of a claim is evidenced and evaluated against those parameters in the Sovereign Vault. The VLT secures the 1,095-day unalterable trail regulators expect when demonstrating how proxy signals were surfaced during review."],
    bucketCode: "07",
    bucketTitle: "Verticals",
    h1: "ALGORITHMIC UNDERWRITING DEFENSE.",
    h2: "INSURANCE",
    href: "/insurance",
    label: "INSURANCE",
    pageNumber: "04",
    pageType: "Case Study",
    title: "INSURANCE",
  }),
  humanResources: page({
    body: ["Human Resources is arguably the most active vector for immediate AI litigation. The Equal Employment Opportunity Commission (EEOC) and strict municipal laws (like NYC Local Law 144 and Colorado SB 24-205) are aggressively targeting algorithmic bias in hiring and promotion algorithms.", "If a company recruits across state lines, utilizing AI for hiring in a regulated jurisdiction renders them instantly liable to local algorithmic auditing rules.", "Through a Vanguard Design Partnership, an enterprise HR department co-develops bespoke evaluation logic for their AI screening tool. By routing the tool's telemetry through The Forge, the enterprise ensures that candidate evaluations are asynchronously cross-referenced against state-specific algorithmic discrimination laws. The VLT logs the precise parameters used to advance or reject a candidate, providing the unalterable cryptographic evidence required to audit the hiring cycle for disparate impact."],
    bucketCode: "07",
    bucketTitle: "Verticals",
    h1: "EVALUATING DISPARATE IMPACT.",
    h2: "HUMAN RESOURCES",
    href: "/human-resources",
    label: "HUMAN RESOURCES",
    pageNumber: "05",
    pageType: "Case Study",
    title: "HUMAN RESOURCES",
  }),
  legalIndustry: page({
    body: ["The legal industry is unique: law firms are both the target of AI regulations and the primary enforcers of them. Because federal AI law remains murky, compliance is increasingly driven by strict B2B contracts. Law firms are realizing they cannot rely on \"best efforts\" when advising clients on AI deployment; they must mandate technical mechanisms.", "The Vanguard Application A Top 20 Global Law Firm white-labels the RTFCT substrate. When advising a Fortune 500 client on deploying an internal LLM, the firm mandates the use of their branded RTFCT gateway to secure attorney-client privilege.", "Through a Vanguard Design Partnership, the firm co-develops privilege-risk detection logic for their clients. If a client employee routes sensitive M&A documents into an unauthorized, public AI model, The Forge evaluates and records that privilege-risk disposition. The 1,095-day unalterable log in The VLT provides the law firm with a pristine, HMAC-SHA256 hash-chained Chain of Custody, documenting that cryptographic controls were evidenced, thereby materially reducing ancillary professional-liability gaps."],
    bucketCode: "07",
    bucketTitle: "Verticals",
    h1: "EVIDENTIARY CHAIN OF CUSTODY.",
    h2: "THE LEGAL INDUSTRY",
    href: "/legal-industry",
    label: "THE LEGAL INDUSTRY",
    pageNumber: "06",
    pageType: "Case Study",
    title: "THE LEGAL INDUSTRY",
  }),
  trustManifest: page({
    body: ["The historical failure of enterprise compliance software is its friction. When security teams impose cumbersome dashboards, manual review processes, and rigid approval bottlenecks onto engineering teams, innovation stagnates. Developers naturally seek ways to bypass restrictive architecture, creating immediate liability gaps.", "RTFCT was engineered to eliminate the conflict between velocity and compliance. We designed the substrate to operate invisibly beneath your existing technical stack.", "There are no new dashboards for your engineers to monitor, no proprietary workflow tools to learn, and no latency-heavy approval queues to navigate. The Forge executes your General Counsel's evaluation matrix asynchronously, responding in milliseconds. Because the evaluation occurs out-of-band, your payload transmits to the LLM without latency. Concurrently, if an interaction violates a parameter, The Forge logs a flagged disposition and secures the cryptographic audit payload.", "This silent integration ensures that your engineering teams can build aggressively, knowing structural boundaries are already instrumented. By removing human friction from the logging loop, RTFCT allows your developers to focus entirely on product innovation while the substrate secures the cryptographic evidence."],
    bucketCode: "08",
    bucketTitle: "Interfaces",
    cta: "VIEW ARCHITECTURE",
    ctaHref: "/interfaces/developer",
    h1: "GOVERNANCE WITHOUT FRICTION.",
    h2: "TRUST MANIFEST",
    href: "/trust-manifest",
    label: "TRUST MANIFEST",
    pageNumber: "01",
    pageType: "Strategic",
    title: "TRUST MANIFEST",
  }),
  developerQuickstart: page({
    body: ["The core of RTFCT’s frictionless deployment is our Asynchronous Sidecar and lightweight integration methodology. Rather than requiring your engineering teams to route traffic through a latency-inducing proxy, RTFCT functions as a seamless, out-of-band telemetry layer.", "Your applications continue to route directly to external models like OpenAI, Anthropic, or Mistral. Simultaneously, your infrastructure fires a parallel webhook to The Forge. The Gateway accepts this telemetry, evaluates the payload against your ingested BYOP (Bring Your Own Policy) ruleset, and secures the hash-chained attestation.", "For deeper, native integration, we provide the SDK Injector. This lightweight wrapper allows developers to embed RTFCT’s telemetry hooks directly into their existing codebases across multiple languages and frameworks.", "By utilizing standard API routing and native SDK wrappers, RTFCT ensures that deploying military-grade, 1,095-day compliance infrastructure requires merely a configuration change, not a platform overhaul."],
    bucketCode: "08",
    bucketTitle: "Interfaces",
    h1: "ASYNCHRONOUS SIDECAR.",
    h2: "DEVELOPER QUICKSTART",
    href: "/developer-quickstart",
    label: "DEVELOPER QUICKSTART",
    pageNumber: "02",
    pageType: "Technical",
    title: "DEVELOPER QUICKSTART",
  }),
  rtfctConnect: page({
    body: ["The traditional deployment of enterprise compliance infrastructure requires months of consulting, manual code refactoring, and painful systems integration. RTFCT rejects this model. We engineered the substrate to be deployed in minutes, utilizing an automated, self-serve gateway: RTFCT Connect.", "Whether you are provisioning a dedicated Sovereign Vault or joining the Community Substrate, RTFCT Connect serves as your Plaid-style authorization portal. CTOs simply authenticate their existing API keys, and the Gateway instantly assumes the evaluation posture. There is no downtime, and no on-site deployment is required.", "TRIPLE-MODE POLICY INGESTION Deploying a technical gateway is meaningless if translating your General Counsel's legal matrix takes six months. RTFCT Connect features a Triple-Mode Policy Ingestion engine, allowing organizations of any maturity level to deploy an ethical perimeter instantly.", "Mode 1: The State Law Variant (The Agile Baseline) For organizations that need immediate, rigorous compliance without writing bespoke logic, RTFCT Connect offers pre-loaded, mathematically sound templates. Select your industry standard (e.g., HIPAA, GLBA, or standard PII protection), and The Forge instantly deploys the baseline regulatory logic to your perimeter.", "Mode 2: Hybrid Ingestion (The Enterprise Standard) Utilize our baseline templates, but inject your proprietary parameters. A General Counsel can easily upload custom dictionaries or regex patterns via the Connect portal—such as flagging specific, unannounced project codenames (e.g., \"Project Alpha\") or proprietary trade secrets—layering bespoke controls over standard industry protections.", "Mode 3: Sovereign GC Control (BYOP & GRC Integration) For Fortune 500s that have already invested heavily in risk-assessment dashboards (such as Credo AI or Lumenova), RTFCT does not force you to rewrite your policies. Through our Bring Your Own Policy (BYOP) framework, RTFCT Connect utilizes API hooks to ingest your existing YAML rulesets directly from your GRC dashboards. Your dashboard acts as the handbook; The Forge acts as the forensic camera logging it.", "By automating both the technical routing and the legal ingestion, RTFCT Connect reduces enterprise compliance deployment from a multi-quarter consulting engagement to a single-session initialization."],
    bucketCode: "08",
    bucketTitle: "Interfaces",
    h1: "RTFCT CONNECT.",
    h2: "FRICTIONLESS DEPLOYMENT",
    href: "/frictionless-deployment",
    label: "FRICTIONLESS DEPLOYMENT",
    pageNumber: "03",
    pageType: "Technical",
    title: "FRICTIONLESS DEPLOYMENT",
  }),
  totalPerimeter: page({
    body: ["Securing your official, server-to-server API traffic is only the first step in enterprise AI compliance. The greatest liability gap in a Fortune 500 company is not the engineering team; it is the employee copy-pasting proprietary data into an unsanctioned browser tab or an unsecured mobile application. \"Shadow AI\" is the single largest threat vector to corporate sovereignty.", "RTFCT is architected for Total Perimeter Defense, deployed in a deliberate, phased rollout designed to capture every planned point of algorithmic interaction.", "THE ARCHITECTURAL ROADMAP", "V1: The Gateway Core (Active). Foundational Asynchronous Webhook and SDK patterns evaluate official, server-side compute and developer telemetry.", "V2: Browser evaluation extension (Forthcoming). Specialized extension that evaluates employee interactions with web-based AI tooling and records policy outcomes tied to sanctioned versus unsanctioned desktop flows.", "V3: Mobile edge evaluation (Forthcoming). MAM-aligned clipboard instrumentation that records evaluations when corporate payloads approach personal-device AI sinks on BYOD hardware.", "V4: Demographic Impact Assessments — Forthcoming via Vanguard Design Partnership. Aggregated statistical testing exports oriented to hiring and underwriting parity reviews; not generated automatically today.", "ABSOLUTE LLM AGNOSTICISM Furthermore, the active gateway tier operates independently of your chosen AI vendor. Because The Forge evaluates telemetry routed to RTFCT-managed sidecars, the compliance posture stays vendor-agnostic upstream.", "You are never locked into a single AI provider. An enterprise can route traffic to OpenAI on Monday, pivot to Anthropic on Tuesday, and switch to a locally hosted Sovereign Mistral model on Wednesday—without rewriting the evidentiary scaffolding that records those outcomes. Policy matrices persist regardless of computational engine swaps.", "RTFCT protects your data, and it protects your architectural freedom."],
    bucketCode: "08",
    bucketTitle: "Interfaces",
    h1: "SECURING THE SHADOWS.",
    h2: "TOTAL PERIMETER DEFENSE",
    href: "/total-perimeter-defense",
    label: "TOTAL PERIMETER DEFENSE",
    pageNumber: "04",
    pageType: "Strategic",
    title: "TOTAL PERIMETER DEFENSE",
  }),
  securityRedundancy: page({
    body: ["In the context of legal discovery, a corrupted database is functionally identical to a deleted one. The 1,095-day statutory retention requirement demands an infrastructure that can withstand targeted attacks, catastrophic hardware failures, and systemic network outages without dropping a single cryptographic log.", "Evidentiary logs are secured across a 5-Tier Replication Fanout. The active hot-path utilizes distributed Edge SQLite databases (Tier 1) and serverless Postgres/LibSQL replicas (Tiers 2 & 3). To guarantee absolute immutability, all interactions are simultaneously shipped to two air-gapped dark tiers: an SSH-only append log (Tier 4) and an immutable object-storage bucket locked by mathematical retention constraints for 1,095 days (Tier 5), ensuring no human or malicious actor can physically alter the ledger.", "Furthermore, the integrity of this data is guaranteed by Chain of Custody middleware. Every interaction with tiered storage planes—audit query, decryption attempt, or replication job—writes a permanent, HMAC-SHA256 hash-chained access receipt.", "We assume that our infrastructure will be targeted, and we assume that hardware will fail. Architecting across these tiers keeps your substrate available and forensically sound regardless of hostile or environmental stress."],
    bucketCode: "09",
    bucketTitle: "Trust Center",
    cta: "REVIEW PROTOCOLS",
    h1: "UNYIELDING INFRASTRUCTURE.",
    h2: "SECURITY & REDUNDANCY",
    href: "/security-redundancy",
    label: "SECURITY & REDUNDANCY",
    pageNumber: "01",
    pageType: "Strategic",
    title: "SECURITY & REDUNDANCY",
  }),
  zeroTelemetry: page({
    body: ["Encrypted Evidentiary Telemetry. To provide rigorous compliance oversight, payloads are securely routed through our dedicated evaluation webhooks to assess policy adherence. Raw payloads are never stored in plaintext on our servers. All evidentiary records—including the initial prompt, the evaluation rationale, and the final decision—are encrypted utilizing a Dual-Master Key Protocol (AES-256-GCM) before being committed to your Sovereign Vault.", "Operational reality does not negate assurance: evaluation traffic is purposeful, audited, and written only under dual-master encryption primitives so counsel can trace deterministic outcomes without asserting absent network chokepoints.", "Across Trust Center disclosures, RTFCT distinguishes between cryptographic assurance (immutable logging, redundancy fanout, sovereignty of keys) and marketing metaphors—we document what is instrumented today and what ships next on the Architectural Roadmap."],
    bucketCode: "09",
    bucketTitle: "Trust Center",
    h1: "CRYPTOGRAPHIC ASSURANCE.",
    h2: "ENC. TELEMETRY",
    href: "/enc-telemetry",
    label: "ENC. TELEMETRY",
    pageNumber: "02",
    pageType: "Technical",
    title: "Encrypted Evidentiary Telemetry",
  }),
  vglLedger: page({
    body: ["The vulnerability of standard compliance architecture lies not in telemetry alone, but in the retention integrity of logs. If an individual with root administrative access can alter, redact, or silently delete the record of a compliance failure, the entire evidentiary substrate is compromised. In the context of hostile legal discovery, an editable database provides zero evidentiary defense.", "To mathematically guarantee unalterability, RTFCT utilizes the VGL Ledger. Operating as a decoupled worker independent of interactive surfaces, it captures gateway metadata—payloads evaluated, parameters triggered, and recorded dispositions from The Forge.", "Rather than storing these events as isolated rows, the VGL Ledger binds them through rigorous cryptographic hash-chaining—implemented with HMAC-SHA256 so each ledger entry verifies the predecessor. Attempts to reorder or omit events rupture that chain instantly.", "The VGL Ledger delivers evidentiary sequencing without asserting payload disclosure beyond what Vault policy allows. Auditors confront mathematics, not anecdotes."],
    bucketCode: "09",
    bucketTitle: "Trust Center",
    h1: "IMMUTABLE AUDIT TRAIL.",
    h2: "THE VGL LEDGER",
    href: "/vgl-ledger",
    label: "THE VGL LEDGER",
    pageNumber: "03",
    pageType: "Technical",
    title: "The VGL Ledger",
  }),
  originStructuralEthics: page({
    body: ["The philosophical core of RTFCT was not born from a desire to build a software feature; it was born from a mandate to redefine how corporations protect human agency. We believe that ethics should never be a burden placed on the individual employee. Ethics must be architectural.", "When an enterprise relies on \"Aspirational Governance\"—expecting employees to manually navigate complex algorithmic transparency laws while trying to innovate—they invite catastrophic liability. True psychological safety requires \"Structural Ethics.\" By computationally evaluating the boundaries of legal and ethical AI use at the telemetry level, we eliminate the friction of hesitation.", "We do not ask your personnel to be compliant. We provide the structural floor that allows them to move upward with confidence, knowing the perimeter is mathematically evidenced."],
    bucketCode: "10",
    bucketTitle: "The Origin",
    h1: "INFRASTRUCTURE FOR FLOURISHING.",
    h2: "STRUCTURAL ETHICS",
    href: "/structural-ethics",
    label: "STRUCTURAL ETHICS",
    pageNumber: "01",
    pageType: "Strategic",
    title: "STRUCTURAL ETHICS",
  }),
  corporateProvenance: page({
    body: ["To provide Fortune 500 General Counsels with deterministic confidence, a compliance substrate must be insulated from standard software volatility. RTFCT is the inaugural product of an emerging, specialized ecosystem designed specifically to isolate liability and maximize technical rigor.", "The Incubator: GRYFFON GROUP The Forge and The VLT were engineered from the ground up by GRYFFON GROUP. As the development incubator within our emerging architecture, GRYFFON GROUP is dedicated to building dual-master encrypted substrates and deterministic logging stacks that compose the RTFCT roadmap. RTFCT anchors the foundational deployment.", "The Legal Entity: CIVITAS GROUP LLC CIVITAS GROUP LLC is the dedicated ecosystems company operating at the intersection of government mandates and corporate law. CIVITAS GROUP LLC is the governing entity that sponsors RTFCT, serving as your dedicated infrastructure specialist. By maintaining this strict corporate veil, we isolate legal risk from the engineering core, ensuring that your enterprise interacts exclusively with a dedicated governance entity.", "The Ecosystem Architect: FYNYGRYF GROUP RTFCT and its sibling entities operate under the strategic architecture of the FYNYGRYF GROUP, an organization dedicated to engineering structural ethics across high-risk digital landscapes. By initializing RTFCT, you are anchoring your compliance posture in a deliberately constructed, structurally isolated ecosystem."],
    bucketCode: "10",
    bucketTitle: "The Origin",
    h1: "DELIBERATE ISOLATION.",
    h2: "CORPORATE PROVENANCE",
    href: "/corporate-provenance",
    label: "CORPORATE PROVENANCE",
    pageNumber: "02",
    pageType: "Technical",
    title: "CORPORATE PROVENANCE",
  }),
};

export const pages: Record<PageKey, PageDefinition> = {
  ...primaryPages,
  home: primaryPages.paradigmAvalanche,
  safeHarbor: primaryPages.paradigmAvalanche,
  interceptor: primaryPages.paradigmStructuralEthics,
  policyIngestionRuntime: primaryPages.sovereignRuntime,
  anchor: primaryPages.vltImmunity,
  sovereignVault: primaryPages.sovereignVault,
  whiteLabeling: primaryPages.whiteLabeling,
  communitySubstrate: primaryPages.communitySubstrate,
  agileOnboarding: primaryPages.agileOnboarding,
  regulatoryAvalanche: primaryPages.jurisdictionalComplexity,
  jurisdictions: primaryPages.statutoryEnforcement,
  agenticIntercept: primaryPages.agenticIntercept,
  compassProtocol: primaryPages.udbpCompass,
  developer: primaryPages.developerQuickstart,
  forge: primaryPages.activeKernel,
  vlt: primaryPages.vltImmunity,
  sovereignAi: primaryPages.udbpCompass,
  redundancy: primaryPages.securityRedundancy,
  legalCa: primaryPages.statutoryEnforcement,
  legalCo: primaryPages.statutoryEnforcement,
  legalTx: primaryPages.statutoryEnforcement,
  legalCryptography: primaryPages.trustManifest,
  grcIntegration: primaryPages.developerQuickstart,
  corporateEcosystem: primaryPages.corporateProvenance,
  contact: primaryPages.developerQuickstart,
  philosophy: primaryPages.originStructuralEthics,
};

export const navigationBuckets = [
  bucket("01", "The Paradigm", ["paradigmAvalanche", "paradigmStructuralEthics"]),
  bucket("02", "The VLT", ["vltImmunity", "sovereignExit"]),
  bucket("03", "Solutions: Enterprise", ["sovereignVault", "whiteLabeling", "evidentiaryExport"]),
  bucket("04", "Solutions: Agile Deployment", ["communitySubstrate", "agileOnboarding"]),
  bucket("05", "Mandates", ["jurisdictionalComplexity", "statutoryEnforcement"]),
  bucket("06", "Substrate Ecosystem", ["agenticIntercept", "udbpCompass", "vanguardCohort"]),
  bucket("07", "Verticals", ["patchwork", "healthcare", "finance", "insurance", "humanResources", "legalIndustry"]),
  bucket("08", "Interfaces", ["trustManifest", "developerQuickstart", "rtfctConnect", "totalPerimeter"]),
  bucket("09", "Trust Center", ["securityRedundancy", "zeroTelemetry", "vglLedger"]),
  bucket("10", "The Origin", ["originStructuralEthics", "corporateProvenance"]),
] as const;

function page(definition: PageDefinition): PageDefinition {
  return definition;
}

function bucket(code: string, title: string, pageKeys: PageKey[]) {
  return { code, title, pageKeys };
}

const canonicalPages = Object.values(primaryPages);

/** Resolve the page definition whose canonical href matches a route path. */
export function pageByHref(href: string): PageDefinition {
  const match = canonicalPages.find((entry) => entry.href === href);
  if (!match) {
    throw new Error(`No site-map page registered for href: ${href}`);
  }
  return match;
}
