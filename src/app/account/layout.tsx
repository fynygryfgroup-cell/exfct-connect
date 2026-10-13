import type { ReactNode } from "react";
import { Suspense } from "react";

export default function AccountLayout(props: { children: ReactNode }): JSX.Element {
  return (
    <div className="flex w-full min-w-0 flex-col">
      <Suspense fallback={null}>{props.children}</Suspense>
    </div>
  );
}
