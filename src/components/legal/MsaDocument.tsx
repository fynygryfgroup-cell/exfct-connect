import type { ReactNode } from "react";
import type { RtfctConnectTierId } from "@/lib/rtfct-connect-tiers";

const serifBody =
  "font-[family-name:'Times_New_Roman',Times,serif] text-[15px] leading-relaxed";

export type MsaDocumentProps = {
  selectedTierId?: RtfctConnectTierId;
  /** When true, renders document body without the checkout/PDF shell border wrapper (use inside PrintLegalArticle). */
  omitOuterShell?: boolean;
};

function PrintShell(props: { children: ReactNode }): JSX.Element {
  return (
    <div className="mx-auto max-w-4xl rounded-none border border-black bg-white p-12 text-black [&_a]:text-black [&_a]:underline">
      {props.children}
    </div>
  );
}

function MonoTitle(props: { children: ReactNode }): JSX.Element {
  return (
    <h1 className="font-mono text-lg font-semibold uppercase tracking-[0.08em] md:text-xl">{props.children}</h1>
  );
}

function MonoSectionHeading(props: { children: ReactNode }): JSX.Element {
  return (
    <h2 className="font-mono text-sm font-semibold uppercase tracking-[0.12em] md:text-base">{props.children}</h2>
  );
}

function ScheduleHeading(props: { children: ReactNode }): JSX.Element {
  return (
    <h2 className="mt-12 border-t border-black pt-10 font-mono text-sm font-semibold uppercase tracking-[0.1em] md:text-base">
      {props.children}
    </h2>
  );
}

function SerifP(props: { children: ReactNode; className?: string }): JSX.Element {
  return <p className={`${serifBody} ${props.className ?? ""}`.trim()}>{props.children}</p>;
}

function tierParagraphClass(selected: RtfctConnectTierId | undefined, tier: RtfctConnectTierId): string {
  const base = "rounded-none border border-transparent p-3";
  if (selected !== tier) return base;
  return `${base} border-black bg-neutral-100 outline outline-2 outline-black`;
}

function MonoLabel(props: { children: ReactNode }): JSX.Element {
  return (
    <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-black">{props.children}</p>
  );
}

