import type { ReactNode } from "react";

/** One titled card of running text on the About and Privacy pages. */
export default function InfoSection(props: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2 rounded-3xl border border-line-subtle bg-surface p-5 text-sm leading-6 text-ink-muted shadow-sm [&_a]:font-semibold [&_a]:text-accent-soft [&_a]:underline [&_a]:underline-offset-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
      <h2 className="text-base font-bold text-ink">{props.title}</h2>
      {props.children}
    </section>
  );
}
