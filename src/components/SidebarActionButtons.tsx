"use client";

import { useRouter } from "next/navigation";

export function SidebarActionButtons(): JSX.Element {
  const router = useRouter();

  const handleInitSubstrateClick = () => {
    // Wire to the first page of the Sales funnel
    router.push("/checkout/select");
  };

  return (
    <button
      onClick={handleInitSubstrateClick}
      className="w-full border-b border-slate-500/80 text-[#C9A227] text-xs tracking-widest uppercase py-2 hover:bg-[#C9A227]/10 text-center transition-colors"
    >
      Initialize Substrate
    </button>
  );
}