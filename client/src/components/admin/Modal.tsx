import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import IconButton from './IconButton';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children?: React.ReactNode;
  /** Buttons at the bottom */
  footer?: React.ReactNode;
  /** Tailwind max-width class */
  width?: string;
  /** Keep the window open while work is running */
  busy?: boolean;
}

/** Centered window; closes with Escape, the X button or a click outside. */
export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  children,
  footer,
  width = 'max-w-md',
  busy = false,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = busy ? () => {} : onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="admin-theme fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-slate-900/40"
      onMouseDown={(e) => e.target === e.currentTarget && closeRef.current()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`w-full ${width} max-h-[calc(100dvh-2rem)] flex flex-col bg-white rounded-xl shadow-xl focus:outline-none focus-visible:outline-none`}
      >
        <div className="flex items-center justify-between gap-3 pl-5 pr-3 py-3 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <IconButton icon={X} label="Close" onClick={onClose} disabled={busy} />
        </div>
        {children && <div className="px-5 py-4 overflow-y-auto">{children}</div>}
        {footer && <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-100">{footer}</div>}
      </div>
    </div>,
    document.body
  );
};

export default Modal;
