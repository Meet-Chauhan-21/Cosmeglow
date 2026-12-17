const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const wholeRupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/** ₹1,24,500 (paise are shown only when there are any) */
export const formatPrice = (value: number | string | null | undefined) => {
  const amount = Number(value) || 0;
  return Number.isInteger(amount) ? wholeRupees.format(amount) : rupees.format(amount);
};

/** 5 Dec 2026 */
export const formatDate = (value: string | number | Date | null | undefined) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** "5 min ago", "Yesterday"; older than a week: the date */
export const timeAgo = (value: string | number | Date) => {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (Number.isNaN(minutes)) return '';
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  return days < 7 ? `${days} days ago` : formatDate(value);
};
