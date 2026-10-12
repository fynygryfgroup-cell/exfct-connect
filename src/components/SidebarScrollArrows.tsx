"use client";

type Props = {
  direction: "up" | "down";
  className?: string;
  onClick: () => void;
};

function ChevronIcon(props: { direction: "up" | "down" }): JSX.Element {
  const path = props.direction === "up" ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6";
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3 w-3"
      aria-hidden
    >
      <path d={path} />
    </svg>
  );
}

export function SidebarScrollArrow(props: Props): JSX.Element {
  return (
    <button
      type="button"
      aria-label={props.direction === "up" ? "Scroll navigation up" : "Scroll navigation down"}
      className={`absolute right-1 z-10 text-[#C9A227] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold ${props.className ?? ""}`}
      onClick={props.onClick}
    >
      <ChevronIcon direction={props.direction} />
    </button>
  );
}
