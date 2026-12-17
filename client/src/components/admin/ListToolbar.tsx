import React from 'react';
import { X } from 'lucide-react';
import IconButton from './IconButton';

interface ListToolbarProps {
  /** Search box and filters */
  children: React.ReactNode;
  /** Main button on the right */
  action?: React.ReactNode;
  selectedCount?: number;
  onClearSelection?: () => void;
  /** Shown in place of `action` while rows are selected */
  bulkActions?: React.ReactNode;
}

/** The row above a list: filters on the left, main button or actions for the selected rows on the right. */
export const ListToolbar: React.FC<ListToolbarProps> = ({
  children,
  action,
  selectedCount = 0,
  onClearSelection,
  bulkActions,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
    <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{children}</div>
    {selectedCount > 0 ? (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-600 whitespace-nowrap">{selectedCount} selected</span>
        <IconButton icon={X} label="Clear selection" onClick={onClearSelection} />
        {bulkActions}
      </div>
    ) : (
      action
    )}
  </div>
);

export default ListToolbar;