export function MsaDocument(props: MsaDocumentProps): JSX.Element {
  const { selectedTierId, omitOuterShell } = props;

  const body = (
    <>
      <header className="space-y-4 font-mono">
        <MonoTitle>CIVITAS LLC MASTER SERVICES AGREEMENT VERSION 2.6 (OCTOBER 2026)</MonoTitle>
        <SerifP>
          This Master Services Agreement (&quot;Agreement&quot;) is made and entered into as of the date of the last
          signature on the Order Form (&quot;Effective Date&quot;) by and between CIVITAS LLC, a Delaware limited liability
          company with offices at [ADDRESS] (&quot;CIVITAS&quot;), and the Client identified on the Order Form
          (&quot;Client&quot;). CIVITAS and Client may be referred to individually as a &quot;Party&quot; and collectively as
          the &quot;Parties.&quot;
        </SerifP>
      </header>

      <div className="mt-10 space-y-10">
        <section className="space-y-4">
          <MonoSectionHeading>1. SERVICES &amp; SOVEREIGN DOCTRINE</MonoSectionHeading>
          <SerifP>
            1.1 Provision of Services. Subject to the terms of this Agreement, CIVITAS will provide Client with access to
            its proprietary RTFCT Substrate, a predictive evidence management infrastructure (&quot;Services&quot;), as
            further detailed in the applicable Service Schedule(s).
          </SerifP>
          <SerifP>
            1.2 Architectural Isolation. Client acknowledges and agrees that CIVITAS is the sole contracting entity. Any
            parent companies and upstream development partners, including but not limited to FYNYGRYF GROUP LLC and GRYFFON
            GROUP, are non-parties to this Agreement and shall have no direct legal relationship, duty, or liability to
            Client.
          </SerifP>
          <SerifP>
            1.3 PRO-CRM Standard. The Parties agree that this Agreement governs a proactive, predictive relationship. As a
            gesture of institutional confidence, CIVITAS will provision infrastructure and API access immediately upon
            execution (&quot;Trust-First Provisioning&quot;). Client acknowledges that such provisioning does not alter or
            waive Client&apos;s payment obligations under Section 4.
          </SerifP>
        </section>

        <section className="space-y-4">
          <MonoSectionHeading>2. NEUTRAL STORAGE &amp; ENCRYPTED EVIDENTIARY TELEMETRY</MonoSectionHeading>
          <SerifP>
            2.1 Deterministic Infrastructure. CIVITAS will provide the technical substrate for the Services, consisting of The
            FORGE (Evaluation Gateway) and The VLT (1,095-day Vault).
          </SerifP>
          <SerifP>
            2.2 Non-Review Clause. CIVITAS serves as a technical steward and does not review, assess, or interpret the
            specific data payloads (&quot;Content&quot;) transmitted through the FORGE.
          </SerifP>
          <SerifP>
            2.3 Legal Architecture. Client is solely responsible for the &quot;Logic Gates&quot; and policies ingested into
            the FORGE. CIVITAS provides the infrastructure; Client provides the legal architecture. CIVITAS shall not be liable
            for the legal sufficiency or consequences of Client&apos;s chosen policies.
          </SerifP>
          <SerifP>
            2.4 Enforcement Limitations. The RTFCT Substrate is an asynchronous evaluation gateway and does not guarantee
            against all unauthorized AI interactions, zero-day vulnerabilities, or intentional employee circumvention. The
            Substrate is a component of Client&apos;s compliance framework, not a replacement for it.
          </SerifP>
        </section>

        <section className="space-y-4">
          <MonoSectionHeading>3. SECURITY &amp; INCIDENT RESPONSE</MonoSectionHeading>
          <SerifP>
            3.1 Encryption Protocol. The Substrate utilizes AES-256-GCM encryption with an RSA-OAEP key exchange. Client holds
            the private decryption key.
          </SerifP>
          <SerifP>
            3.2 Access Limitation. CIVITAS is technically barred from accessing raw Content. In the event of a subpoena or
            government request, CIVITAS can only provide encrypted artifacts. Client is solely responsible for decryption.
          </SerifP>
          <SerifP>
            3.3 Data Processing &amp; Privacy. CIVITAS represents and warrants that any processing of metadata for the purpose
            of generating &quot;Fault Line Reports&quot; as described in Service Schedule A complies with applicable US data
            privacy laws. CIVITAS does not process or decrypt raw Content.
          </SerifP>
        </section>

        <section className="space-y-4">
          <MonoSectionHeading>4. FEES &amp; PAYMENT</MonoSectionHeading>
          <SerifP>
            4.1 Fees. Client will pay all fees specified in the applicable Order Form(s). Except as otherwise stated in an
            Order Form, all fees are quoted and payable in United States dollars.
          </SerifP>
          <SerifP>
            4.2 Invoicing &amp; Payment Terms. Fees will be invoiced in advance pursuant to the frequency stated in the Order
            Form. Unless otherwise stated in the Order Form, all invoices are due and payable net thirty (30) days from the
            invoice date.
          </SerifP>
          <SerifP>
            4.3 Late Payments. Any undisputed payment not received by the due date may accrue late charges at the rate of 1.5%
            of the outstanding balance per month, or the maximum rate permitted by law, whichever is lower, from the date such
            payment was due until the date paid.
          </SerifP>
          <SerifP>
            4.4 Suspension of Service. If Client&apos;s account is 30 days or more overdue, CIVITAS may, without limiting other
            rights and remedies, suspend Services access until such amounts are paid in full. CIVITAS will provide at least 10
            days&apos; prior notice before any suspension.
          </SerifP>
        </section>

        <section className="space-y-4">
          <MonoSectionHeading>5. TERM &amp; TERMINATION</MonoSectionHeading>
          <SerifP>
            5.1 Term. This Agreement commences on the Effective Date and continues until all Service Schedules have expired or
            been terminated.
          </SerifP>
          <SerifP>
            5.2 Termination for Cause. Either Party may terminate this Agreement for cause: (i) upon 30 days&apos; written
            notice of a material breach to the other Party, if such breach remains uncured at the end of the 30-day period;
            or (ii) if the other Party becomes the subject of a bankruptcy petition or similar proceeding.
          </SerifP>
          <SerifP>
            5.3 Effects of Termination. Upon any termination, CIVITAS will stop providing the Services and all usage rights
            granted will immediately cease. Client remains responsible for all fees and charges incurred through the effective
            date of termination. Per Service Schedule A, Client may elect to port their VLT records to a local environment.
          </SerifP>
        </section>

        <section className="space-y-4">
          <MonoSectionHeading>6. INDEMNIFICATION</MonoSectionHeading>
          <SerifP>
            6.1 Indemnification by CIVITAS. CIVITAS will defend, indemnify, and hold Client harmless against any third-party
            claim that the Services infringe or misappropriate any intellectual property rights, provided Client promptly
            notifies CIVITAS of the claim and gives CIVITAS sole control over its defense.
          </SerifP>
          <SerifP>
            6.2 Indemnification by Client. Client will defend, indemnify, and hold CIVITAS harmless against any third-party
            claim arising from or related to: (i) Client&apos;s Logic Gates or policies ingested into the FORGE; or (ii) any
            operational disruption, system failure, or lost revenue caused directly by incorrectly formatted or overly
            restrictive Logic Gates authored by Client. This indemnity is contingent upon CIVITAS promptly notifying Client of
            the claim and giving Client sole control over its defense.
          </SerifP>
        </section>

        <section className="space-y-4">
          <MonoSectionHeading>7. LIMITATION OF LIABILITY</MonoSectionHeading>
          <SerifP>
            7.1 Liability Cap. Except for liability arising under Sections 6, 8, or 9.3, in no event will either Party&apos;s
            total cumulative liability arising from this Agreement exceed the total fees paid or payable by Client in the 12
            months preceding the incident giving rise to the liability.
          </SerifP>
          <SerifP>
            7.2 Exclusion of Certain Damages. Except for liability arising under Sections 6, 8, or 9.3, in no event will either
            Party be liable for any indirect, special, incidental, consequential, or punitive damages, or for loss of profits,
            revenue, or data, whether an action is in contract or tort and regardless of the theory of liability.
          </SerifP>
          <SerifP>
            7.3 Carve-Outs. The limitations in Sections 7.1 and 7.2 do not apply to liability arising from a Party&apos;s:
            (i) gross negligence or willful misconduct; (ii) indemnification obligations; or (iii) breach of Section 8.
          </SerifP>
        </section>

        <section className="space-y-4">
          <MonoSectionHeading>8. CONFIDENTIALITY</MonoSectionHeading>
          <SerifP>
            8.1 Definition. &quot;Confidential Information&quot; means all information disclosed by a Party (&quot;Disclosing
            Party&quot;) to the other Party (&quot;Receiving Party&quot;), whether orally or in writing, that is designated as
            confidential or reasonably should be understood as confidential given the nature of the information and circumstances
            of disclosure. CIVITAS&apos; Confidential Information includes the Services and Content. Client&apos;s Confidential
            Information includes Client Data.
          </SerifP>
          <SerifP>
            8.2 Protection. The Receiving Party will use the same degree of care to protect Confidential Information that it
            uses to protect its own confidential information of like kind (but not less than reasonable care).
          </SerifP>
          <SerifP>
            8.3 Compelled Disclosure. The Receiving Party may disclose Confidential Information to the extent compelled by law,
            provided it gives the Disclosing Party prior notice (if legally permitted) and reasonable assistance, at the
            Disclosing Party&apos;s cost, to contest the disclosure.
          </SerifP>
        </section>

        <section className="space-y-4">
          <MonoSectionHeading>9. GENERAL PROVISIONS</MonoSectionHeading>
          <SerifP>
            9.1 Governing Law &amp; Venue. This Agreement is governed by and construed in accordance with the laws of the State
            of Texas, without giving effect to any choice or conflict of law provision. Any legal action arising from this
            Agreement must be brought exclusively in the state or federal courts located in Harris County, Texas. Each Party
            consents to the jurisdiction of such courts.
          </SerifP>
          <SerifP>
            9.2 Entire Agreement. This Agreement, including all exhibits and addenda, constitutes the entire agreement between
            the Parties and supersedes all prior and contemporaneous agreements and understandings with respect to its subject
            matter. No modification or waiver of any provision shall be effective unless in writing and signed by both Parties.
          </SerifP>
          <SerifP>
            9.3 Severability. If any provision of this Agreement is held by a court of competent jurisdiction to be
            unenforceable, that provision will be modified to the minimum extent necessary to make it enforceable or, if not
            possible, severed from this Agreement. The remaining provisions remain in full force and effect.
          </SerifP>
          <SerifP>
            9.4 Assignment. Neither Party may assign this Agreement without the other Party&apos;s prior written consent, except
            that either Party may assign this Agreement in its entirety without consent to an Affiliate or as part of a merger,
            acquisition, or sale of substantially all of its assets. Any attempt to assign this Agreement in violation of this
            section is null and void.
          </SerifP>
          <SerifP>
            9.5 Relationship of the Parties. The Parties are independent contractors. This Agreement does not create a
            partnership, franchise, joint venture, agency, fiduciary, or employment relationship between the Parties.
          </SerifP>
          <SerifP>
            9.6 Waiver. No failure or delay by either Party in exercising any right under this Agreement constitutes a waiver of
            that right.
          </SerifP>
          <SerifP>
            9.7 No Third-Party Beneficiaries. This Agreement does not confer any rights or remedies upon any third party,
            including without limitation any end-users of a Wholesale Sub-Vault provisioned under Service Schedule A. Client is
            solely responsible for administering Sub-Vaults and has no authority to create a duty of care between CIVITAS and
            Sub-Vault end-users.
          </SerifP>
          <SerifP>
            9.8 Client Security Obligations. Client agrees to implement and maintain industry-standard security practices,
            including but not limited to secure management of encryption keys. CIVITAS will not be liable for any breach
            resulting from Client&apos;s failure to properly secure its decryption keys or other access credentials.
          </SerifP>
          <SerifP>
            9.9 Trade Secrets &amp; Evidentiary Production. The underlying architecture, codebase, database schemas, storage silo
            configurations, and proprietary telemetry and evaluation algorithms of the RTFCT Substrate constitute protected Trade
            Secrets of CIVITAS. In the event of any subpoena, investigation, or legal dispute involving Client or its
            Sub-Vault end-users, CIVITAS will produce only the cryptographically signed, encrypted payload artifacts comprising
            the VLT Records and associated Chain of Custody access logs. CIVITAS will not produce, and Client agrees not to seek
            or compel the production of, CIVITAS&apos; source code, technical schematics, or infrastructure configurations
            under any circumstances.
          </SerifP>
          <SerifP>
            Client agrees to indemnify and hold CIVITAS harmless against any costs, expenses, or legal fees incurred in defending
            against any attempt to compel disclosure of CIVITAS&apos; Trade Secrets, whether arising from an action involving
            Client or its Sub-Vault end-users. In the event CIVITAS is served with any subpoena, discovery request, or court order
            seeking disclosure of its Trade Secrets, Client will, at its own expense, take all necessary steps to defend against
            such request and obtain a protective order or other assurance that CIVITAS&apos; Trade Secrets will be protected from
            disclosure.
          </SerifP>
          <SerifP>
            9.10 Force Majeure. Neither Party will be liable for failures or delays in performance due to causes beyond its
            reasonable control, except for payment obligations.
          </SerifP>
          <SerifP>
            9.11 Subpoena Response. In the event CIVITAS receives a subpoena or other legal request related to Client or its
            Sub-Vault end-users, CIVITAS will promptly notify Client. Client is solely responsible for managing the response
            process. CIVITAS&apos; sole obligation is to provide the encrypted VLT Records and Chain of Custody logs to Client
            upon request, subject to the Trade Secret protections in Section 9.9. CIVITAS will not communicate directly with
            Sub-Vault end-users or government agencies regarding Sub-Vault data.
          </SerifP>
          <SerifP>
            9.12 Data Breach Notification. In the event of a data breach originating from a Wholesale Sub-Vault, Client is solely
            responsible for all notification obligations under applicable data breach notification laws. CIVITAS&apos; only duty
            is to promptly inform Client of the breach. Client will indemnify and hold CIVITAS harmless against any claims,
            fines, or penalties arising from Client&apos;s failure to comply with its notification obligations.
          </SerifP>
          <SerifP>
            9.13 Intellectual Property Indemnification. CIVITAS&apos; indemnification obligations under Section 6.1 extend only
            to Client, not to any Sub-Vault end-users. Client will indemnify and hold CIVITAS harmless against any intellectual
            property infringement claims brought by its Sub-Vault end-users.
          </SerifP>
          <SerifP>
            9.14 No Service Level Agreement. Unless otherwise agreed in writing, CIVITAS provides the RTFCT Substrate &quot;as
            is&quot; and makes no guarantees regarding uptime, availability, or fitness for a particular purpose. Any service level
            agreements must be negotiated separately and incorporated into this Agreement via an addendum signed by both parties.
          </SerifP>
          <SerifP>
            9.15 Third-Party Integrations. Client is solely responsible for any integrations of the RTFCT Substrate with
            third-party applications or services. CIVITAS will have no liability for any errors, failures, or damages arising from
            such integrations. Client will indemnify and hold CIVITAS harmless against any claims related to Client&apos;s
            third-party integrations.
          </SerifP>
          <SerifP>
            9.16 Data Retention. CIVITAS&apos; data retention obligations are limited to the term of this Agreement plus a period
            of 90 days post-termination. Any long-term data preservation beyond this period is the sole responsibility of Client.
            Extended retention periods may be available for an additional fee, subject to a separate written agreement.
          </SerifP>
          <SerifP>
            9.17 Right to Modify Services. CIVITAS reserves the right to modify, upgrade, or deprecate features, reporting
            capabilities, and service level commitments of the RTFCT Substrate at any time, provided such modifications do not
            materially degrade the core functionality of the Sovereign Vault tier as described in Service Schedule A. Specific
            operational details, including reporting frequencies and SLAs, shall be set forth in the applicable Order Form or
            Service Level Addendum, which may be updated from time to time at CIVITAS&apos; discretion.
          </SerifP>
          <SerifP>
            9.18 Limitation of Personal Liability. No director, officer, employee, or agent of either party will be personally
            liable to the other party for any action or failure to act under this Agreement, except in cases of intentional
            misconduct or gross negligence. Each party agrees to look solely to the other party, and not to any individual, for
            satisfaction of any claims arising out of this Agreement. The parties will include in any agreements with their
            Sub-Vault end-users a substantially similar limitation of personal liability applicable to CIVITAS and its personnel.
          </SerifP>
        </section>

        <section className="space-y-6 border-t border-black pt-10 font-mono text-sm">
          <SerifP>
            IN WITNESS WHEREOF, the Parties have executed this Agreement as of the Effective Date.
          </SerifP>
          <div className="grid gap-10 rounded-none md:grid-cols-2">
            <div className="space-y-2">
              <p className="font-semibold">CIVITAS LLC</p>
              <p>Signature: ___________________</p>
              <p>Name: _______________________</p>
              <p>Title: _______________________</p>
              <p>Date: _______________________</p>
            </div>
            <div className="space-y-2">
              <p className="font-semibold">CLIENT</p>
              <p>Signature: ___________________</p>
              <p>Name: _______________________</p>
              <p>Title: _______________________</p>
              <p>Date: _______________________</p>
            </div>
          </div>
        </section>

        {/* SERVICE SCHEDULE A */}
        <section>
          <ScheduleHeading>SERVICE SCHEDULE A THE SUBSTRATE EXECUTION &amp; EXCLUSIVE BENEFITS</ScheduleHeading>
          <SerifP className="mt-4">
            This Service Schedule is governed by the Master Services Agreement between CIVITAS and Client dated [EFFECTIVE DATE]
            (&quot;Agreement&quot;).
          </SerifP>
          <SerifP className="mt-4 font-semibold">
            1. Commercial Architecture. Access to the RTFCT Substrate is tiered as follows:
          </SerifP>
          <div className="mt-3 space-y-3">
            <div className={tierParagraphClass(selectedTierId, "foundation")}>
              <SerifP className="mt-0">
                1.1 Foundation Substrate: Multi-tenant infrastructure. Strictly for Client&apos;s internal business operations only.
                Pricing and terms specified in the Order Form.
              </SerifP>
            </div>
            <div className={tierParagraphClass(selectedTierId, "advanced")}>
              <SerifP className="mt-0">
                1.2 Advanced Substrate: Multi-tenant infrastructure with advanced policy configuration. Strictly for Client&apos;s
                internal business operations only. Pricing and terms specified in the Order Form.
              </SerifP>
            </div>
            <div className={tierParagraphClass(selectedTierId, "dedicated_substrate")}>
              <SerifP className="mt-0">
                1.3 Dedicated Substrate: Single-tenant, isolated infrastructure. Strictly for Client&apos;s internal business
                operations only. Pricing and terms specified in the Order Form.
              </SerifP>
            </div>
            <div className={tierParagraphClass(selectedTierId, "sovereign_vault")}>
              <SerifP className="mt-0">
                1.4 Sovereign Vault: Managed single-tenant infrastructure. Includes Wholesale Sub-Vault Provisioning rights as
                detailed in Section 3. Pricing and terms specified in the Order Form.
              </SerifP>
            </div>
          </div>
          <SerifP className="mt-4">
            2. Prohibition on Resale. For Foundation Substrate, Advanced Substrate, and Dedicated Substrate tiers (collectively,
            &quot;Internal Tiers&quot;), the Services are provided solely for Client&apos;s internal business operations. Client is
            expressly prohibited from sub-licensing, reselling, or providing any third-party access to the Substrate. Any attempt to
            do so constitutes a material breach of the Agreement.
          </SerifP>
          <SerifP className="mt-4 font-semibold">3. Wholesale Sub-Vault Provisioning.</SerifP>
          <SerifP className="mt-2">
            3.1 Exclusive to Sovereign Vault. The right to provision and resell Sub-Vaults to third-party end-users (&quot;Wholesale
            Sub-Vault Provisioning&quot;) is reserved exclusively for Sovereign Vault tier Clients. Wholesale Sub-Vault Provisioning
            is not included in any Internal Tier.
          </SerifP>
          <SerifP className="mt-2">
            3.2 Sovereign Vault Responsibility. For Wholesale Sub-Vaults, Sovereign Vault Client is the sole administrator and bears
            full responsibility for: (i) configuring the Notification Matrix; (ii) generating and delivering Fault Line Reports;
            (iii) managing all subpoena response processes; and (iv) fulfilling all data breach notification obligations, in each
            case with respect to its Sub-Vault end-users.
          </SerifP>
          <SerifP className="mt-2">
            3.3 No Privity. CIVITAS has no privity of contract with, nor any duty to, Sub-Vault end-users. All liability shields,
            warranty limitations, and indemnities in the Agreement regarding Sub-Vault end-users&apos; use of the Substrate apply
            solely to Sovereign Vault Clients.
          </SerifP>
          <SerifP className="mt-4 font-semibold">4. Exclusive Service Benefits.</SerifP>
          <SerifP className="mt-2">
            4.1 Notification Matrix. Client may designate which of its personnel receive instant breach alerts versus monthly
            summaries. For Wholesale Sub-Vaults, Client is the sole administrator of the Notification Matrix and bears full
            responsibility for configuring alerts for its sub-tenants. CIVITAS has no responsibility to configure or deliver
            notifications to Sub-Vault end-users.
          </SerifP>
          <SerifP className="mt-2">
            4.2 Fault Line Reporting. Upon request, CIVITAS will generate reports for Client analyzing categorical metadata to
            identify behavioral trends. For Wholesale Sub-Vaults, Client bears full responsibility for generating and delivering
            Fault Line Reports to its sub-tenants. CIVITAS has no responsibility to generate or deliver reports to Sub-Vault
            end-users.
          </SerifP>
          <SerifP className="mt-2">
            4.3 Sovereign Exit Portability. Upon termination, CIVITAS will deliver encrypted VLT Records to Client. For Wholesale
            Sub-Vaults, Client is solely responsible for decrypting and delivering records to its sub-tenants. CIVITAS has no
            obligation to assist with data portability for Sub-Vault end-users.
          </SerifP>
        </section>

        {/* SERVICE SCHEDULE B — no signature block per directive */}
        <section>
          <ScheduleHeading>SERVICE SCHEDULE B VANGUARD ADVISORY &amp; ONBOARDING</ScheduleHeading>
          <SerifP className="mt-4">
            This Service Schedule is governed by the Master Services Agreement between CIVITAS and Client dated [EFFECTIVE DATE]
            (&quot;Agreement&quot;).
          </SerifP>
          <SerifP className="mt-4">
            1. Shadow Pilot. Prior to activation, CIVITAS may conduct a read-only environmental scan to demonstrate Client&apos;s
            specific vulnerabilities and establish the &quot;Structural Ethics&quot; baseline.
          </SerifP>
          <SerifP className="mt-4 font-semibold">2. PRO-CRM Onboarding.</SerifP>
          <SerifP className="mt-2">
            2.1 Sovereign Onboarding. Client agrees to participate in the 7-day automated onboarding protocol. On Day 7, the
            Substrate will verify security posture and provide a personalized report.
          </SerifP>
          <SerifP className="mt-2">
            2.2 Custom Policy Ingestion (BYOP). Client may engage CIVITAS for bespoke &quot;Design Partnerships&quot; to translate
            corporate policies into YAML manifests for the FORGE.
          </SerifP>
          <SerifP className="mt-4">
            3. Professional Services Separation. Services under this Schedule B are distinct from the Substrate infrastructure.
            Delays in consulting do not mitigate billing requirements for the underlying SaaS infrastructure.
          </SerifP>
        </section>

        {/* SERVICE LEVEL ADDENDUM — signature blocks removed */}
        <section>
          <ScheduleHeading>SERVICE LEVEL ADDENDUM (SLA)</ScheduleHeading>
          <SerifP className="mt-4">
            This Service Level Addendum (&quot;SLA&quot;) is attached to and made a part of the Order Form between CIVITAS LLC
            (&quot;CIVITAS&quot;) and [CLIENT NAME] (&quot;Client&quot;) dated [ORDER FORM DATE] and is governed by the terms of
            the Master Services Agreement between the parties (the &quot;MSA&quot;).
          </SerifP>
          <MonoLabel>1. Support Services</MonoLabel>
          <SerifP className="mt-2">1.1 Foundation and Advanced Tiers:</SerifP>
          <ul className={`${serifBody} mt-2 list-disc space-y-2 pl-8`}>
            <li>Email support</li>
            <li>Standard response time: 24 hours</li>
          </ul>
          <SerifP className="mt-4">1.2 Dedicated and Sovereign Tiers:</SerifP>
          <ul className={`${serifBody} mt-2 list-disc space-y-2 pl-8`}>
            <li>Email and phone support</li>
            <li>Priority response time: 12 hours</li>
            <li>Escalation to designated account manager</li>
          </ul>
          <div className="mt-6">
            <MonoLabel>2. Reporting Services</MonoLabel>
          </div>
          <SerifP className="mt-2">2.1 Foundation and Advanced Tiers:</SerifP>
          <ul className={`${serifBody} mt-2 list-disc space-y-2 pl-8`}>
            <li>Quarterly Fault Line Reports</li>
            <li>High-level trend analysis</li>
          </ul>
          <SerifP className="mt-4">2.2 Dedicated and Sovereign Tiers:</SerifP>
          <ul className={`${serifBody} mt-2 list-disc space-y-2 pl-8`}>
            <li>Monthly Fault Line Reports</li>
            <li>Detailed breakdowns and granular analysis</li>
          </ul>
          <SerifP className="mt-4">
            3. Right to Modify. CIVITAS reserves the right to modify its support methods, channels, or reporting frequencies as its
            services evolve, provided such modifications do not materially degrade the overall service level commitments for the
            applicable tier.
          </SerifP>
          <SerifP className="mt-4">
            4. Incorporation of MSA. This SLA is subject to all applicable terms and conditions of the MSA. In the event of a
            conflict between this SLA and the MSA, the terms of the MSA shall govern.
          </SerifP>
          <SerifP className="mt-6">
            By executing this Service Level Addendum, Client agrees to be bound by the terms of the MSA and any applicable Service
            Level Addendum.
          </SerifP>
        </section>
      </div>

      <p className="mt-12 border-t border-black pt-8 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-600">
        Exhibit compilation — Master Agreement, Service Schedules A–B, Service Level Addendum (October 2026)
      </p>
    </>
  );

  return omitOuterShell ? body : <PrintShell>{body}</PrintShell>;
}
