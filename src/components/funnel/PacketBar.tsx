"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Renders into the Connect Frame's lower bar (left side), where the packet's progress lives. */
export function PacketBar(props: { children: React.ReactNode }): JSX.Element | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById("cf-packet-slot")), []);
  return slot ? createPortal(props.children, slot) : null;
}
