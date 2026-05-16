import type { ReactNode } from "react";

type ContentModuleProps = {
  children: ReactNode;
  id: string;
  tone?: "bone" | "obsidian";
};

export function ContentModule(props: ContentModuleProps): JSX.Element {
  const isObsidian = props.tone === "obsidian";

  return (
    <section
      id={props.id}
      className={[
        "border-t border-accent-slate px-6 py-16 sm:px-10 lg:px-16 xl:px-24",
        isObsidian ? "bg-obsidian text-bone" : "bg-bone text-obsidian",
      ].join(" ")}
    >
      <div className="mx-auto max-w-6xl">{props.children}</div>
    </section>
  );
}
