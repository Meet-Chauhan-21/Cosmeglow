import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  /** Background class of a coloured dot before the text */
  dot?: string;
}

export interface SelectGroup {
  label: string;
  options: SelectOption[];
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** More options, shown below `options` under their own headings */
  groups?: SelectGroup[];
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
  className?: string;
  /** Height class, e.g. "h-8" */
  hClass?: string;
  id?: string;
  ariaLabel?: string;
}

const MAX_LIST_HEIGHT = 288;
const SCREEN_GAP = 8;

const Dot: React.FC<{ color?: string }> = ({ color }) =>
  color ? <span aria-hidden className={`w-1.5 h-1.5 rounded-full shrink-0 ${color}`} /> : null;

/** Dropdown list. Works with the mouse, touch and keyboard (arrows, Enter, Escape or typing a name). */
export const Select: React.FC<SelectProps> = ({
  value,
  onChange,
  options,
  groups = [],
  placeholder,
  error = false,
  disabled = false,
  className = 'w-full',
  hClass = 'h-9 pointer-coarse:h-11',
  id,
  ariaLabel,
}) => {
  const listId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: -Infinity });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const items = [...options, ...groups.flatMap((group) => group.options)];
  const selectedIndex = items.findIndex((item) => item.value === value);
  const selected = items[selectedIndex];
  const optionId = (index: number) => `${listId}-${index}`;

  // The list is drawn on top of the page, so cards and tables cannot cut it off
  useLayoutEffect(() => {
    if (!open) return;

    const place = () => {
      const list = listRef.current;
      const button = buttonRef.current?.getBoundingClientRect();
      if (!list || !button) return;

      const below = window.innerHeight - button.bottom - SCREEN_GAP * 2;
      const above = button.top - SCREEN_GAP * 2;
      const upwards = below < Math.min(list.scrollHeight, MAX_LIST_HEIGHT) && above > below;

      list.style.minWidth = `${button.width}px`;
      list.style.maxHeight = `${Math.min(MAX_LIST_HEIGHT, upwards ? above : below)}px`;
      list.style.top = upwards ? 'auto' : `${button.bottom + 6}px`;
      list.style.bottom = upwards ? `${window.innerHeight - button.top + 6}px` : 'auto';
      const maxLeft = document.documentElement.clientWidth - list.offsetWidth - SCREEN_GAP;
      list.style.left = `${Math.max(SCREEN_GAP, Math.min(button.left, maxLeft))}px`;
    };

    place();
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });

    const onScroll = (event: Event) => event.target !== listRef.current && place();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);

  const openList = (index = Math.max(selectedIndex, 0)) => {
    setActive(index);
    setOpen(true);
  };

  const choose = (index: number) => {
    setOpen(false);
    if (items[index] && items[index].value !== value) onChange(items[index].value);
  };

  const moveTo = (index: number) => {
    const next = Math.max(0, Math.min(index, items.length - 1));
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' });
  };

  const jumpToText = (text: string) => {
    const match = items.findIndex((item) => item.label.toLowerCase().startsWith(text));
    if (match < 0) return;
    if (open) moveTo(match);
    else openList(match);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const { key } = event;
    if (event.ctrlKey || event.metaKey || event.altKey || key === 'Tab') return;

    // Letters typed shortly after each other make up one word
    const isTyping = event.timeStamp - typed.current.at < 700;
    if (key.length === 1 && (key !== ' ' || isTyping)) {
      event.preventDefault();
      typed.current = { text: (isTyping ? typed.current.text : '') + key.toLowerCase(), at: event.timeStamp };
      jumpToText(typed.current.text);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (open) choose(active);
      else openList();
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (open) moveTo(active + (key === 'ArrowDown' ? 1 : -1));
      else openList();
    } else if (open && (key === 'Home' || key === 'End')) {
      event.preventDefault();
      moveTo(key === 'Home' ? 0 : items.length - 1);
    } else if (open && key === 'Escape') {
      // Closes only the list, not the window it is in
      event.stopPropagation();
      setOpen(false);
    }
  };

  const renderOption = (item: SelectOption, index: number) => (
    <div
      key={item.value}
      id={optionId(index)}
      role="option"
      aria-selected={index === selectedIndex}
      onMouseMove={() => index !== active && setActive(index)}
      onClick={() => choose(index)}
      className={`min-h-9 pointer-coarse:min-h-11 px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-sm cursor-pointer ${
        index === active ? 'bg-slate-100' : ''
      } ${index === selectedIndex ? 'font-medium text-slate-900' : 'text-slate-700'}`}
    >
      <Dot color={item.dot} />
      <span className="flex-1 min-w-0 break-words">{item.label}</span>
      <Check
        size={16}
        aria-hidden
        className={`shrink-0 text-slate-900 ${index === selectedIndex ? '' : 'invisible'}`}
      />
    </div>
  );

  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        aria-label={ariaLabel}
        aria-invalid={error}
        disabled={disabled}
        onClick={() => {
          // Safari does not focus a clicked button, but the keys and the closing depend on it
          buttonRef.current?.focus();
          if (open) setOpen(false);
          else openList();
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className={`flex items-center gap-2 px-3 border rounded-lg text-left text-sm transition-colors ${
          error ? 'border-red-500' : open ? 'border-slate-400' : 'border-slate-200 enabled:hover:border-slate-300'
        } ${disabled ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : 'bg-white text-slate-900 cursor-pointer'} ${className} ${hClass}`}
      >
        <Dot color={selected?.dot} />
        <span className={`flex-1 min-w-0 truncate ${selected ? '' : 'text-slate-500'}`}>
          {selected?.label ?? (value || placeholder)}
        </span>
        <ChevronDown
          size={16}
          aria-hidden
          className={`shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel || placeholder || 'Options'}
            // Keeps the focus on the button while the list is clicked or scrolled
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => event.stopPropagation()}
            className="admin-theme fixed z-[60] w-max max-w-[min(20rem,calc(100vw-1rem))] p-1 overflow-y-auto overscroll-contain bg-white border border-slate-200 rounded-xl shadow-lg"
          >
            {options.map(renderOption)}
            {groups.map((group, groupIndex) => {
              const start =
                options.length + groups.slice(0, groupIndex).reduce((sum, other) => sum + other.options.length, 0);
              return (
                <div key={group.label} role="group" aria-label={group.label}>
                  <div aria-hidden className="px-2.5 pt-3 pb-1 text-xs font-medium text-slate-500">
                    {group.label}
                  </div>
                  {group.options.map((item, index) => renderOption(item, start + index))}
                </div>
              );
            })}
            {items.length === 0 && <p className="px-2.5 py-2 text-sm">Nothing to choose yet.</p>}
          </div>,
          document.body
        )}
    </>
  );
};

export default Select;
