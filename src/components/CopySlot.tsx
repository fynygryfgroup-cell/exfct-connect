type CopySlotProps = {
  label: string;
  size?: "large" | "default" | "compact";
};

export function CopySlot(props: CopySlotProps): JSX.Element {
  const heightClass =
    props.size === "large" ? "min-h-56" : props.size === "compact" ? "min-h-28" : "min-h-40";

  return (
    <div
      className={`${heightClass} flex items-center border border-dashed border-accent-slate/70 px-6 py-5`}
      aria-label={props.label}
    >
      <p className="font-mono text-xs uppercase tracking-institutional text-accent-slate">
        {props.label}
      </p>
    </div>
  );
}
