const serifBody =
  "font-[family-name:'Times_New_Roman',Times,serif] text-[15px] leading-relaxed text-black";

export type OrderFormProps = {
  /** ISO-ish timestamp placeholder shown in the execution ledger preview */
  ledgerTimestampPlaceholder?: string;
};

export function OrderForm(props: OrderFormProps): JSX.Element {
  const ledgerTs = props.ledgerTimestampPlaceholder ?? "[TIMESTAMP_PENDING_DIGITAL_BIND]";

  return (
    <div className="mx-auto max-w-4xl rounded-none border border-black bg-white p-12 text-black [&_a]:text-black [&_a]:underline">
      <header className="border-b border-black pb-6 font-mono">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-black">
          Cryptographic Records <span className="text-neutral-400">|</span> CIVITAS GROUP LLC
        </p>
        <h1 className="mt-8 text-lg font-semibold uppercase tracking-[0.12em] md:text-xl">RTFCT Substrate Order Form</h1>
      </header>

      <div className="mt-10 space-y-8">
        <div className={`${serifBody} space-y-4`}>
          <p>
            This Order Form (&quot;Order Form&quot;) is entered into as of [EFFECTIVE DATE] (the &quot;Effective Date&quot;) by
            and between CIVITAS GROUP LLC, a Delaware limited liability company (&quot;CIVITAS&quot;), and [CLIENT NAME], a [STATE]
            [ENTITY TYPE] (&quot;Client&quot;).
          </p>
          <p>
            This Order Form is governed by the terms of the CIVITAS GROUP LLC Master Services Agreement (version 2.6 or later)
            executed between the parties (the &quot;MSA&quot;). Capitalized terms used but not defined herein shall have the
            meanings ascribed to them in the MSA.
          </p>
        </div>

        <section className="space-y-4 font-mono">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em]">1. Subscription Details</h2>
          <div className={`${serifBody} space-y-3 border border-neutral-300 bg-neutral-50 p-4`}>
            <p className="font-semibold">1.1 Selected Tier (check one):</p>
            <ul className="list-none space-y-2">
              <li>☐ Foundation Substrate ($3,000 per month)</li>
              <li>☐ Advanced Substrate ($6,500 per month)</li>
              <li>☐ Dedicated Substrate ($15,000 per month)</li>
              <li>☐ Sovereign Vault ($250,000 per year)</li>
            </ul>
            <p className="pt-2">
              <span className="font-semibold">1.2 Billing Commencement Date:</span> [INSERT DATE]
            </p>
          </div>
        </section>

        <section className="space-y-4 font-mono">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em]">2. Organizational Matrix</h2>
          <div className={`${serifBody} space-y-6 border border-neutral-300 bg-neutral-50 p-4`}>
            <div>
              <p className="font-semibold">2.1 Signatory:</p>
              <p>Name: [INSERT NAME]</p>
              <p>Email: [INSERT EMAIL]</p>
            </div>
            <div>
              <p className="font-semibold">2.2 Technical Integrator/CISO:</p>
              <p>Name: [INSERT NAME]</p>
              <p>Email: [INSERT EMAIL]</p>
            </div>
            <div>
              <p className="font-semibold">2.3 Accounts Payable Lead:</p>
              <p>Name: [INSERT NAME]</p>
              <p>Email: [INSERT EMAIL]</p>
            </div>
          </div>
        </section>

        <div className={`${serifBody}`}>
          <p>
            By executing this Order Form, Client agrees to be bound by the terms of the MSA and any applicable Service Level
            Addendum.
          </p>
        </div>

        <section className="space-y-4 rounded-none border border-black bg-white p-6 font-mono">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-black">CIVITAS GROUP LLC</p>
          <div className="text-sm leading-relaxed text-black">
            <p>Signature: ___________________</p>
            <p>Name: ______________________</p>
            <p>Title: _______________________</p>
            <p>Date: _______________________</p>
          </div>
          <div className="mt-8 text-sm leading-relaxed text-black">
            <p className="font-semibold">[CLIENT NAME]</p>
            <p>Signature: ___________________</p>
            <p>Name: ______________________</p>
            <p>Title: _______________________</p>
            <p>Date: _______________________</p>
          </div>
        </section>

        <section className="space-y-3 font-mono">
          <h2 className="text-xs font-semibold uppercase tracking-[0.22em] text-neutral-800">[DIGITAL EXECUTION LEDGER]</h2>
          <pre className="overflow-x-auto rounded-none border border-zinc-300 bg-zinc-50 p-4 text-left text-sm leading-relaxed text-zinc-900 whitespace-pre-wrap">
            {`DOCUMENT_SERIES=RTFCT_ORDER_FORM
REVISION=v2.6 (October 2026)
BINDING_INSTRUMENT=CIVITAS_MSA_PLUS_ORDER_FORM
EXECUTION_VECTOR=CONNECT_DIGITAL_LEDGER (non-wet-sign posture)
RECORD_CLASS=CRYPTOGRAPHIC_INTAKE_STUB

–––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––
ledger_timestamp    ${ledgerTs}
ledger_entry_state  AWAITING_AUTHORIZED_COUNTERPARTY_ATTESTATION
integrity_manifest  SHA256-[NOT_BOUND_PRE_PRESENTATION]

routing_notes       Wet-ink counterpart signatures remain enforceable where elected.
                    This ledger preview does not constitute executed consent on its own.
–––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––`}
          </pre>
        </section>
      </div>

      <footer className="mt-12 border-t border-black pt-6 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-600">
        © CIVITAS GROUP LLC · RTFCT substrate procurement reference · Order Form v2.6
      </footer>
    </div>
  );
}
