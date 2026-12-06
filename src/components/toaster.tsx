"use client";

import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { cx } from "./ui";

const TONES = {
  success: { icon: CheckCircle2, ring: "ring-emerald-200", iconClass: "text-emerald-600" },
  warning: { icon: AlertTriangle, ring: "ring-amber-200", iconClass: "text-amber-600" },
  error: { icon: XCircle, ring: "ring-rose-200", iconClass: "text-rose-600" },
  info: { icon: Info, ring: "ring-sky-200", iconClass: "text-sky-600" },
} as const;

export function Toaster() {
  const { toasts, dismissToast } = useStore();

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:right-6 sm:bottom-6 sm:left-auto sm:items-end sm:p-0">
      {toasts.map((toast) => {
        const tone = TONES[toast.tone];
        const Icon = tone.icon;
        return (
          <div
            key={toast.id}
            className={cx(
              "animate-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl bg-white p-3 shadow-lg ring-1",
              tone.ring,
            )}
          >
            <Icon className={cx("mt-0.5 size-4 shrink-0", tone.iconClass)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900">{toast.title}</p>
              {toast.detail ? (
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{toast.detail}</p>
              ) : null}
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="grid size-6 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Dismiss"
            >
              <X className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
