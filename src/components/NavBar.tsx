"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFavorites } from "@/lib/useFavorites";

export default function NavBar() {
  const pathname = usePathname();
  const { count } = useFavorites();

  function linkClass(href: string) {
    const active = pathname === href;
    return `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      active
        ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
        : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
    }`;
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <nav className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
          <span className="text-sky-600">otel</span>karşılaştır
        </Link>
        <div className="flex items-center gap-1">
          <Link href="/" className={linkClass("/")}>
            Arama
          </Link>
          <Link href="/favorilerim" className={linkClass("/favorilerim")}>
            Favori Otellerim
            {count > 0 && (
              <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-xs font-semibold text-white">
                {count}
              </span>
            )}
          </Link>
        </div>
      </nav>
    </header>
  );
}
