import type { ReactNode } from "react";

export type PrivacyPrimitives = {
  DocTitle: (props: { children: ReactNode }) => JSX.Element;
  LastUpdatedLine: () => JSX.Element;
  RadicalWrap: (props: { children: ReactNode }) => JSX.Element;
  RadicalH2: (props: { children: ReactNode }) => JSX.Element;
  LeadH2: (props: { children: ReactNode }) => JSX.Element;
  SectionH2: (props: { children: ReactNode }) => JSX.Element;
  EmphasisH2: (props: { children: ReactNode }) => JSX.Element;
  ItalicLead: (props: { children: ReactNode }) => JSX.Element;
  PlainEm: (props: { children: ReactNode }) => JSX.Element;
  AddressBlock: (props: { children: ReactNode }) => JSX.Element;
  DocP: (props: { children: ReactNode }) => JSX.Element;
  Strong: (props: { children: ReactNode }) => JSX.Element;
  Hr: () => JSX.Element;
  UsResidentsTable: () => JSX.Element;
  linkClass: string;
};

export function PrivacyPolicySections(props: { primitives: PrivacyPrimitives }): JSX.Element {
  const {
    DocTitle,
    LastUpdatedLine,
    RadicalWrap,
    RadicalH2,
    LeadH2,
    SectionH2,
    EmphasisH2,
    ItalicLead,
    PlainEm,
    AddressBlock,
    DocP,
    Strong,
    Hr,
    UsResidentsTable,
    linkClass,
  } = props.primitives;

  return (
    <>
<header className="space-y-4">
        <DocTitle>Privacy Policy</DocTitle>
        <LastUpdatedLine />
      </header>

      <RadicalWrap>
        <RadicalH2>In the spirit of radical transparency</RadicalH2>
        <DocP>
          This guide translates our Privacy Policy into plain English. As a sovereign infrastructure provider, we draw a hard
          line between standard website data and your highly sensitive enterprise Vault data.
        </DocP>
        <DocP>
          <Strong>YOUR CORE PROTECTIONS:</Strong>
        </DocP>
        <div className="space-y-5">
          <div className="space-y-2">
            <DocP>
              <Strong>1. MARKETING VS. SUBSTRATE:</Strong>
            </DocP>
            <DocP>
              <PlainEm>Plain English:</PlainEm> If you browse our public website or fill out a contact form,
              we collect standard marketing data (like your email or IP address). However, data routed through your enterprise
              Vault (The VLT) is mathematically isolated.
            </DocP>
          </div>
          <div className="space-y-2">
            <DocP>
              <Strong>2. NO AI TRAINING ON VAULT DATA:</Strong>
            </DocP>
            <DocP>
              <PlainEm>Plain English:</PlainEm> We do not, and technically cannot, use your private enterprise
              logs or custom compliance matrices to train our AI models. Your Vault data remains yours.
            </DocP>
          </div>
          <div className="space-y-2">
            <DocP>
              <Strong>3. IMMUTABLE RETENTION:</Strong>
            </DocP>
            <DocP>
              <PlainEm>Plain English:</PlainEm> If you are a Sovereign Vault client, we cannot delete your
              compliance logs before your contracted retention period (e.g., 1,095 days) expires, because the system is
              designed to provide mathematically immutable proof for court.
            </DocP>
          </div>
        </div>
      </RadicalWrap>

      <section className="mt-10 space-y-4">
        <LeadH2>Critical enterprise distinction: MSA supremacy</LeadH2>
        <DocP>
          <Strong>Please Note:</Strong> This Privacy Policy applies strictly to interactions with our public-facing
          marketing website, Agile Onboarding portals, and general public inquiries.
        </DocP>
        <DocP>
          For Enterprise, Mid-Market, and Sovereign-tier clients utilizing the EXFCT compliance substrate, all payload
          evaluations, cryptographic logs, and telemetry processed through <Strong>The Forge</Strong> and secured within{" "}
          <Strong>The VLT (Vault)</Strong> are strictly governed by your <Strong>Master Services Agreement (MSA)</Strong>{" "}
          and Data Processing Addendum. Data secured within the EXFCT Substrate is Dual-Master encrypted,
          cryptographically sovereign, and{" "}
          <Strong>
            is mathematically isolated from all marketing ecosystems and never utilized for AI model training, profiling,
            or internal orchestration.
          </Strong>
        </DocP>
      </section>

      <Hr />

      <section className="space-y-4">
        <DocP>
          This Privacy Notice for <Strong>CIVITAS GROUP LLC</Strong> (doing business as <Strong>EXFCT</Strong>) (&quot;we,&quot;
          &quot;us,&quot; or &quot;our&quot;), describes how and why we might access, collect, store, use, and/or share
          (&quot;process&quot;) your personal information when you use our services (&quot;Services&quot;), including when
          you:
        </DocP>
        <ul className="list-disc space-y-2 pl-6">
          <li>Visit our website at exfct.com or any website of ours that links to this Privacy Notice.</li>
          <li>Access the EXFCT Connect Agile Onboarding portal.</li>
          <li>
            Engage with CIVITAS GROUP LLC, a dedicated compliance entity within the FYNYGRYF GROUP LLC ecosystem.
          </li>
          <li>Engage with us in other related ways, including any marketing or enterprise events.</li>
        </ul>
        <DocP>
          Questions or concerns? Reading this Privacy Notice will help you understand your privacy rights and choices.
          If you do not agree with our policies and practices, please do not use our Services. If you still have any
          questions or concerns, please contact us at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">
            <Strong>legal@fynygryfgroup.com</Strong>
          </a>
          .
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>Summary of key points</SectionH2>
        <ul className="list-disc space-y-3 pl-6">
          <li>
            <Strong>What personal information do we process?</Strong> We may process personal information depending on how
            you interact with us and the Services, the choices you make, and the products and features you use.
          </li>
          <li>
            <Strong>Do we process any sensitive personal information?</Strong> We may process sensitive personal
            information when necessary with your consent or as otherwise permitted by applicable law.
          </li>
          <li>
            <Strong>Do we collect any information from third parties?</Strong> We may collect limited data from public
            databases, marketing partners, and social media platforms.
          </li>
          <li>
            <Strong>How do we process your information?</Strong> We process your information to provide, improve, and
            administer our Services, communicate with you, for security and fraud prevention, and to comply with law.
          </li>
          <li>
            <Strong>In what situations and with which types of parties do we share personal information?</Strong> We may
            share information in specific situations and with specific categories of third parties (e.g., cloud hosting,
            analytics).
          </li>
          <li>
            <Strong>What are your rights?</Strong> Depending on your geographic location, you have certain rights regarding
            your personal information, including access, correction, and deletion.
          </li>
        </ul>
      </section>

      <Hr />

      <section className="space-y-4">
        <SectionH2>Table of contents</SectionH2>
        <ol className="list-decimal space-y-1 pl-6">
          <li>WHAT INFORMATION DO WE COLLECT?</li>
          <li>HOW DO WE PROCESS YOUR INFORMATION?</li>
          <li>WHEN AND WITH WHOM DO WE SHARE YOUR PERSONAL INFORMATION?</li>
          <li>DO WE USE COOKIES AND OTHER TRACKING TECHNOLOGIES?</li>
          <li>DO WE OFFER ARTIFICIAL INTELLIGENCE-BASED PRODUCTS?</li>
          <li>HOW DO WE HANDLE YOUR SOCIAL LOGINS?</li>
          <li>HOW LONG DO WE KEEP YOUR INFORMATION?</li>
          <li>HOW DO WE KEEP YOUR INFORMATION SAFE?</li>
          <li>DO WE COLLECT INFORMATION FROM MINORS?</li>
          <li>WHAT ARE YOUR PRIVACY RIGHTS?</li>
          <li>CONTROLS FOR DO-NOT-TRACK FEATURES</li>
          <li>DO UNITED STATES RESIDENTS HAVE SPECIFIC PRIVACY RIGHTS?</li>
          <li>DO OTHER REGIONS HAVE SPECIFIC PRIVACY RIGHTS?</li>
          <li>ECOSYSTEM DATA PROCESSING AND ARTIFICIAL INTELLIGENCE SOVEREIGNTY</li>
          <li>DO WE MAKE UPDATES TO THIS NOTICE?</li>
          <li>HOW CAN YOU CONTACT US ABOUT THIS NOTICE?</li>
          <li>HOW CAN YOU REVIEW, UPDATE, OR DELETE THE DATA WE COLLECT FROM YOU?</li>
        </ol>
      </section>

      <Hr />

      <section className="mt-12 space-y-6">
        <EmphasisH2>1. What information do we collect?</EmphasisH2>
        <div className="space-y-4">
          <DocP>
            <Strong>Personal information you disclose to us</Strong>
          </DocP>
          <ItalicLead><em>In Short: We collect personal information that you provide to us.</em></ItalicLead>
          <DocP>
            We collect personal information that you voluntarily provide to us when you register on the Services, express
            an interest in obtaining information about us or our products, or otherwise contact us. The personal
            information we collect may include the following:
          </DocP>
          <ul className="list-disc space-y-2 pl-6">
            <li>Names, email addresses, and contact preferences.</li>
            <li>Usernames and passwords (for portal access).</li>
            <li>Job titles, billing addresses, and business or company names.</li>
            <li>Phone numbers and mailing addresses.</li>
          </ul>
          <DocP>
            <Strong>Sensitive Information.</Strong> When necessary, with your consent or as otherwise permitted by
            applicable law, we may process specific categories of sensitive information (e.g., financial data, government
            identifiers) strictly for enterprise onboarding, KYC/AML verification, or compliance purposes.
          </DocP>
          <DocP>
            <Strong>Payment Data.</Strong> We may collect data necessary to process your payment if you choose to make
            purchases. All standard payment data is handled and stored by Stripe (privacy notice:{" "}
            <a className={linkClass} href="https://stripe.com/privacy" rel="noopener noreferrer" target="_blank">
              https://stripe.com/privacy
            </a>
            ). Institutional Sovereign Vault tiers are processed via direct bank wire transfers and governed by separate
            invoicing protocols.
          </DocP>
          <DocP>
            <Strong>Information automatically collected</Strong>
          </DocP>
          <ItalicLead><em>In Short: Some information — such as your Internet Protocol (IP) address and/or browser and device
              characteristics — is collected automatically when you visit our Services.</em></ItalicLead>
          <DocP>
            We automatically collect certain information when you visit, use, or navigate the Services. This information
            is primarily needed to maintain the security and operation of our Services, and for our internal analytics and
            reporting purposes:
          </DocP>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <Strong>Log and Usage Data:</Strong> IP address, device information, browser type, settings, and
              information about your activity on the public-facing Services.
            </li>
            <li>
              <Strong>Device Data:</Strong> Information about your computer, phone, tablet, or other device used to access
              the Services.
            </li>
            <li>
              <Strong>Location Data:</Strong> Imprecise geolocation data based on your IP address.
            </li>
            <li>
              <Strong>Ecosystem Interaction Data:</Strong> Information generated by user activity across public Fynygryf
              Group platforms to deliver, personalize, and improve the user experience.
            </li>
          </ul>
          <DocP>
            <Strong>Information collected from other sources</Strong>
          </DocP>
          <DocP>
            In order to enhance our ability to provide relevant marketing and services, we may obtain limited information
            about you from other sources, such as public databases, joint marketing partners, and data providers (e.g., job
            titles, intent data).
          </DocP>
        </div>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>2. How do we process your information?</EmphasisH2>
        <ItalicLead><em>In Short: We process your information to provide, improve, and administer our Services, communicate with you,
            for security and fraud prevention, and to comply with law.</em></ItalicLead>
        <DocP>
          We process your personal information for a variety of reasons, depending on how you interact with our
          Services, including:
        </DocP>
        <ul className="list-disc space-y-2 pl-6">
          <li>To facilitate account creation and authentication.</li>
          <li>To deliver and facilitate delivery of services to the user.</li>
          <li>To respond to user inquiries and offer high-level support.</li>
          <li>To send administrative information to you.</li>
          <li>To evaluate and improve our Services, products, marketing, and your experience.</li>
          <li>To comply with our legal obligations.</li>
          <li>
            <Strong>AI TRAINING DATA (PUBLIC SERVICES ONLY):</Strong> To optimize sovereign marketing models.{" "}
            <Strong>Exceptions:</Strong>{" "}
            <Strong>
              Under no circumstances are EXFCT client evidentiary logs, Forge telemetry, or VLT data utilized for AI model
              training.
            </Strong>
          </li>
        </ul>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>3. When and with whom do we share your personal information?</EmphasisH2>
        <ItalicLead><em>In Short: We may share information in specific situations and/or with specific categories of third parties.</em></ItalicLead>
        <DocP>
          <Strong>Vendors, Consultants, and Other Third-Party Service Providers.</Strong> We may share your data with
          third-party vendors who perform services for us (e.g., Cloud Computing Services, Data Storage Service Providers,
          Payment Processors, Analytics). They cannot do anything with your personal information unless we have instructed
          them to do it.
        </DocP>
        <DocP>
          <Strong>Business Transfers.</Strong> We may share or transfer your information in connection with, or during
          negotiations of, any merger, sale of company assets, financing, or acquisition.
        </DocP>
        <DocP>
          <Strong>Affiliates.</Strong> We may share your information with our affiliates (e.g., FYNYGRYF GROUP LLC, GRYFFON
          GROUP), in which case we will require those affiliates to honor this Privacy Notice.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>4. Do we use cookies and other tracking technologies?</EmphasisH2>
        <DocP>
          We may use cookies and similar tracking technologies (like web beacons and pixels) to gather information when you
          interact with our Services. Specific information about how we use such technologies and how you can refuse
          certain cookies is set out in our Cookie Notice. We may share your information with Google Analytics to track and
          analyze the public use of the Services.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>5. Do we offer artificial intelligence-based products?</EmphasisH2>
        <DocP>As part of the wider ecosystem, we offer products powered by AI.</DocP>
        <DocP>
          <Strong>Strict Carve-Out:</Strong> EXFCT operates as a forensic compliance substrate. The cryptographic logs,
          evaluation matrices, and telemetry routed into <Strong>The VLT</Strong> are strictly protected by Dual-Master
          encryption and are <Strong>excluded entirely</Strong> from being ingested, analyzed, or utilized by any AI model
          for the purposes of training, optimization, or profiling.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>6. How do we handle your social logins?</EmphasisH2>
        <DocP>
          If you choose to register or log in to our public Services using a social media account, we receive certain
          profile information about you from your social media provider. We use this information only for the purposes
          described in this Privacy Notice.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>7. How long do we keep your information?</EmphasisH2>
        <DocP>
          We keep your public/marketing information for as long as it is necessary for the purposes set out in this
          Privacy Notice, unless a longer retention period is required by law.
        </DocP>
        <DocP>
          <em>Note:</em> For Enterprise clients utilizing the EXFCT Substrate, evidentiary logs secured in The VLT are
          retained under strict, mathematically immutable 1,095-day schedules as dictated by the MSA and emerging statutory
          requirements (e.g., SB 24-205).
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>8. How do we keep your information safe?</EmphasisH2>
        <DocP>
          We have implemented appropriate and reasonable technical and organizational security measures designed to protect
          the security of any personal information we process. While public website interactions carry inherent internet
          risks, telemetry routed through the EXFCT Forge utilizes rigorous out-of-band evaluation and AES-256-GCM
          Dual-Master Key Protocol encryption to secure data at rest in The VLT.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>9. Do we collect information from minors?</EmphasisH2>
        <DocP>
          We do not knowingly collect, solicit data from, or market to children under 18 years of age. If you become aware
          of any data we may have collected from children under age 18, please contact us at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">legal@fynygryfgroup.com</a>.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>10. What are your privacy rights?</EmphasisH2>
        <DocP>
          You have the right to withdraw your consent to processing at any time. You can unsubscribe from our marketing
          communications at any time by clicking the unsubscribe link in our emails or contacting us directly at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">
            <Strong>legal@fynygryfgroup.com</Strong>
          </a>
          . Upon request to terminate your public account, we will deactivate or delete your account from our active
          databases.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>11. Controls for do-not-track features</EmphasisH2>
        <DocP>
          We do not currently respond to DNT browser signals because there is no uniform technology standard. However,{" "}
          <Strong>Global Privacy Control (GPC):</Strong> We recognize and honor Global Privacy Control (GPC) signals for
          our public sites, treating it as a valid request to opt out of the sale or sharing of your personal information for
          targeted advertising purposes under applicable state privacy laws.
        </DocP>
      </section>

      <section className="mt-12 space-y-6">
        <EmphasisH2>12. Do United States residents have specific privacy rights?</EmphasisH2>
        <ItalicLead><em>In Short: If you are a resident of California, Colorado, Texas, Utah, Virginia, or other states with enacted
            privacy legislation, you have specific rights regarding your personal information.</em></ItalicLead>
        <DocP>
          <Strong>Categories of Personal Information We Collect</Strong>
        </DocP>
        <DocP>We have collected the following categories of personal information in the past twelve (12) months:</DocP>
        <UsResidentsTable />
        <DocP>
          You have the right to request access, correction, and deletion of your personal data. You have the right to opt
          out of the processing of your data for targeted advertising. To exercise these rights, email us at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">
            <Strong>legal@fynygryfgroup.com</Strong>
          </a>
          .
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>13. Do other regions have specific privacy rights?</EmphasisH2>
        <DocP>
          <Strong>Australia and New Zealand:</Strong> We process your personal information under the obligations of
          Australia&apos;s Privacy Act 1988 and New Zealand&apos;s Privacy Act 2020. You have the right to request access
          to or correction of your personal information.
        </DocP>
        <DocP>
          <Strong>Republic of South Africa:</Strong> You have the right to request access to or correction of your personal
          information in accordance with POPIA.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>14. Ecosystem data processing and artificial intelligence sovereignty</EmphasisH2>
        <DocP>
          FYNYGRYF GROUP LLC operates a sovereign digital ecosystem. Data collected from public, marketing, and general
          ecosystem interactions may be securely processed across our proprietary infrastructure to optimize the
          ecosystem&apos;s internal AI systems (e.g., Digivisors).
        </DocP>
        <DocP>
          <Strong>THE EXFCT ISOLATION PROTOCOL:</Strong> By explicit architectural mandate, <Strong>CIVITAS GROUP LLC</Strong>{" "}
          isolates all EXFCT Enterprise and Community Substrate traffic from the wider ecosystem. Telemetry, parameters,
          API requests, and VLT storage logs generated by EXFCT clients are structurally partitioned. They are never
          ingested by Fynygryf Group ecosystem orchestrators and are mathematically shielded from internal AI training
          protocols.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>15. Do we make updates to this notice?</EmphasisH2>
        <DocP>
          We may update this Privacy Notice from time to time. The updated version will be indicated by an updated
          &quot;Revised&quot; date at the top of this document. We encourage you to review this Privacy Notice frequently.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>16. How can you contact us about this notice?</EmphasisH2>
        <DocP>
          If you have questions or comments about this notice, you may contact our Data Protection Officer (DPO) by email
          at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">
            <Strong>legal@fynygryfgroup.com</Strong>
          </a>
          , by phone at <a className={linkClass} href="tel:+17205466367">(720) 546-6367</a>, or by post at:
        </DocP>
        <AddressBlock><Strong>CIVITAS GROUP LLC</Strong>
          <br />
          Data Protection Officer
          <br />
          1501 Tulane St
          <br />
          Houston, TX 77008
          <br />
          United States</AddressBlock>
      </section>

      <section className="mt-12 space-y-4">
        <EmphasisH2>17. How can you review, update, or delete the data we collect from you?</EmphasisH2>
        <DocP>
          You have the right to request access to the personal information we collect from you, details about how we have
          processed it, correct inaccuracies, or delete your personal information. To request to review, update, or delete
          your personal information, please email{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">
            <Strong>legal@fynygryfgroup.com</Strong>
          </a>
          .
        </DocP>
      </section>
    </>
  );
}
