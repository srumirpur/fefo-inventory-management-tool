"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  Boxes,
  History,
  LayoutDashboard,
  Menu,
  RotateCcw,
  ScanLine,
  Search,
  Settings,
  Snowflake,
  Warehouse,
  X,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { cx } from "./ui";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Batch inventory", icon: Boxes },
  { href: "/allocate", label: "FEFO allocation", icon: ScanLine },
  { href: "/receive", label: "Receive stock", icon: Warehouse },
  { href: "/movements", label: "Movement ledger", icon: History },
  { href: "/settings", label: "Settings & data", icon: Settings },
];

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/30">
        <Snowflake className="size-[18px]" />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold tracking-tight text-slate-900">FEFO Control</p>
        <p className="text-[11px] text-slate-500">First-expired, first-out</p>
      </div>
    </div>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cx(
              "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition",
              active
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <Icon
              className={cx("size-4", active ? "text-white" : "text-slate-400 group-hover:text-slate-600")}
            />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarFooter() {
  const { db, resetDemo } = useStore();
  const riskCount = db.batches.filter((b) => b.qty > 0).length;
  return (
    <div className="mt-auto space-y-3 px-3 pb-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">
          Active batches
        </p>
        <p className="text-lg font-semibold text-slate-900 tabular-nums">{riskCount}</p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          across {db.products.length} SKUs · {db.movements.length} ledger events
        </p>
      </div>
      <button
        onClick={resetDemo}
        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
      >
        <RotateCcw className="size-3.5" />
        Reset demo data
      </button>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { db } = useStore();

  const expiring = db.batches.filter((b) => b.qty > 0).length;

  return (
    <div className="flex min-h-screen">
      {/* desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white/80 px-3 py-5 backdrop-blur lg:flex">
        <div className="px-2 pb-5">
          <Logo />
        </div>
        <NavLinks />
        <div className="mt-5 px-2">
          <Link
            href="/inventory"
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-400 transition hover:border-slate-300 hover:text-slate-600"
          >
            <Search className="size-3.5" />
            <span className="flex-1">Search batches…</span>
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] text-slate-500">
              ⌘K
            </kbd>
          </Link>
        </div>
        <SidebarFooter />
      </aside>

      {/* mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 flex-col border-r border-slate-200 bg-white px-3 py-5">
            <div className="flex items-center justify-between px-2 pb-5">
              <Logo />
              <button
                onClick={() => setMobileOpen(false)}
                className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>
            <NavLinks onNavigate={() => setMobileOpen(false)} />
            <SidebarFooter />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur-md sm:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="size-5" />
          </button>
          <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-1 font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset">
              <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
              Warehouse 01 · Dhaka
            </span>
            <span className="text-slate-300">/</span>
            <span>{expiring} batches on hand</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/allocate"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-slate-800"
            >
              <ArrowLeftRight className="size-3.5" />
              Run FEFO pick
            </Link>
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-3 pl-1">
              <span className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                RM
              </span>
              <span className="hidden text-xs font-medium text-slate-700 sm:inline">Warehouse ops</span>
            </div>
          </div>
        </header>
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6">{children}</main>
      </div>
    </div>
  );
}
