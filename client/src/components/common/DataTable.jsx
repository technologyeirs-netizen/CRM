import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FiFilter,
  FiSearch,
  FiX,
  FiChevronUp,
  FiChevronDown,
  FiChevronsLeft,
  FiChevronLeft,
  FiChevronRight,
  FiChevronsRight,
} from "react-icons/fi";

/**
 * Reusable enterprise DataTable with per-column filter icons, sorting,
 * global search, and client-side or server-side pagination.
 */
export default function DataTable({
  columns = [],
  data = [],
  loading = false,
  emptyMessage = "No records found",
  onRowClick = null,
  initialPageSize = 10,
  pageSizeOptions = [10, 25, 50, 100],
  showGlobalSearch = true,
  searchPlaceholder = "Search across all columns...",
  toolbarExtra = null,
  serverPagination = null, // { page, totalPages, total, onPageChange }
  rowKey = (row, idx) => row?._id || idx,
}) {
  const [globalQuery, setGlobalQuery] = useState("");
  const [columnFilters, setColumnFilters] = useState({});
  const [openFilterKey, setOpenFilterKey] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, dir: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const popoverRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setOpenFilterKey(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const getRawValue = (row, col) => {
    if (typeof col.accessor === "function") return col.accessor(row);
    const val = row?.[col.key];
    if (val && typeof val === "object") {
      return val.name || val.fullName || val.title || JSON.stringify(val);
    }
    return val;
  };

  // Distinct values per column for quick select in filter popovers
  const uniqueColumnValues = useMemo(() => {
    const map = {};
    columns.forEach((col) => {
      if (col.filterable === false) return;
      const vals = new Set();
      data.forEach((row) => {
        const v = getRawValue(row, col);
        const s = v !== undefined && v !== null ? String(v).trim() : "";
        if (s) vals.add(s);
      });
      map[col.key] = Array.from(vals).sort().slice(0, 40);
    });
    return map;
  }, [data, columns]);

  const filteredData = useMemo(() => {
    const gq = globalQuery.trim().toLowerCase();
    return data.filter((row) => {
      // Column filters
      for (const [key, filterVal] of Object.entries(columnFilters)) {
        if (!filterVal || !String(filterVal).trim()) continue;
        const col = columns.find((c) => c.key === key);
        if (!col) continue;
        const raw = getRawValue(row, col);
        const cellText = raw !== undefined && raw !== null ? String(raw).toLowerCase() : "";
        if (!cellText.includes(String(filterVal).trim().toLowerCase())) {
          return false;
        }
      }

      // Global search
      if (gq) {
        const matchesAny = columns.some((col) => {
          const raw = getRawValue(row, col);
          return raw !== undefined && raw !== null && String(raw).toLowerCase().includes(gq);
        });
        if (!matchesAny) return false;
      }

      return true;
    });
  }, [data, columns, columnFilters, globalQuery]);

  const sortedData = useMemo(() => {
    if (!sortConfig.key) return filteredData;
    const col = columns.find((c) => c.key === sortConfig.key);
    if (!col) return filteredData;

    return [...filteredData].sort((a, b) => {
      const va = getRawValue(a, col);
      const vb = getRawValue(b, col);

      const na = Number(va);
      const nb = Number(vb);
      if (va !== "" && vb !== "" && Number.isFinite(na) && Number.isFinite(nb)) {
        return sortConfig.dir === "asc" ? na - nb : nb - na;
      }

      const sa = String(va ?? "").toLowerCase();
      const sb = String(vb ?? "").toLowerCase();
      if (sa < sb) return sortConfig.dir === "asc" ? -1 : 1;
      if (sa > sb) return sortConfig.dir === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortConfig, columns]);

  const isServerPaged = Boolean(serverPagination);
  const currentPage = isServerPaged ? serverPagination.page : page;
  const totalItems = isServerPaged ? serverPagination.total : sortedData.length;
  const totalPages = isServerPaged
    ? Math.max(serverPagination.totalPages || 1, 1)
    : Math.max(Math.ceil(sortedData.length / pageSize), 1);

  const visibleRows = useMemo(() => {
    if (isServerPaged) return sortedData;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [isServerPaged, sortedData, currentPage, totalPages, pageSize]);

  const activeFilterEntries = Object.entries(columnFilters).filter(
    ([, val]) => val && String(val).trim() !== ""
  );

  const toggleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return { key: null, dir: "asc" };
    });
  };

  const setColumnFilter = (key, value) => {
    setColumnFilters((prev) => ({ ...prev, [key]: value }));
    if (!isServerPaged) setPage(1);
  };

  const clearAllFilters = () => {
    setColumnFilters({});
    setGlobalQuery("");
    if (!isServerPaged) setPage(1);
  };

  const handlePageChange = (nextPage) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    if (isServerPaged) {
      serverPagination.onPageChange(clamped);
    } else {
      setPage(clamped);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-visible">
      {/* Toolbar */}
      {(showGlobalSearch || toolbarExtra || activeFilterEntries.length > 0) && (
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          {showGlobalSearch && (
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <FiSearch
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => {
                  setGlobalQuery(e.target.value);
                  if (!isServerPaged) setPage(1);
                }}
                placeholder={searchPlaceholder}
                className="w-full border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400"
              />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <FiX size={14} />
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {activeFilterEntries.map(([key, val]) => {
              const col = columns.find((c) => c.key === key);
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold"
                >
                  <span>
                    {col?.label || key}: {val}
                  </span>
                  <button
                    type="button"
                    onClick={() => setColumnFilter(key, "")}
                    className="hover:text-indigo-900"
                  >
                    <FiX size={12} />
                  </button>
                </span>
              );
            })}

            {(activeFilterEntries.length > 0 || globalQuery) && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-rose-600 hover:underline px-2"
              >
                Clear Filters
              </button>
            )}

            {toolbarExtra}
          </div>
        </div>
      )}

      {/* Table */}
      <div className={`overflow-x-auto ${openFilterKey ? "pb-52" : ""}`}>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-600">
              {columns.map((col, colIdx) => {
                const isFiltered = Boolean(
                  columnFilters[col.key] && String(columnFilters[col.key]).trim()
                );
                const isSorted = sortConfig.key === col.key;
                const alignClass =
                  col.align === "right"
                    ? "justify-end text-right"
                    : col.align === "center"
                    ? "justify-center text-center"
                    : "justify-start text-left";
                const alignPopoverRight =
                  col.align === "right" || colIdx >= Math.max(columns.length - 2, 1);

                return (
                  <th
                    key={col.key}
                    style={col.width ? { width: col.width } : undefined}
                    className="py-2.5 px-3 relative whitespace-nowrap select-none"
                  >
                    <div className={`flex items-center gap-1.5 ${alignClass}`}>
                      <span
                        onClick={() =>
                          col.sortable !== false && toggleSort(col.key)
                        }
                        className={
                          col.sortable !== false
                            ? "cursor-pointer hover:text-indigo-600 inline-flex items-center gap-1"
                            : ""
                        }
                      >
                        {col.label}
                        {col.sortable !== false && isSorted && (
                          sortConfig.dir === "asc" ? (
                            <FiChevronUp size={13} className="text-indigo-600" />
                          ) : (
                            <FiChevronDown size={13} className="text-indigo-600" />
                          )
                        )}
                      </span>

                      {col.filterable !== false && (
                        <button
                          type="button"
                          title={`Filter ${col.label}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenFilterKey((prev) =>
                              prev === col.key ? null : col.key
                            );
                          }}
                          className={`p-1 rounded-md border transition ${
                            isFiltered
                              ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                              : "bg-white border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-300"
                          }`}
                        >
                          <FiFilter size={11} />
                        </button>
                      )}
                    </div>

                    {/* Column Filter Popover */}
                    {openFilterKey === col.key && (
                      <div
                        ref={popoverRef}
                        onClick={(e) => e.stopPropagation()}
                        className={`absolute ${
                          alignPopoverRight ? "right-2 left-auto" : "left-2"
                        } top-full mt-1 w-60 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-3 space-y-2.5 normal-case font-normal text-slate-700 text-left`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">
                            Filter {col.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenFilterKey(null)}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            <FiX size={13} />
                          </button>
                        </div>

                        <input
                          type="text"
                          autoFocus
                          value={columnFilters[col.key] || ""}
                          onChange={(e) => setColumnFilter(col.key, e.target.value)}
                          placeholder={`Type to filter ${col.label}...`}
                          className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-100"
                        />

                        {(col.filterOptions || uniqueColumnValues[col.key] || [])
                          .length > 0 && (
                          <div className="max-h-36 overflow-y-auto border border-slate-100 rounded-lg divide-y divide-slate-50">
                            {(
                              col.filterOptions ||
                              uniqueColumnValues[col.key] ||
                              []
                            ).map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  setColumnFilter(col.key, opt);
                                  setOpenFilterKey(null);
                                }}
                                className={`w-full text-left px-2.5 py-1.5 text-xs truncate hover:bg-indigo-50 hover:text-indigo-700 ${
                                  columnFilters[col.key] === opt
                                    ? "bg-indigo-50 font-semibold text-indigo-700"
                                    : ""
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setColumnFilter(col.key, "");
                              setOpenFilterKey(null);
                            }}
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenFilterKey(null)}
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-slate-700">
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length || 1}
                  className="py-10 text-center text-slate-500"
                >
                  Loading records...
                </td>
              </tr>
            ) : visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length || 1}
                  className="py-10 text-center text-slate-400"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`${
                    onRowClick ? "cursor-pointer hover:bg-indigo-50/30" : "hover:bg-slate-50/80"
                  } transition-colors`}
                >
                  {columns.map((col) => {
                    const alignClass =
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                        ? "text-center"
                        : "text-left";
                    return (
                      <td key={col.key} className={`py-3 px-3 ${alignClass}`}>
                        {typeof col.render === "function"
                          ? col.render(row, idx)
                          : getRawValue(row, col) ?? "—"}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 bg-slate-50/40">
        <div className="flex items-center gap-3">
          <span>
            Showing <b>{visibleRows.length}</b> of <b>{totalItems}</b> records
          </span>
          {!isServerPaged && (
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-700 outline-none"
            >
              {pageSizeOptions.map((sz) => (
                <option key={sz} value={sz}>
                  {sz} / page
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => handlePageChange(1)}
            className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
            title="First Page"
          >
            <FiChevronsLeft size={14} />
          </button>
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => handlePageChange(currentPage - 1)}
            className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
            title="Previous Page"
          >
            <FiChevronLeft size={14} />
          </button>
          <span className="px-2.5 font-semibold text-slate-700">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => handlePageChange(currentPage + 1)}
            className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
            title="Next Page"
          >
            <FiChevronRight size={14} />
          </button>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => handlePageChange(totalPages)}
            className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
            title="Last Page"
          >
            <FiChevronsRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
