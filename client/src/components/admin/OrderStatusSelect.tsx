import React from 'react';
import Select from './Select';
import { ORDER_STATUSES } from './orderStatuses';

const dotColors: Record<string, string> = {
  Pending: 'bg-amber-500',
  Confirmed: 'bg-emerald-500',
  Cancelled: 'bg-red-500',
};

interface OrderStatusSelectProps {
  value: string;
  onChange: (status: string) => void;
  disabled?: boolean;
  small?: boolean;
  ariaLabel?: string;
}

/** Order status dropdown with a coloured dot for each status. */
export const OrderStatusSelect: React.FC<OrderStatusSelectProps> = ({
  value,
  onChange,
  disabled,
  small = false,
  ariaLabel = 'Order status',
}) => (
  <Select
    value={value}
    onChange={onChange}
    disabled={disabled}
    hClass={small ? 'h-8 pointer-coarse:h-10' : undefined}
    ariaLabel={ariaLabel}
    options={ORDER_STATUSES.map((status) => ({ value: status, label: status, dot: dotColors[status] }))}
  />
);

export default OrderStatusSelect;
