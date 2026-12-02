import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { TableHead } from "@/components/ui/table";
import type { SortDirection } from "./tableUtils";

interface SortableHeadProps<K extends string> {
  label: string;
  sortKey: K;
  activeKey: K;
  direction: SortDirection;
  onSort: (key: K) => void;
  align?: "left" | "right";
}

export function SortableHead<K extends string>({ label, sortKey, activeKey, direction, onSort, align = "left" }: SortableHeadProps<K>) {
  const active = sortKey === activeKey;
  const Icon = !active ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead
      className={`whitespace-nowrap ${align === "right" ? "text-right" : ""}`}
      aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 font-bold hover:text-foreground ${active ? "text-foreground" : ""}`}
      >
        {label}
        <Icon size={13} className={active ? "text-primary" : "opacity-40"} />
      </button>
    </TableHead>
  );
}
