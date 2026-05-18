import type { ReactNode } from "react";

type ContentModuleProps = {
  children: ReactNode;
  id: string;
  tone?: "bone" | "obsidian";
  /** When false, omits the top hairline (hero / first content band). */
  showTopRule?: boolean;
};

export function ContentModule(props: ContentModuleProps): JSX.Element {
  const isObsidian = props.tone === "obsidian";
  const showTopRule = props.showTopRule ?? true;

  return (
    <section
      id={props.id}
      className={[
        showTopRule ? "border-t border-accent-slate" : "",
        "px-6 py-16 sm:px-10 lg:px-16 xl:px-24",
        isObsidian ? "bg-obsidian text-bone" : "bg-bone text-obsidian",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="mx-auto max-w-6xl">{props.children}</div>
    </section>
  );
}
