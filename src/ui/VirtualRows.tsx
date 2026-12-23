import { useRef, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { cn } from "@/core/cn";

export function VirtualRows({
  count,
  rowHeight,
  rowKey,
  children,
  footer,
  className,
  fit,
}: {
  count: number;
  rowHeight: number;
  rowKey: (index: number) => string;
  children: (index: number) => ReactNode;
  footer?: ReactNode;
  className?: string;
  fit?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({
    count,
    getScrollElement: () => ref.current,
    estimateSize: () => rowHeight,
    getItemKey: rowKey,
    overscan: 10,
  });
  return (
    <div ref={ref} className={cn("overflow-y-auto", !fit && "min-h-0 flex-1", className)}>
      <div className="relative" style={{ height: v.getTotalSize() }}>
        {v.getVirtualItems().map((row) => (
          <div
            key={row.key}
            ref={v.measureElement}
            data-index={row.index}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${row.start}px)` }}
          >
            {children(row.index)}
          </div>
        ))}
      </div>
      {footer}
    </div>
  );
}
