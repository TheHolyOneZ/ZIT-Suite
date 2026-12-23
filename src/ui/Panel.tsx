import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/core/cn";

export function Panel({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("relative rounded-[var(--radius-lg)] border border-line bg-surface", className)} {...rest}>
      {children}
    </div>
  );
}

export function PageHeader({ title, meta, actions }: { title: ReactNode; meta?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line px-6 py-4">
      <div className="min-w-[240px] flex-1">
        <h1 className="truncate text-[21px] leading-tight font-semibold tracking-[-0.015em]">{title}</h1>
        {meta && <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-dim">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, aside, children, className }: { title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("py-3", className)}>
      <div className="mb-2 flex items-center justify-between gap-2 px-4">
        <h3 className="annot">{title}</h3>
        {aside}
      </div>
      <div className="px-4">{children}</div>
    </section>
  );
}
