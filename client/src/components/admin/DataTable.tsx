import React from 'react';

interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  emptyMessage?: string;
  keyExtractor?: (item: T) => string;
  onRowClick?: (item: T) => void;
  selectable?: boolean;
  /** Rows that may be selected (all by default) */
  isSelectable?: (item: T) => boolean;
  selectedKeys?: string[];
  onSelectAll?: (checked: boolean) => void;
  onSelectRow?: (key: string, checked: boolean) => void;
}

const checkboxClass = 'w-4 h-4 cursor-pointer accent-slate-900 align-middle disabled:cursor-not-allowed disabled:opacity-40';

/** Plain table without its own border: put it inside a Card. Scrolls sideways on small screens. */
export const DataTable = <T,>({
  columns,
  data,
  loading,
  emptyMessage = 'No data available',
  keyExtractor,
  onRowClick,
  selectable = false,
  isSelectable = () => true,
  selectedKeys = [],
  onSelectAll,
  onSelectRow,
}: DataTableProps<T>) => {
  if (loading) {
    return (
      <div className="p-4 sm:p-5 space-y-3" aria-busy="true">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data.length) {
    return <p className="px-5 py-12 text-center text-sm text-slate-500">{emptyMessage}</p>;
  }

  const getKey = (item: T, index: number) => (keyExtractor ? keyExtractor(item) : String(index));
  const allSelected =
    selectedKeys.length > 0 && data.every((item, i) => !isSelectable(item) || selectedKeys.includes(getKey(item, i)));

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50">
            {selectable && (
              <th className="w-10 pl-4 sm:pl-5 py-2.5">
                <input
                  type="checkbox"
                  aria-label="Select all rows"
                  className={checkboxClass}
                  checked={allSelected}
                  onChange={(e) => onSelectAll?.(e.target.checked)}
                />
              </th>
            )}
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-4 py-2.5 first:pl-4 sm:first:pl-5 last:pr-4 sm:last:pr-5 text-xs font-medium text-slate-500 whitespace-nowrap ${col.className || ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
          {data.map((item, index) => {
            const itemKey = getKey(item, index);
            const isSelected = selectedKeys.includes(itemKey);

            return (
              <tr
                key={itemKey}
                onClick={() => onRowClick?.(item)}
                className={`transition-colors ${isSelected ? 'bg-slate-50' : 'hover:bg-slate-50'} ${
                  onRowClick ? 'cursor-pointer' : ''
                }`}
              >
                {selectable && (
                  <td className="w-10 pl-4 sm:pl-5 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label="Select row"
                      className={checkboxClass}
                      checked={isSelected}
                      disabled={!isSelectable(item)}
                      onChange={(e) => onSelectRow?.(itemKey, e.target.checked)}
                    />
                  </td>
                )}
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 first:pl-4 sm:first:pl-5 last:pr-4 sm:last:pr-5 ${col.className || ''}`}
                  >
                    {col.render ? col.render(item) : (item as Record<string, React.ReactNode>)[col.key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default DataTable;
