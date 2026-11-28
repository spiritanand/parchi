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
import { useMemo, useOptimistic, useRef, useState, useTransition } from "react";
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

type DisplayRow = StockRow & { pending?: boolean; placedAs?: boolean };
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
  helper.accessor((r) => ((r.placedAs ?? r.inStock) ? 1 : 0), {
    id: "stock",
    header: "Stock",
    sortFn: sortFn_basic,
  }),
  helper.display({ id: "action", header: "Change stock" }),
]);

const ALIGN: Record<string, string> = { price: "text-right" };
// Fixed widths keep the columns still while search and filters change the rows.
const WIDTH: Record<string, string> = {
  name: "bg-wash sm:sticky sm:left-0 sm:max-lg:shadow-[inset_-1px_0_0_var(--color-line)]",
  category: "w-44 max-sm:hidden",
  unit: "w-28 max-sm:hidden",
  price: "w-24 max-sm:hidden",
  stock: "w-34 max-sm:hidden",
  action: "w-46",
};

const FILTERS: { id: StockFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "in", label: "In stock" },
  { id: "out", label: "Out of stock" },
];

const fold = (s: string) => s.normalize("NFC").toLowerCase();

const stockById = (rows: StockRow[]) =>
  new Map(rows.map((r) => [r.id, r.inStock]));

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
  // Rows are placed by the stock they had at the last search, filter or sort, so a toggle never moves a row under the pointer.
  const [placed, setPlaced] = useState(() => stockById(rows));
  const saving = useRef(new Set<string>());
  const settleRows = () => setPlaced(stockById(optimisticRows));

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
      .map((r) => ({ ...r, placedAs: placed.get(r.id) ?? r.inStock }))
      .filter(
        (r) =>
          (filter === "all" || r.placedAs === (filter === "in")) &&
          matches(r, tokens),
      )
      .sort(
        (a, b) =>
          Number(a.placedAs) - Number(b.placedAs) ||
          a.name.localeCompare(b.name),
      );
  }, [optimisticRows, query, filter, placed]);

  const table = useTable({
    features,
    columns,
    data: visible,
    getRowId: (r) => r.id,
    state: { sorting },
    onSortingChange: (next) => {
      settleRows();
      setSorting(next);
    },
    enableMultiSort: false,
    sortDescFirst: false,
  });

  function toggle(row: DisplayRow) {
    if (row.pending || saving.current.has(row.id)) return;
    saving.current.add(row.id);
    const next = !row.inStock;
    setError(false);
    startTransition(async () => {
      applyOptimistic({ id: row.id, inStock: next });
      try {
        await setStock(row.id, next);
      } catch {
        setError(true);
      } finally {
        saving.current.delete(row.id);
      }
    });
  }

  function search(text: string) {
    settleRows();
    setQuery(text);
  }

  function show(next: StockFilter) {
    settleRows();
    setFilter(next);
  }

  function clearAll() {
    search("");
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
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") search("");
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
              onClick={() => search("")}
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
                onClick={() => show(f.id)}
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
        <table className="w-full table-fixed border-collapse text-left sm:min-w-[59rem]">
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
  const price = `₹${r.price.toLocaleString("en-IN")}`;
  const chip = r.inStock ? (
    <span className="chip-ok">
      <span className="dot" />
      In stock
    </span>
  ) : (
    <span className="chip-bad">
      <span className="dot" />
      Out of stock
    </span>
  );
  return (
    <tr
      aria-busy={r.pending || undefined}
      className={`border-b border-line transition-colors last:border-b-0 motion-reduce:transition-none ${
        r.pending ? "bg-brand-wash duration-0" : "bg-paper duration-700"
      }`}
    >
      <th
        scope="row"
        className="bg-inherit py-1.5 pr-2 pl-4 font-normal sm:sticky sm:left-0 sm:px-4 sm:max-lg:shadow-[inset_-1px_0_0_var(--color-line)]"
      >
        <span className="block text-[15px] leading-snug text-ink">
          {r.name}
        </span>
        <span lang="hi" className="block text-meta text-muted">
          {r.hi}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-2 pb-0.5 sm:hidden">
          <span className="text-meta text-ink-2 tabular-nums">{price}</span>
          {chip}
        </span>
      </th>
      <td className="px-4 py-1.5 text-sm text-ink-2 max-sm:hidden">
        {categoryLabel(r.group)}
      </td>
      <td className="px-4 py-1.5 text-sm text-muted max-sm:hidden">
        {r.unit === "kg" ? "per kg" : "per piece"}
      </td>
      <td className="px-4 py-1.5 text-right text-sm whitespace-nowrap tabular-nums max-sm:hidden">
        {price}
      </td>
      <td className="px-4 py-1.5 max-sm:hidden">{chip}</td>
      <td className="py-1.5 pr-4 pl-2 text-right sm:px-4">
        <button
          type="button"
          onClick={() => onToggle(r)}
          aria-disabled={r.pending || undefined}
          aria-label={`Mark ${r.name} ${r.inStock ? "out of stock" : "in stock"}`}
          className="btn-ghost btn-sm min-w-[9.5rem] aria-disabled:opacity-40"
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
