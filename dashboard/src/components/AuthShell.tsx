"use client";
import React from "react";

/** Branded frame for the production auth screens (sign-in, MFA,
 *  invite acceptance) — the same brand surface as the demo login. */
export default function AuthShell({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#05070A] px-4 py-10">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-[#087EF7]/20 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-48 -right-32 h-[520px] w-[520px] rounded-full bg-[#66B3FF]/10 blur-[140px]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{ backgroundImage: "linear-gradient(#BED2E6 1px, transparent 1px), linear-gradient(90deg, #BED2E6 1px, transparent 1px)", backgroundSize: "56px 56px" }}
      />
      <div className="relative w-full max-w-[430px]">
        <div className="mb-7 flex flex-col items-center text-center text-[#F4F7FA]">
          <img src="/brand/valida-logo-white.png" alt="VALIDA" className="h-[194px] w-auto" />
          <p className="mt-4 text-sm text-[#B6C0CC]">{note ?? "Management Console — sign in to continue"}</p>
        </div>
        <div className="rounded-2xl bg-[#0E151D] p-6 shadow-2xl shadow-black/60 ring-1 ring-[#BED2E6]/12">{children}</div>
        <p className="mt-5 text-center text-[11.5px] leading-relaxed text-[#7E8997]">
          VALIDA, MB · Internal system — authorised users only.
          <br />
          Every sign-in and action is written to the audit log.
        </p>
      </div>
    </div>
  );
}

export const AUTH_INPUT =
  "w-full rounded-xl bg-[#121B25] px-4 py-3 text-[14.5px] text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 outline-none transition placeholder:text-[#7E8997] focus:ring-[#087EF7]/60";
export const AUTH_LABEL = "mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.08em] text-[#7E8997]";
export const AUTH_BUTTON =
  "w-full rounded-xl bg-[#087EF7] px-4 py-3 text-[14.5px] font-semibold text-white transition hover:bg-[#087EF7]/85 disabled:cursor-not-allowed disabled:opacity-50";
export const AUTH_ERROR =
  "mb-4 flex items-start gap-3 rounded-2xl bg-[#FF667C]/10 px-4 py-3 text-[12.5px] leading-relaxed text-[#FF667C] ring-1 ring-[#FF667C]/25";
