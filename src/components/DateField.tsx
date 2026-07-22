"use client";

import { useRef } from "react";

interface DateFieldProps {
  id: string;
  label: string;
  value: string;
  min?: string;
  onChange: (value: string) => void;
}

/** ISO (yyyy-aa-gg) tarihi ekranda gg/aa/yyyy olarak gosterir. */
function isoToDisplay(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "";
  return `${d}/${m}/${y}`;
}

/**
 * Native tarih secici kullanan (takvim), ancak degeri gg/aa/yyyy biciminde
 * gosteren tarih alani. Deger ISO (yyyy-aa-gg) olarak tutulur.
 */
export default function DateField({ id, label, value, min, onChange }: DateFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function openPicker() {
    const el = inputRef.current;
    if (!el) return;
    if (typeof el.showPicker === "function") {
      try {
        el.showPicker();
        return;
      } catch {
        // showPicker desteklenmiyorsa odaklan
      }
    }
    el.focus();
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </label>
      <div className="relative">
        <button
          type="button"
          onClick={openPicker}
          className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        >
          <span className={value ? "" : "text-slate-400"}>{isoToDisplay(value) || "gg/aa/yyyy"}</span>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-slate-400"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </button>
        <input
          ref={inputRef}
          id={id}
          type="date"
          min={min}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          tabIndex={-1}
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-3 h-0 w-0 opacity-0"
        />
      </div>
    </div>
  );
}
