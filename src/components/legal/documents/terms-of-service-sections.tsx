import type { ReactNode } from "react";

export type TermsPrimitives = {
  DocTitle: (props: { children: ReactNode }) => JSX.Element;
  LastUpdatedLine: () => JSX.Element;
  RadicalWrap: (props: { children: ReactNode }) => JSX.Element;
  RadicalH2: (props: { children: ReactNode }) => JSX.Element;
  LeadH2: (props: { children: ReactNode }) => JSX.Element;
  SectionH2: (props: { children: ReactNode }) => JSX.Element;
  ItalicLead: (props: { children: ReactNode }) => JSX.Element;
  PlainEm: (props: { children: ReactNode }) => JSX.Element;
  AddressBlock: (props: { children: ReactNode }) => JSX.Element;
  DocP: (props: { children: ReactNode }) => JSX.Element;
  Strong: (props: { children: ReactNode }) => JSX.Element;
  Hr: () => JSX.Element;
  linkClass: string;
};

export function TermsOfServiceSections(props: { primitives: TermsPrimitives }): JSX.Element {
  const {
    DocTitle,
    LastUpdatedLine,
    RadicalWrap,
    RadicalH2,
    LeadH2,
    SectionH2,
    ItalicLead,
    PlainEm,
    AddressBlock,
    DocP,
    Strong,
    Hr,
    linkClass,
  } = props.primitives;

  return (
    <>
<header className="space-y-4">
        <DocTitle>Terms of Service</DocTitle>
        <LastUpdatedLine />
      </header>

      <RadicalWrap>
        <RadicalH2>In the spirit of radical transparency</RadicalH2>
        <DocP>
          This guide translates our Terms of Service into plain English. It clarifies the relationship between our public
          website terms and your Enterprise Master Services Agreement (MSA).
        </DocP>
        <DocP>
          <Strong>YOUR CORE PROTECTIONS:</Strong>
        </DocP>
        <div className="space-y-5">
          <div className="space-y-2">
            <DocP>
              <Strong>1. MSA SUPREMACY:</Strong>
            </DocP>
            <DocP>
              <PlainEm>Plain English:</PlainEm> These public terms only apply if you are casually browsing our
              site or using a basic portal. If you sign an Enterprise MSA with us, your MSA completely overrides this document.
            </DocP>
          </div>
          <div className="space-y-2">
            <DocP>
              <Strong>2. EXPERIMENTAL VS. DETERMINISTIC:</Strong>
            </DocP>
            <DocP>
              <PlainEm>Plain English:</PlainEm> Any AI advice or outputs generated on our{" "}
              <PlainEm>public</PlainEm> website are for experimental/informational use and we don&apos;t accept
              liability for them. Conversely, the deterministic cryptographic logs secured within your enterprise Vault are
              backed by the strict SLA in your MSA.
            </DocP>
          </div>
          <div className="space-y-2">
            <DocP>
              <Strong>3. PROHIBITED ACTIONS:</Strong>
            </DocP>
            <DocP>
              <PlainEm>Plain English:</PlainEm> Do not try to reverse-engineer our code, hack our ecosystem, or
              use our infrastructure to host illegal content.
            </DocP>
          </div>
        </div>
      </RadicalWrap>

      <section className="mt-10 space-y-4">
        <LeadH2>Critical enterprise distinction: MSA supremacy and scope of terms</LeadH2>
        <DocP>
          <Strong>Please Note:</Strong> These Terms of Service (the &quot;Legal Terms&quot;) apply strictly to your access
          and use of the public-facing EXFCT marketing website (exfct.com), Agile Onboarding portals (EXFCT Connect),
          and general public interactions with our web presence.
        </DocP>
        <DocP>
          For Enterprise, Mid-Market, and Sovereign-tier clients utilizing the EXFCT compliance substrate, all payload
          evaluations, cryptographic logs, telemetry, and uptime guarantees processed through <Strong>The Forge</Strong>{" "}
          and secured within <Strong>The VLT (Vault)</Strong> are strictly and exclusively governed by your executed{" "}
          <Strong>Master Services Agreement (MSA)</Strong> and Data Processing Addendum. In the event of any conflict
          between these public website Legal Terms and your fully executed MSA, the terms of the MSA shall strictly
          control.
        </DocP>
      </section>

      <Hr />

      <section className="space-y-4">
        <DocP>
          We are <Strong>CIVITAS GROUP LLC</Strong>, doing business as <Strong>EXFCT</Strong> (&quot;Company,&quot;
          &quot;we,&quot; &quot;us,&quot; &quot;our&quot;), a company registered in Texas, United States at 1501 Tulane
          St, Houston, TX 77008. CIVITAS GROUP LLC is a dedicated infrastructure and compliance entity operating within the
          broader FYNYGRYF GROUP LLC digital ecosystem.
        </DocP>
        <DocP>
          We operate the website exfct.com (the &quot;Site&quot;), the EXFCT Connect portal, as well as any other related
          public products and services that refer or link to these Legal Terms (collectively, the &quot;Services&quot;).
        </DocP>
        <DocP>
          You can contact us by phone at{" "}
          <a className={linkClass} href="tel:+17205466367">
            <Strong>(+1) 720-546-6367</Strong>
          </a>
          , email at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">
            <Strong>legal@fynygryfgroup.com</Strong>
          </a>
          , or by mail to 1501 Tulane St, Houston, TX 77008, United States.
        </DocP>
        <DocP>
          These Legal Terms constitute a legally binding agreement made between you, whether personally or on behalf of
          an entity (&quot;you&quot;), and CIVITAS GROUP LLC, concerning your access to and use of the Services. You agree that
          by accessing the Services, you have read, understood, and agreed to be bound by all of these Legal Terms. IF
          YOU DO NOT AGREE WITH ALL OF THESE LEGAL TERMS, THEN YOU ARE EXPRESSLY PROHIBITED FROM USING THE PUBLIC
          SERVICES AND YOU MUST DISCONTINUE USE IMMEDIATELY.
        </DocP>
        <DocP>
          The Services are intended for users who are at least 18 years old. Persons under the age of 18 are not
          permitted to use or register for the Services.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>Table of contents</SectionH2>
        <ol className="list-decimal space-y-1 pl-6">
          <li>OUR SERVICES</li>
          <li>INTELLECTUAL PROPERTY RIGHTS</li>
          <li>USER REPRESENTATIONS</li>
          <li>USER REGISTRATION</li>
          <li>PRODUCTS</li>
          <li>PURCHASES AND PAYMENT</li>
          <li>SUBSCRIPTIONS</li>
          <li>RETURN/CANCELLATION POLICY</li>
          <li>SOFTWARE</li>
          <li>PROHIBITED ACTIVITIES</li>
          <li>USER GENERATED CONTRIBUTIONS</li>
          <li>CONTRIBUTION LICENSE</li>
          <li>GUIDELINES FOR REVIEWS</li>
          <li>MOBILE APPLICATION LICENSE</li>
          <li>SOCIAL MEDIA</li>
          <li>THIRD-PARTY WEBSITES AND CONTENT</li>
          <li>SERVICES MANAGEMENT</li>
          <li>PRIVACY POLICY</li>
          <li>COPYRIGHT INFRINGEMENTS</li>
          <li>TERM AND TERMINATION</li>
          <li>MODIFICATIONS AND INTERRUPTIONS</li>
          <li>GOVERNING LAW</li>
          <li>DISPUTE RESOLUTION</li>
          <li>CORRECTIONS</li>
          <li>DISCLAIMER</li>
          <li>LIMITATIONS OF LIABILITY</li>
          <li>INDEMNIFICATION</li>
          <li>USER DATA</li>
          <li>ELECTRONIC COMMUNICATIONS, TRANSACTIONS, AND SIGNATURES</li>
          <li>SMS TEXT MESSAGING</li>
          <li>CALIFORNIA USERS AND RESIDENTS</li>
          <li>MISCELLANEOUS</li>
          <li>SOVEREIGN ECOSYSTEM ARCHITECTURE AND THE EXFCT ISOLATION PROTOCOL</li>
          <li>CONTACT US</li>
        </ol>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>1. OUR SERVICES</SectionH2>
        <DocP>
          The information provided when using the Services is not intended for distribution to or use by any person or
          entity in any jurisdiction or country where such distribution or use would be contrary to law or regulation.
        </DocP>
        <DocP>
          <Strong>Public Infrastructure and Ecosystem Disclaimer:</Strong> The public-facing components of the FYNYGRYF
          GROUP Ecosystem, including public artificial intelligence models and general web interfaces, may process complex
          data and provide simulated outputs. You acknowledge and agree that any public outputs generated outside of a
          contracted Sovereign Vault deployment are provided for informational and experimental purposes only. CIVITAS GROUP LLC
          does not provide certified legal, medical, or financial counsel. We expressly disclaim liability for any errors,
          hallucinations, or inaccuracies generated by public or beta systems.{" "}
          <PlainEm>
            (Note: This disclaimer does not override the deterministic cryptographic ledger guarantees specifically
            established within an enterprise MSA).
          </PlainEm>
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>2. INTELLECTUAL PROPERTY RIGHTS</SectionH2>
        <DocP>
          We are the owner or the licensee of all intellectual property rights in our Services, including all source code,
          databases, functionality, software, website designs, text, photographs, and graphics in the Services
          (collectively, the &quot;Content&quot;), as well as the trademarks, service marks, and logos contained therein
          (the &quot;Marks&quot;). Except as set out in this section or your MSA, no part of the Services and no Content
          or Marks may be copied, reproduced, reverse-engineered, republished, translated, or distributed for any
          commercial purpose whatsoever without our express prior written permission.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>3. USER REPRESENTATIONS</SectionH2>
        <DocP>
          By using the Services, you represent and warrant that: (1) all registration information you submit will be true,
          accurate, current, and complete; (2) you will maintain the accuracy of such information; (3) you have the legal
          capacity to comply with these Legal Terms; (4) you are not a minor; (5) you will not access the Services through
          unauthorized automated or non-human means; and (6) your use of the Services will not violate any applicable law
          or regulation.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>4. USER REGISTRATION</SectionH2>
        <DocP>
          You may be required to register via EXFCT Connect to use the Services. You agree to keep your password/API keys
          confidential and will be responsible for all use of your account.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>5. PRODUCTS</SectionH2>
        <DocP>
          We reserve the right to discontinue any public products or SaaS tiers at any time for any reason. Prices for all
          public products are subject to change.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>6. PURCHASES AND PAYMENT</SectionH2>
        <DocP>
          For standard SaaS subscriptions and portal access, we accept major credit cards (Visa, Mastercard, American
          Express, Discover), PayPal, Apple Pay, Google Pay, and Cryptocurrency. You agree to provide current, complete,
          and accurate purchase and account information for all purchases made via the Services.
        </DocP>
        <ItalicLead>Note: Sovereign Tier and Vanguard Cohort enterprise contracts are initiated via direct institutional wire transfer
          and are governed by specialized B2B invoicing protocols.</ItalicLead>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>7. SUBSCRIPTIONS</SectionH2>
        <DocP>
          Your subscription will continue and automatically renew unless canceled. You can cancel your subscription at any
          time by logging into your account. We may, from time to time, make changes to the subscription fee and will
          communicate any price changes to you in accordance with applicable law.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>8. RETURN/CANCELLATION POLICY</SectionH2>
        <DocP>
          Please review our{" "}
          <a className={linkClass} href="/legal/cancellation">
            <Strong>Cancellation Policy</Strong>
          </a>{" "}
          prior to making any purchases. Due to the immutable, cryptographic nature of the EXFCT infrastructure,
          infrastructure provisioning fees are generally non-refundable once the Vault has been mathematically
          instantiated.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>9. SOFTWARE</SectionH2>
        <DocP>
          We may include software for use in connection with our Services. If such software is accompanied by an end user
          license agreement (&quot;EULA&quot;) or MSA, the terms of that agreement will govern your use. Any public-facing
          software not covered by an MSA is provided &quot;AS IS&quot; without warranty of any kind.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>10. PROHIBITED ACTIVITIES</SectionH2>
        <DocP>
          You may not access or use the Services for any purpose other than that for which we make the Services available.
          As a user of the Services, you agree not to:
        </DocP>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            Reverse engineer, decompile, disassemble, or otherwise attempt to derive the source code, underlying ideas,
            algorithms, or structure of any part of the Services, including NOVTN-OS, The Forge, The VLT, or the EXFCT
            Engine.
          </li>
          <li>
            Attempt to bypass, exploit, or disrupt the sovereign infrastructure, AES-256-GCM dual-master encryption,
            cryptographic hashing mechanisms, or &quot;black-box&quot; security protocols of the EXFCT ecosystem.
          </li>
          <li>Circumvent, disable, or otherwise interfere with security-related features of the Services.</li>
          <li>Trick, defraud, or mislead us and other users.</li>
          <li>Upload or transmit viruses, Trojan horses, or other malicious material.</li>
          <li>
            Deploy unauthorized automated scripts, bots, or scrapers against the Services, except as explicitly permitted
            by our official API documentation.
          </li>
        </ul>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>11. USER GENERATED CONTRIBUTIONS</SectionH2>
        <DocP>
          The public Services may invite you to contribute content. Any Contributions you transmit may be treated as
          non-confidential and non-proprietary. You are solely responsible for your Contributions to the Services and
          agree to exonerate us from any responsibility regarding them.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>12. CONTRIBUTION LICENSE</SectionH2>
        <DocP>
          By posting Contributions to the public Services, you automatically grant us an unrestricted, worldwide right and
          license to use, copy, reproduce, and distribute such Contributions.{" "}
          <PlainEm>
            (This does not apply to encrypted telemetry or payloads routed into The Forge, which are strictly owned by the
            Client per the MSA).
          </PlainEm>
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>13. GUIDELINES FOR REVIEWS</SectionH2>
        <DocP>
          We may provide areas on the Services to leave reviews. We may accept, reject, or remove reviews in our sole
          discretion.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>14. MOBILE APPLICATION LICENSE</SectionH2>
        <DocP>
          If you access the Services via a mobile application, we grant you a revocable, non-exclusive, non-transferable,
          limited right to install and use the App strictly in accordance with these Legal Terms.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>15. SOCIAL MEDIA</SectionH2>
        <DocP>
          If you link your public account with online third-party accounts, we may access certain Social Network Content.
          Your relationship with third-party service providers is governed solely by your agreements with them.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>16. THIRD-PARTY WEBSITES AND CONTENT</SectionH2>
        <DocP>
          The Services may contain links to Third-Party Websites. We are not responsible for any Third-Party Websites
          accessed through the Services.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>17. SERVICES MANAGEMENT</SectionH2>
        <DocP>
          We reserve the right to monitor the public Services for violations of these Legal Terms and take appropriate
          legal action against anyone who violates the law or these terms.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>18. PRIVACY POLICY</SectionH2>
        <DocP>
          We care about data privacy and security. Please review our{" "}
          <a className={linkClass} href="/legal/privacy">
            <Strong>Privacy Policy</Strong>
          </a>
          . By using the Services, you agree to be bound by our Privacy Policy, which is incorporated into these Legal
          Terms.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>19. COPYRIGHT INFRINGEMENTS</SectionH2>
        <DocP>
          If you believe that any material available on or through the Services infringes upon any copyright you own, please
          notify us immediately at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">legal@fynygryfgroup.com</a>.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>20. TERM AND TERMINATION</SectionH2>
        <DocP>
          These Legal Terms remain in full force while you use the Services. We reserve the right to deny access to the
          public Services to any person for any reason, including breach of these terms.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>21. MODIFICATIONS AND INTERRUPTIONS</SectionH2>
        <DocP>
          We reserve the right to change, modify, or remove the contents of the public Services at any time. We cannot
          guarantee the Services will be available at all times.{" "}
          <PlainEm>
            (Note: SLA uptime guarantees for Enterprise infrastructure are governed exclusively by the MSA).
          </PlainEm>
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>22. GOVERNING LAW</SectionH2>
        <DocP>
          These Legal Terms and your use of the Services are governed by and construed in accordance with the laws of the
          State of Texas, without regard to its conflict of law principles.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>23. DISPUTE RESOLUTION</SectionH2>
        <DocP>
          <Strong>Informal Negotiations:</Strong> The Parties agree to first attempt to negotiate any Dispute informally
          for at least thirty (30) days before initiating arbitration.
        </DocP>
        <DocP>
          <Strong>Binding Arbitration:</Strong> If unable to resolve a Dispute informally, the Dispute will be finally and
          exclusively resolved by binding arbitration under the Commercial Arbitration Rules of the American Arbitration
          Association (&quot;AAA&quot;) taking place in Harris County, Texas. YOU UNDERSTAND THAT WITHOUT THIS PROVISION,
          YOU WOULD HAVE THE RIGHT TO SUE IN COURT AND HAVE A JURY TRIAL.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>24. CORRECTIONS</SectionH2>
        <DocP>
          There may be information on the public Services that contains typographical errors or inaccuracies. We reserve
          the right to correct any errors at any time.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>25. DISCLAIMER</SectionH2>
        <DocP>
          EXCEPT AS EXPRESSLY WARRANTED IN AN APPLICABLE MASTER SERVICES AGREEMENT, THE PUBLIC SERVICES ARE PROVIDED ON AN
          AS-IS AND AS-AVAILABLE BASIS. YOU AGREE THAT YOUR USE OF THE SERVICES WILL BE AT YOUR SOLE RISK. WE DISCLAIM ALL
          WARRANTIES, EXPRESS OR IMPLIED, IN CONNECTION WITH THE PUBLIC SERVICES, INCLUDING THE IMPLIED WARRANTIES OF
          MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>26. LIMITATIONS OF LIABILITY</SectionH2>
        <DocP>
          EXCEPT AS EXPRESSLY WARRANTED IN AN APPLICABLE MASTER SERVICES AGREEMENT, IN NO EVENT WILL WE OR OUR DIRECTORS,
          EMPLOYEES, OR AGENTS BE LIABLE TO YOU OR ANY THIRD PARTY FOR ANY DIRECT, INDIRECT, CONSEQUENTIAL, OR PUNITIVE
          DAMAGES ARISING FROM YOUR USE OF THE PUBLIC SERVICES. OUR PUBLIC LIABILITY WILL AT ALL TIMES BE LIMITED TO THE
          LESSER OF THE AMOUNT PAID, IF ANY, BY YOU TO US DURING THE SIX (6) MONTH PERIOD PRIOR TO ANY CAUSE OF ACTION
          ARISING OR $100.00 USD.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>27. INDEMNIFICATION</SectionH2>
        <DocP>
          You agree to defend, indemnify, and hold us harmless from and against any loss, damage, liability, claim, or
          demand made by any third party due to or arising out of your public Contributions, use of the public Services,
          or breach of these Legal Terms.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>28. USER DATA</SectionH2>
        <DocP>
          For public/marketing services, you are solely responsible for data you transmit. We shall have no liability to you
          for any loss or corruption of public data.{" "}
          <PlainEm>
            (Enterprise data resilience is mathematically managed across our 5-Tier Fanout Architecture as defined in the
            MSA).
          </PlainEm>
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>29. ELECTRONIC COMMUNICATIONS, TRANSACTIONS, AND SIGNATURES</SectionH2>
        <DocP>
          You consent to receive electronic communications, and you agree that all agreements, notices, disclosures, and
          other communications we provide to you electronically satisfy any legal requirement that such communication be in
          writing.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>30. SMS TEXT MESSAGING</SectionH2>
        <DocP>
          By opting into any EXFCT Alerts text messaging program, you expressly consent to receive text messages (SMS) to
          your mobile number. You may opt out by replying &quot;STOP.&quot; Message and data rates may apply.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>31. CALIFORNIA USERS AND RESIDENTS</SectionH2>
        <DocP>
          If any complaint with us is not satisfactorily resolved, you can contact the Complaint Assistance Unit of the
          Division of Consumer Services of the California Department of Consumer Affairs in writing at 1625 North Market
          Blvd., Suite N 112, Sacramento, California 95834 or by telephone at (800) 952-5210 or (916) 445-1254.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>32. MISCELLANEOUS</SectionH2>
        <DocP>
          These Legal Terms constitute the entire agreement and understanding between you and us regarding the
          public-facing Services. If any provision is determined to be unlawful, void, or unenforceable, that provision is
          deemed severable and does not affect the validity of remaining provisions.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>33. SOVEREIGN ECOSYSTEM ARCHITECTURE AND THE EXFCT ISOLATION PROTOCOL</SectionH2>
        <DocP>
          FYNYGRYF GROUP LLC operates a broader digital ecosystem. Data collected from general public interactions across
          the Site may be processed across proprietary infrastructure (e.g., Cloudflare Workers, D1 databases) to provide
          integrated services across ecosystem entities (e.g., ROK Consulting, Symurgh Labs).
        </DocP>
        <DocP>
          <Strong>The EXFCT Isolation Protocol:</Strong> Notwithstanding the above, CIVITAS GROUP LLC explicitly isolates all
          EXFCT Enterprise and Community Substrate traffic. Telemetry, evaluations, parameters, API requests, and VLT
          storage logs generated by authenticated EXFCT clients utilizing The Forge are structurally partitioned. This
          highly sensitive compliance data is strictly governed by your MSA, is never shared with general ecosystem
          entities, and is mathematically shielded from internal data sharing or AI training protocols.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>34. CONTACT US</SectionH2>
        <DocP>In order to resolve a complaint regarding the Services or to receive further information, please contact us at:</DocP>
        <AddressBlock><p className="font-semibold text-bone">CIVITAS GROUP LLC</p>
          <p>1501 Tulane St</p>
          <p>Houston, TX 77008</p>
          <p>United States</p>
          <p className="mt-3">
            Phone:{" "}
            <a className={linkClass} href="tel:+17205466367">
              <Strong>(+1) 720-546-6367</Strong>
            </a>
          </p>
          <p>
            <a className={linkClass} href="mailto:legal@fynygryfgroup.com">legal@fynygryfgroup.com</a>
          </p></AddressBlock>
      </section>
    </>
  );
}
