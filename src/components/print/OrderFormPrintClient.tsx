"use client";

import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import { PrintLegalArticle } from "@/components/print/PrintLegalArticle";

const INITIAL_LEDGER = `DOCUMENT-SERIES=EXFCT-ORDER-FORM
REVISION=v2.6 (October 2026)
BINDING_INSTRUMENT=CIVITAS_MSA_PLUS_ORDER_FORM
EXECUTION_VECTOR=MANUAL_HTML_TEMPLATE

ledger_timestamp    [CLICK GENERATE TXN HASH]
transaction_id      [PENDING — 16-char hex]
ledger_entry_state  AWAITING_MANUAL_ATTESTATION`;

function randomHex16(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    if (byte === undefined) continue;
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

export function OrderFormPrintClient(): JSX.Element {
  const [ledgerText, setLedgerText] = useState(INITIAL_LEDGER);

  const generateTxnHash = useCallback(() => {
    const ts = new Date().toISOString();
    const txn = randomHex16();
    setLedgerText(
      [
        "DOCUMENT-SERIES=EXFCT-ORDER-FORM",
        "REVISION=v2.6 (October 2026)",
        "BINDING_INSTRUMENT=CIVITAS_MSA_PLUS_ORDER_FORM",
        "EXECUTION_VECTOR=MANUAL_HTML_TEMPLATE",
        "",
        `ledger_timestamp    ${ts}`,
        `transaction_id      ${txn}`,
        "ledger_entry_state  STAGED_FOR_COUNTERPARTY_REVIEW",
        "",
        "integrity_manifest    SHA256-[LOCAL_STUB_NOT_LEGALLY_BINDING]",
        "routing_notes         Populate PDF via Cmd+P after manual wet-sign or institutional workflow.",
      ].join("\n"),
    );
  }, []);

  const fieldClass =
    "box-border border border-black bg-white px-1.5 py-1 font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] text-black print:border-black";

  return (
    <PrintLegalArticle
      footerMeta="© CIVITAS GROUP LLC · EXFCT substrate procurement · Order Form v2.6 · Manual PDF generation template"
      metaLine="EXFCT substrate order form · version 2.6 · october 2026"
    >
      <h1 className="font-mono text-[13pt] font-semibold uppercase tracking-[0.06em] text-black">
        EXFCT Substrate Order Form
      </h1>

      <p className="mt-4">
        This Order Form (&quot;Order Form&quot;) is entered into as of{" "}
        <input type="text" className={`${fieldClass} inline-block w-40 max-w-none print:w-40`} placeholder="[EFFECTIVE DATE]" /> (the
        &quot;Effective Date&quot;) by and between CIVITAS GROUP LLC, a Delaware limited liability company (&quot;CIVITAS&quot;), and{" "}
        <input type="text" className={`${fieldClass} mx-1 inline-block w-56 max-w-none`} placeholder="[CLIENT NAME]" /> , a{" "}
        <input type="text" className={`${fieldClass} mx-1 inline-block w-20 max-w-none`} placeholder="[STATE]" />{" "}
        <input type="text" className={`${fieldClass} mx-1 inline-block w-40 max-w-none`} placeholder="[ENTITY TYPE]" /> (
        &quot;Client&quot;).
      </p>
      <DocPBlock>
        This Order Form is governed by the terms of the CIVITAS GROUP LLC Master Services Agreement (version 2.6 or later) executed
        between the parties (the &quot;MSA&quot;). Capitalized terms used but not defined herein shall have the meanings ascribed to
        them in the MSA.
      </DocPBlock>

      <h2 className="mt-8 border-t border-black pt-4 font-mono text-[11pt] font-semibold uppercase tracking-[0.06em] text-black">
        1. Subscription Details
      </h2>
      <div className="mt-3 border border-black bg-neutral-50 p-3">
        <DocPBlock>
          <strong className="font-semibold text-black">1.1 Selected Tier (select one):</strong>
        </DocPBlock>
        <TierRow label="Foundation Substrate ($3,000 per month)" name="tier" value="foundation" />
        <TierRow label="Advanced Substrate ($6,500 per month)" name="tier" value="advanced" />
        <TierRow label="Dedicated Substrate ($15,000 per month)" name="tier" value="dedicated" />
        <TierRow label="Sovereign Vault ($250,000 per year)" name="tier" value="sovereign" />
        <DocPBlock className="mt-3">
          <strong className="font-semibold text-black">1.2 Billing Commencement Date:</strong>
        </DocPBlock>
        <label className="mt-1 block font-mono text-[8pt] uppercase tracking-wide text-black" htmlFor="billingStart">
          Date
        </label>
        <input id="billingStart" type="text" className={`${fieldClass} mt-1 max-w-md`} placeholder="[INSERT DATE]" />
      </div>

      <h2 className="mt-8 border-t border-black pt-4 font-mono text-[11pt] font-semibold uppercase tracking-[0.06em] text-black">
        2. Organizational Matrix
      </h2>
      <div className="mt-3 border border-black bg-neutral-50 p-3">
        <DocPBlock>
          <strong className="font-semibold text-black">2.1 Signatory</strong>
        </DocPBlock>
        <LabeledInput id="signatoryName" label="Name" className={fieldClass} />
        <LabeledInput id="signatoryEmail" label="Email" className={fieldClass} />
        <DocPBlock className="mt-4">
          <strong className="font-semibold text-black">2.2 Technical Integrator / CISO</strong>
        </DocPBlock>
        <LabeledInput id="cisoName" label="Name" className={fieldClass} />
        <LabeledInput id="cisoEmail" label="Email" className={fieldClass} />
        <DocPBlock className="mt-4">
          <strong className="font-semibold text-black">2.3 Accounts Payable Lead</strong>
        </DocPBlock>
        <LabeledInput id="apName" label="Name" className={fieldClass} />
        <LabeledInput id="apEmail" label="Email" className={fieldClass} />
      </div>

      <DocPBlock className="mt-6">
        By executing this Order Form, Client agrees to be bound by the terms of the MSA and any applicable Service Level Addendum.
      </DocPBlock>

      <div className="mt-6 border border-black p-3 font-mono text-[9pt] uppercase tracking-wide text-black">
        <p className="font-semibold text-black">CIVITAS GROUP LLC</p>
        <p>Signature: ___________________</p>
        <p>Name: ______________________</p>
        <p>Title: _______________________</p>
        <p>Date: _______________________</p>
        <p className="mt-3 font-semibold text-black">CLIENT (same legal name as above)</p>
        <p>Signature: ___________________</p>
        <p>Name: ______________________</p>
        <p>Title: _______________________</p>
        <p>Date: _______________________</p>
      </div>

      <p className="mt-8 font-mono text-[9pt] font-semibold uppercase tracking-[0.14em] text-black">[DIGITAL EXECUTION LEDGER]</p>
      <pre className="mt-1 whitespace-pre-wrap border border-black bg-zinc-100 p-3 font-mono text-[9pt] leading-snug text-black print:bg-zinc-100">
        {ledgerText}
      </pre>
      <button
        type="button"
        className="mt-3 border border-black bg-white px-3 py-2 font-mono text-[9pt] font-semibold uppercase tracking-[0.08em] text-black print:hidden hover:bg-neutral-100"
        onClick={generateTxnHash}
      >
        GENERATE TXN HASH
      </button>
    </PrintLegalArticle>
  );
}

function DocPBlock(props: { children: ReactNode; className?: string }): JSX.Element {
  return (
    <p className={`leading-relaxed font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] text-black ${props.className ?? ""}`}>
      {props.children}
    </p>
  );
}

function LabeledInput(props: { id: string; label: string; className: string }): JSX.Element {
  return (
    <>
      <label className="mt-2 block font-mono text-[8pt] uppercase tracking-wide text-black" htmlFor={props.id}>
        {props.label}
      </label>
      <input id={props.id} type="text" className={`${props.className} mt-1 max-w-md`} />
    </>
  );
}

function TierRow(props: { label: string; name: string; value: string }): JSX.Element {
  return (
    <div className="my-1 font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] text-black">
      <label className="flex cursor-pointer items-start gap-2">
        <input type="radio" name={props.name} value={props.value} className="mt-1 border border-black text-black" />
        <span>{props.label}</span>
      </label>
    </div>
  );
}
