import { useEffect, useState } from 'react';

/** Follows `value`, but only after it has stopped changing for `delay` ms. */
export const useDebounced = <T>(value: T, delay = 350): T => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
};
