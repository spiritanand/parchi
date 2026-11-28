"use client";

import {
  createColumnHelper,
  createSortedRowModel,
  type Row,
  rowSortingFeature,
  type SortingState,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Search, X } from "lucide-react";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import type { Unit } from "@/lib/catalog";
import { setStock } from "./actions";

export type StockRow = {
  id: string;
  name: string;
  hi: string;
  aliases: string;
  group: string;
  unit: Unit;
  price: number;
  inStock: boolean;
};

type DisplayRow = StockRow & { pending?: boolean };
type StockFilter = "all" | "in" | "out";

const CATEGORY: Record<string, string> = {
  atta: "Atta",
  rice: "Rice",
  sugar: "Sugar",
  salt: "Salt",
  dal: "Dal",
  flour: "Flour",
  veg: "Vegetables",
  milk: "Milk",
  butter: "Butter",
  curd: "Curd",
  paneer: "Paneer",
  ghee: "Ghee",
  eggs: "Eggs",
  bread: "Bread",
  noodles: "Noodles",
  biscuit: "Biscuits",
  chips: "Chips and namkeen",
  tea: "Tea",
  coffee: "Coffee",
  colddrink: "Cold drinks",
  water: "Water",
  oil: "Oil",
  masala: "Masala",
  soap: "Soap",
  detergent: "Detergent",
  dishwash: "Dishwash",
  toothpaste: "Toothpaste",
  cleaner: "Cleaner",
  misc: "Other",
};

const categoryLabel = (group: string) =>
  CATEGORY[group] ?? group.charAt(0).toUpperCase() + group.slice(1);

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
});
const helper = createColumnHelper<typeof features, DisplayRow>();
const columns = helper.columns([
  helper.accessor("name", { header: "Item", sortFn: sortFn_alphanumeric }),
  helper.accessor((r) => categoryLabel(r.group), {
    id: "category",
    header: "Category",
    sortFn: sortFn_alphanumeric,
  }),
  helper.accessor((r) => (r.unit === "kg" ? "per kg" : "per piece"), {
    id: "unit",
    header: "Sold as",
    sortFn: sortFn_alphanumeric,
  }),
  helper.accessor("price", { header: "Price", sortFn: sortFn_basic }),
  helper.accessor((r) => (r.inStock ? 1 : 0), {
    id: "stock",
    header: "Stock",
    sortFn: sortFn_basic,
  }),
  helper.display({ id: "action", header: "Change stock" }),
]);

const ALIGN: Record<string, string> = { price: "text-right" };
// Fixed widths keep the columns still while search and filters change the rows.
const WIDTH: Record<string, string> = {
  category: "w-44",
  unit: "w-28",
  price: "w-24",
  stock: "w-34",
  action: "w-46",
};

const FILTERS: { id: StockFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "in", label: "In stock" },
  { id: "out", label: "Out of stock" },
];

const fold = (s: string) => s.normalize("NFC").toLowerCase();

function matches(row: StockRow, tokens: string[]) {
  if (tokens.length === 0) return true;
  const hay = fold(
    `${row.name} ${row.hi} ${row.aliases} ${categoryLabel(row.group)} ${row.group}`,
  );
  return tokens.every((t) => hay.includes(t));
}

