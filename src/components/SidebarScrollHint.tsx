"use client";

export function SidebarScrollHint(): JSX.Element {
  return (
    <div
      className="pointer-events-none flex shrink-0 justify-center py-2 text-accent-slate/70"
      aria-hidden
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-shell-scroll-hint"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
}
