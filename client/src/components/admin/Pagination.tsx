import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import IconButton from './IconButton';
import Select from './Select';

interface PaginationProps {
  currentPage: number;
  totalRecords: number;
  recordsPerPage: number;
  onPageChange: (page: number) => void;
  onRecordsPerPageChange?: (limit: number) => void;
}

const PAGE_SIZES = [10, 15, 25, 50, 100];

/** 1 … 4 5 6 … 12 */
const getPageNumbers = (currentPage: number, totalPages: number) => {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);

  let start = Math.max(2, currentPage - 1);
  let end = Math.min(totalPages - 1, currentPage + 1);
  if (currentPage <= 3) end = 4;
  else if (currentPage >= totalPages - 2) start = totalPages - 3;

  const pages: (number | '…')[] = [1];
  if (start > 2) pages.push('…');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 1) pages.push('…');
  pages.push(totalPages);
  return pages;
};

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalRecords,
  recordsPerPage,
  onPageChange,
  onRecordsPerPageChange,
}) => {
  if (totalRecords === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalRecords / recordsPerPage));
  const first = (currentPage - 1) * recordsPerPage + 1;
  const last = Math.min(currentPage * recordsPerPage, totalRecords);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-slate-100 text-xs text-slate-500">
      <div className="flex items-center gap-3">
        <span>
          {first}–{last} of {totalRecords}
        </span>
        {onRecordsPerPageChange && (
          <Select
            value={String(recordsPerPage)}
            className="w-28"
            hClass="h-8 pointer-coarse:h-10"
            ariaLabel="Rows per page"
            onChange={(val) => {
              onRecordsPerPageChange(Number(val));
              onPageChange(1);
            }}
            options={PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} / page` }))}
          />
        )}
      </div>

      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pages">
          <IconButton
            icon={ChevronLeft}
            label="Previous page"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1}
          />
          {getPageNumbers(currentPage, totalPages).map((page, i) =>
            page === '…' ? (
              <span key={`gap-${i}`} className="w-6 text-center">
                …
              </span>
            ) : (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                aria-current={page === currentPage ? 'page' : undefined}
                className={`min-w-8 h-8 px-2 pointer-coarse:min-w-10 pointer-coarse:h-10 rounded-lg font-medium transition-colors cursor-pointer ${
                  page === currentPage ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {page}
              </button>
            )
          )}
          <IconButton
            icon={ChevronRight}
            label="Next page"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
          />
        </nav>
      )}
    </div>
  );
};

export default Pagination;
