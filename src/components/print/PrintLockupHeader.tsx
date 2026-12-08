export function PrintLockupHeader(): JSX.Element {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b border-black pb-3">
      <div>
        <p className="font-mono text-[22pt] font-bold uppercase tracking-[0.08em] text-black">EXFCT</p>
        <p className="mt-1 font-mono text-[8pt] uppercase tracking-[0.14em] text-black">
          Cryptographic Records | CIVITAS GROUP LLC
        </p>
      </div>
      <div className="text-right font-mono text-[8pt] uppercase leading-snug tracking-wide text-black">
        <p>1501 Tulane Street</p>
        <p>Houston, TX 77008</p>
        <p>legal@fynygryfgroup.com</p>
      </div>
    </header>
  );
}
