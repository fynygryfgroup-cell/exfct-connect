"use client";

import { LitigationHoldSwitch } from "@/components/portal/LitigationHoldSwitch";
import { VaultList } from "@/components/portal/VaultList";

export default function VaultPage(): JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-medium uppercase tracking-institutional">Vault</h1>
      <VaultList renderHold={(e, role) => <LitigationHoldSwitch engagement={e} role={role} />} />
    </div>
  );
}
