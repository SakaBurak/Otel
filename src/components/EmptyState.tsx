import type { ReactNode } from "react";

export type EmptyVariant = "search" | "no-results" | "filter" | "favorites" | "error";

interface EmptyStateProps {
  variant: EmptyVariant;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/**
 * Bos/yukleme sonrasi durumlar icin temaya uygun, hafif SVG illustrasyonlu
 * bir bilgi kutusu. Gorseller inline SVG (ekstra istek yok) ve suzulme animasyonlu.
 */
export default function EmptyState({
  variant,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={`animate-fade-in-up flex flex-col items-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-10 text-center backdrop-blur-sm dark:border-slate-700 dark:bg-slate-800/60 ${className ?? ""}`}
    >
      <div className="animate-float mb-4">
        <Illustration variant={variant} />
      </div>
      <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function Illustration({ variant }: { variant: EmptyVariant }) {
  switch (variant) {
    case "no-results":
      return <NoResults />;
    case "filter":
      return <Filter />;
    case "favorites":
      return <Favorites />;
    case "error":
      return <ErrorArt />;
    default:
      return <Search />;
  }
}

const SIZE = { width: 150, height: 118 };

function Sky() {
  return (
    <>
      <circle cx="118" cy="30" r="16" className="fill-amber-300/80" />
      <path
        d="M12 96c14-10 26-4 40-10s20-14 34-10 24 16 40 12"
        className="stroke-sky-300/70"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </>
  );
}

function Search() {
  return (
    <svg viewBox="0 0 150 118" {...SIZE} aria-hidden fill="none">
      <Sky />
      {/* kesikli rota */}
      <path
        d="M28 90c18-6 22-30 44-30s26 22 48 14"
        className="stroke-emerald-400/80"
        strokeWidth="3"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      {/* konum ignesi */}
      <path
        d="M74 34c-11 0-20 9-20 20 0 14 20 32 20 32s20-18 20-32c0-11-9-20-20-20Z"
        className="fill-sky-500"
      />
      <circle cx="74" cy="54" r="7" className="fill-white" />
      {/* buyutec */}
      <circle cx="104" cy="82" r="16" className="fill-white stroke-slate-700 dark:stroke-slate-200" strokeWidth="4" />
      <line x1="116" y1="94" x2="130" y2="108" className="stroke-slate-700 dark:stroke-slate-200" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function NoResults() {
  return (
    <svg viewBox="0 0 150 118" {...SIZE} aria-hidden fill="none">
      <Sky />
      {/* bavul */}
      <rect x="42" y="52" width="66" height="50" rx="8" className="fill-sky-500" />
      <rect x="42" y="52" width="66" height="50" rx="8" className="stroke-sky-700/40" strokeWidth="2" />
      <rect x="64" y="40" width="22" height="14" rx="4" className="fill-none stroke-slate-600 dark:stroke-slate-300" strokeWidth="4" />
      <line x1="75" y1="52" x2="75" y2="102" className="stroke-white/70" strokeWidth="3" />
      <circle cx="60" cy="77" r="3" className="fill-white" />
      {/* soru isareti */}
      <text x="98" y="40" className="fill-amber-400" fontSize="34" fontWeight="700" fontFamily="system-ui">
        ?
      </text>
    </svg>
  );
}

function Filter() {
  return (
    <svg viewBox="0 0 150 118" {...SIZE} aria-hidden fill="none">
      <Sky />
      {/* huni */}
      <path
        d="M46 44h58L82 74v24l-14 8V74L46 44Z"
        className="fill-sky-500 stroke-sky-700/40"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* ayar cizgileri */}
      <line x1="40" y1="34" x2="110" y2="34" className="stroke-slate-400" strokeWidth="4" strokeLinecap="round" />
      <circle cx="66" cy="34" r="6" className="fill-white stroke-slate-500" strokeWidth="3" />
    </svg>
  );
}

function Favorites() {
  return (
    <svg viewBox="0 0 150 118" {...SIZE} aria-hidden fill="none">
      <Sky />
      <path
        d="M75 40l9 19 21 2-16 14 5 21-19-11-19 11 5-21-16-14 21-2 9-19Z"
        className="fill-amber-400 stroke-amber-500"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M40 52l3 6 3-6" className="stroke-amber-300" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="112" cy="70" r="3" className="fill-amber-300" />
    </svg>
  );
}

function ErrorArt() {
  return (
    <svg viewBox="0 0 150 118" {...SIZE} aria-hidden fill="none">
      <Sky />
      <path
        d="M75 40l34 58H41l34-58Z"
        className="fill-red-500/90 stroke-red-600"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <line x1="75" y1="60" x2="75" y2="80" className="stroke-white" strokeWidth="5" strokeLinecap="round" />
      <circle cx="75" cy="90" r="3.5" className="fill-white" />
    </svg>
  );
}
