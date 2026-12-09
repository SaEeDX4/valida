"use client";
import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { Icon } from "./ui";

/**
 * Snackbar discipline (Material R17): one at a time, at most one action,
 * auto-dismiss 4 s (no action) / 10 s (long text) — and NEVER auto-dismiss
 * when an action is offered. Anything that matters also exists durably
 * (inline, notification centre, audit log); the snackbar only acknowledges.
 */

interface ToastItem {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastApi {
  show: (message: string, opts?: { actionLabel?: string; onAction?: () => void; long?: boolean }) => void;
}

const ToastCtx = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<ToastItem | null>(null);
  const queue = useRef<ToastItem[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  const advance = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    const next = queue.current.shift() ?? null;
    setCurrent(next);
    if (next && !next.onAction) {
      timer.current = setTimeout(advance, next.message.length > 90 ? 10000 : 4000);
    }
  }, []);

  const show = useCallback<ToastApi["show"]>((message, opts) => {
    const item: ToastItem = { id: ++seq.current, message, actionLabel: opts?.actionLabel, onAction: opts?.onAction };
    if (current) queue.current.push(item);
    else {
      setCurrent(item);
      if (!item.onAction) timer.current = setTimeout(advance, opts?.long || message.length > 90 ? 10000 : 4000);
    }
  }, [current, advance]);

  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      {current && (
        <div className="fixed bottom-5 left-1/2 z-[70] w-[min(480px,calc(100vw-32px))] -translate-x-1/2 print:hidden" role="status" aria-live="polite">
          <div className="flex items-center gap-3 rounded-xl bg-[#16212D] px-4 py-3 shadow-[0_16px_40px_-8px_rgba(0,0,0,0.75)] ring-1 ring-[#BED2E6]/20">
            <Icon name="check" size={16} className="shrink-0 text-[#39C993]" />
            <span className="min-w-0 flex-1 text-[13px] leading-snug text-[#F4F7FA]">{current.message}</span>
            {current.actionLabel && current.onAction && (
              <button onClick={() => { current.onAction?.(); advance(); }}
                className="shrink-0 text-[13px] font-semibold text-[#66B3FF] hover:underline">
                {current.actionLabel}
              </button>
            )}
            <button onClick={advance} aria-label="Dismiss"
              className="shrink-0 rounded-md p-1 text-[#7E8997] transition hover:bg-[#BED2E6]/10 hover:text-[#F4F7FA]">
              <Icon name="x" size={14} />
            </button>
          </div>
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}

/** Copy-to-clipboard button with snackbar feedback (never silent). */
export function CopyButton({ value, label = "Copy", toastMessage }: {
  value: string; label?: string; toastMessage?: string;
}) {
  const toast = useToast();
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          toast.show(toastMessage ?? `${label} copied to clipboard.`);
        } catch {
          toast.show("Copy failed — select the text and copy it manually.");
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold text-[#66B3FF] transition hover:bg-[#087EF7]/10">
      <Icon name="copy" size={13} /> {label}
    </button>
  );
}

/** Download a text file (CSV/XML) generated in the browser. */
export function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
