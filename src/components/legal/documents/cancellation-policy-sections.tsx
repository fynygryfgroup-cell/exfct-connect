import type { ReactNode } from "react";

export type CancellationPrimitives = {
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

export function CancellationPolicySections(props: { primitives: CancellationPrimitives }): JSX.Element {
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
        <DocTitle>Return &amp; Cancellation Policy</DocTitle>
        <LastUpdatedLine />
      </header>

      <RadicalWrap>
        <RadicalH2>In the spirit of radical transparency</RadicalH2>
        <DocP>
          This guide translates our Cancellation Policy into plain English. Because we provision heavy computational
          infrastructure, standard e-commerce return rules do not apply to our core products.
        </DocP>
        <DocP>
          <Strong>YOUR CORE PROTECTIONS:</Strong>
        </DocP>
        <div className="space-y-5">
          <div className="space-y-2">
            <DocP>
              <Strong>1. COMPUTE IS FINAL SALE:</Strong>
            </DocP>
            <DocP>
              <PlainEm>Plain English:</PlainEm> Because provisioning a Sovereign Vault requires massive,
              non-recoverable computational resources and cryptographic locking, Vault provisioning fees are non-refundable once
              the Vault is built.
            </DocP>
          </div>
          <div className="space-y-2">
            <DocP>
              <Strong>2. STANDARD SAAS CANCELLATION:</Strong>
            </DocP>
            <DocP>
              <PlainEm>Plain English:</PlainEm> If you are on a standard monthly SaaS tier, you can cancel at any
              time through your portal, and you simply won&apos;t be billed for the next month.
            </DocP>
          </div>
          <div className="space-y-2">
            <DocP>
              <Strong>3. HARDWARE RETURNS:</Strong>
            </DocP>
            <DocP>
              <PlainEm>Plain English:</PlainEm> If we shipped you physical hardware, you can return it within 30
              days, subject to a 15% restocking fee, provided you haven&apos;t &quot;jailbroken&quot; or tampered with the device.
            </DocP>
          </div>
        </div>
      </RadicalWrap>

      <section className="mt-10 space-y-4">
        <LeadH2>Critical enterprise distinction: MSA supremacy</LeadH2>
        <DocP>
          <Strong>Please Note:</Strong> This Cancellation Policy applies strictly to general software-as-a-service (SaaS)
          subscriptions, physical hardware (if applicable), and public interactions managed through the EXFCT Connect
          portal.
        </DocP>
        <DocP>
          For Enterprise, Mid-Market, and Sovereign-tier clients, the cancellation, termination, and data-extraction
          procedures for the EXFCT Substrate (The Forge and The VLT) are strictly governed by your{" "}
          <Strong>Master Services Agreement (MSA)</Strong>. Due to the mathematically immutable nature of dual-master
          encrypted cryptographic logs, Vault provisioning fees are generally non-refundable once the Vault architecture has
          been successfully instantiated. In the event of any conflict between this public policy and your executed MSA,
          the MSA shall strictly control.
        </DocP>
      </section>

      <Hr />

      <section className="space-y-4">
        <DocP>
          Thank you for utilizing <Strong>CIVITAS GROUP LLC</Strong> (doing business as <Strong>EXFCT</Strong>). We hope you are
          satisfied with your enterprise infrastructure. Please review below for more information on our cancellation and
          return policies.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>1. SUBSCRIPTION CANCELLATIONS</SectionH2>
        <DocP>
          You can cancel your standard monthly or annual SaaS subscription at any time by logging into your EXFCT Connect
          account. Your cancellation will take effect at the end of the current paid billing term.
        </DocP>
        <DocP>
          If you are unsatisfied with our Services, please email us at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">
            <Strong>legal@fynygryfgroup.com</Strong>
          </a>
          .
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>2. DIGITAL GOODS &amp; COMPUTE-TIME (FINAL SALE)</SectionH2>
        <DocP>
          Due to the intensive computational resources required to provision sovereign architecture, the following items and
          services are designated as <Strong>&quot;Final Sale&quot;</Strong> and are strictly ineligible for return, refund,
          or exchange:
        </DocP>
        <ul className="list-disc space-y-2 pl-6">
          <li>SaaS subscription access (once the billing cycle has initiated).</li>
          <li>Digital downloads and local-first AI models.</li>
          <li>Compute-time allocations and API usage metrics (upon activation or access).</li>
          <li>
            Custom legal/architectural deliverables (e.g., custom evaluation matrices, custom hardware arrays).
          </li>
        </ul>
        <ItalicLead><Strong>Legal Reference:</Strong> As per applicable commercial law governing the provision of custom computational
          goods and bespoke compliance infrastructure, refunds cannot be honored for non-recoverable compute expenditure.</ItalicLead>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>3. HARDWARE RETURNS (IF APPLICABLE)</SectionH2>
        <DocP>
          For any physical components or peripheral devices provisioned by the FYNYGRYF GROUP ecosystem, returns must be
          initiated within <Strong>thirty (30) days</Strong> of the purchase date. All returned hardware items must be in new
          and unused condition, with all original tags, labels, and packaging intact.
        </DocP>
        <DocP>
          <Strong>Hardware Specifics:</Strong>
        </DocP>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            <Strong>Restocking Fee:</Strong> All eligible hardware returns are subject to a <Strong>15% restocking fee</Strong>
            .
          </li>
          <li>
            <Strong>Sovereign Data Exclusion:</Strong> Hardware returns do not include the refund or credit of
            locally-trained AI weights or sovereign data stored within the device&apos;s encrypted &apos;black box&apos;
            layer. You are solely responsible for ensuring your data is extracted prior to hardware return.
          </li>
          <li>
            <Strong>FTC Compliance &amp; Jailbreaking:</Strong> We reserve the right to deny returns for items showing any
            signs of &quot;jailbreaking,&quot; unauthorized hardware modification, or violations of our Acceptable Use Policy
            (AUP).
          </li>
        </ul>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>4. RETURN PROCESS</SectionH2>
        <DocP>
          To return an eligible physical item, please email customer service at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">
            <Strong>legal@fynygryfgroup.com</Strong>
          </a>{" "}
          to obtain a Return Merchandise Authorization (RMA) number. Returns will not be accepted without an RMA.
        </DocP>
        <DocP>
          After receiving an RMA number, place the item securely in its original packaging along with your{" "}
          <Strong>Proof of Purchase and Return Form</Strong>, and mail your return to the following address:
        </DocP>
        <AddressBlock><p className="font-semibold text-bone">CIVITAS GROUP LLC</p>
          <p>Attn: Returns (RMA #_____)</p>
          <p>1501 Tulane St</p>
          <p>Houston, TX 77008</p>
          <p>United States</p></AddressBlock>
        <DocP>
          Please note, you will be responsible for all return shipping charges. We strongly recommend that you use a
          trackable method to mail your return.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>5. REFUND PROCESSING</SectionH2>
        <DocP>
          After receiving your return and inspecting the condition of your item, we will process your return or exchange.
          Please allow at least <Strong>fourteen (14) days</Strong> from the receipt of your item to process your return or
          exchange. Refunds may take 1-2 billing cycles to appear on your credit card or bank statement, depending on your
          financial institution. We will notify you by email when your return has been processed.
        </DocP>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>6. EU &amp; UK CONSUMER RIGHTS</SectionH2>
        <DocP>
          If you are a consumer based in the European Union or the United Kingdom, you possess statutory rights regarding
          the cancellation of online purchases. If you wish to cancel an order, return physical goods, or report damaged
          goods in accordance with your statutory rights, please contact our Data Protection Officer directly at{" "}
          <a className={linkClass} href="mailto:legal@fynygryfgroup.com">
            <Strong>legal@fynygryfgroup.com</Strong>
          </a>{" "}
          for immediate accommodation.
        </DocP>
        <ItalicLead>(Note: B2B/Enterprise contracts are exempt from standard consumer cooling-off periods).</ItalicLead>
      </section>

      <section className="mt-12 space-y-4">
        <SectionH2>7. CONTACT US</SectionH2>
        <DocP>If you have any questions concerning our return or cancellation policy, please contact us at:</DocP>
        <AddressBlock><p className="font-semibold text-bone">CIVITAS GROUP LLC</p>
          <p>
            Phone:{" "}
            <a className={linkClass} href="tel:+17205466367">
              <Strong>(+1) 720-546-6367</Strong>
            </a>
          </p>
          <p>
            Email:{" "}
            <a className={linkClass} href="mailto:legal@fynygryfgroup.com">legal@fynygryfgroup.com</a>
          </p></AddressBlock>
      </section>
    </>
  );
}