export function StockTable({ rows }: { rows: StockRow[] }) {
  const [optimisticRows, applyOptimistic] = useOptimistic(
    rows as DisplayRow[],
    (current: DisplayRow[], change: { id: string; inStock: boolean }) =>
      current.map((r) =>
        r.id === change.id
          ? { ...r, inStock: change.inStock, pending: true }
          : r,
      ),
  );
  const [, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StockFilter>("all");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [error, setError] = useState(false);

  const counts = useMemo(() => {
    const inStock = optimisticRows.filter((r) => r.inStock).length;
    return {
      all: optimisticRows.length,
      in: inStock,
      out: optimisticRows.length - inStock,
    };
  }, [optimisticRows]);

  const visible = useMemo(() => {
    const tokens = fold(query).split(/\s+/).filter(Boolean);
    return optimisticRows
      .filter(
        (r) =>
          (filter === "all" || r.inStock === (filter === "in")) &&
          matches(r, tokens),
      )
      .sort(
        (a, b) =>
          Number(a.inStock) - Number(b.inStock) || a.name.localeCompare(b.name),
      );
  }, [optimisticRows, query, filter]);

  const table = useTable({
    features,
    columns,
    data: visible,
    state: { sorting },
    onSortingChange: setSorting,
    enableMultiSort: false,
    sortDescFirst: false,
  });

  function toggle(row: DisplayRow) {
    const next = !row.inStock;
    setError(false);
    startTransition(async () => {
      applyOptimistic({ id: row.id, inStock: next });
      try {
        await setStock(row.id, next);
      } catch {
        setError(true);
      }
    });
  }

  function clearAll() {
    setQuery("");
    setFilter("all");
  }

  const rowModel = table.getRowModel().rows;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pb-4">
        <div className="relative w-full sm:w-72">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            placeholder="Search items, English or हिंदी"
            aria-label="Search items"
            autoComplete="off"
            spellCheck={false}
            className="input pr-10 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-sm text-muted transition-colors hover:bg-raise hover:text-ink"
            >
              <X aria-hidden className="size-4" />
            </button>
          )}
        </div>

        <fieldset
          aria-label="Filter by stock"
          className="inline-flex rounded-md border border-line-strong p-0.5"
        >
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.id)}
                className={`inline-flex h-8.5 items-center gap-1.5 rounded-[4px] px-3 text-meta font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-ink text-paper"
                    : "text-ink-2 hover:bg-wash hover:text-ink"
                }`}
              >
                {f.label}
                <span
                  className={`tabular-nums ${active ? "text-paper/70" : "text-muted"}`}
                >
                  {counts[f.id]}
                </span>
              </button>
            );
          })}
        </fieldset>

        <p
          className="text-sm text-muted tabular-nums sm:ml-auto"
          aria-live="polite"
        >
          Showing {rowModel.length} of {counts.all}
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="chip-bad mb-3 h-auto w-fit py-1.5 text-sm whitespace-normal"
        >
          <span className="dot shrink-0" />
          Could not save that change. Try again.
        </p>
      )}

      <div className="relative overflow-x-auto rounded-md border border-line">
        <table className="w-full min-w-[59rem] table-fixed border-collapse text-left">
          <caption className="sr-only">
            Catalog stock. Press a column heading to sort.
          </caption>
          <thead className="bg-wash">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b border-line">
                {group.headers.map((header) => {
                  const column = header.column;
                  const label = String(column.columnDef.header ?? "");
                  const align = ALIGN[column.id] ?? "";
                  const width = WIDTH[column.id] ?? "";
                  if (!column.getCanSort()) {
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        className={`h-10 px-4 text-meta font-medium text-muted ${width}`}
                      >
                        <span className="sr-only">{label}</span>
                      </th>
                    );
                  }
                  const sorted = column.getIsSorted();
                  const Icon =
                    sorted === "asc"
                      ? ArrowUp
                      : sorted === "desc"
                        ? ArrowDown
                        : ArrowUpDown;
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : "none"
                      }
                      className={`h-10 px-4 text-meta font-medium ${align} ${width}`}
                    >
                      <button
                        type="button"
                        onClick={column.getToggleSortingHandler()}
                        className={`group -mx-1 inline-flex h-7 items-center gap-1 rounded-sm px-1 transition-colors hover:text-ink ${
                          sorted ? "text-ink" : "text-muted"
                        } ${align ? "flex-row-reverse" : ""}`}
                      >
                        {label}
                        <Icon
                          aria-hidden
                          className={`size-3.5 transition-colors ${
                            sorted
                              ? "text-ink"
                              : "text-muted/60 group-hover:text-ink"
                          }`}
                        />
                      </button>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {rowModel.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center">
                  <p className="text-base text-ink-2">
                    {query
                      ? `No items match "${query.trim()}"`
                      : filter === "out"
                        ? "Nothing is out of stock"
                        : "No items to show"}
                  </p>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="btn-ghost btn-sm mt-4"
                  >
                    Clear search and filters
                  </button>
                </td>
              </tr>
            ) : (
              rowModel.map((row) => (
                <StockLine key={row.id} row={row} onToggle={toggle} />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StockLine({
  row,
  onToggle,
}: {
  row: Row<typeof features, DisplayRow>;
  onToggle: (row: DisplayRow) => void;
}) {
  const r = row.original;
  return (
    <tr
      aria-busy={r.pending || undefined}
      className="border-b border-line last:border-b-0"
    >
      <th scope="row" className="px-4 py-1.5 font-normal">
        <span className="block text-[15px] leading-snug text-ink">
          {r.name}
        </span>
        <span lang="hi" className="block text-meta text-muted">
          {r.hi}
        </span>
      </th>
      <td className="px-4 py-1.5 text-sm text-ink-2">
        {categoryLabel(r.group)}
      </td>
      <td className="px-4 py-1.5 text-sm text-muted">
        {r.unit === "kg" ? "per kg" : "per piece"}
      </td>
      <td className="px-4 py-1.5 text-right text-sm whitespace-nowrap tabular-nums">
        ₹{r.price.toLocaleString("en-IN")}
      </td>
      <td className="px-4 py-1.5">
        {r.inStock ? (
          <span className="chip-ok">
            <span className="dot" />
            In stock
          </span>
        ) : (
          <span className="chip-bad">
            <span className="dot" />
            Out of stock
          </span>
        )}
      </td>
      <td className="px-4 py-1.5 text-right">
        <button
          type="button"
          onClick={() => onToggle(r)}
          disabled={r.pending}
          aria-label={`Mark ${r.name} ${r.inStock ? "out of stock" : "in stock"}`}
          className="btn-ghost btn-sm min-w-[9.5rem]"
        >
          {r.pending
            ? "Saving"
            : r.inStock
              ? "Mark out of stock"
              : "Mark in stock"}
        </button>
      </td>
    </tr>
  );
}
