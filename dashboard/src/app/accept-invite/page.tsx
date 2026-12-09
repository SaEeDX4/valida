"use client";
import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import AuthShell, { AUTH_BUTTON, AUTH_ERROR, AUTH_INPUT, AUTH_LABEL } from "@/components/AuthShell";
import { Icon } from "@/components/ui";
import { apiFetch, ApiError, clearCsrf } from "@/lib/apiClient";

type Stage = "password" | "enrol" | "done";

function AcceptInviteInner() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("t") ?? "";
  const [stage, setStage] = useState<Stage>("password");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [secret, setSecret] = useState("");
  const [qr, setQr] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { setError("The two passwords do not match."); return; }
    setBusy(true);
    setError(null);
    clearCsrf();
    try {
      const res = await apiFetch<{ totpSecret: string; totpAuthUrl: string; recoveryCodes: string[] }>("/api/auth/accept-invite", {
        method: "POST",
        body: { token, password },
      });
      setSecret(res.totpSecret);
      setRecoveryCodes(res.recoveryCodes);
      setQr(await QRCode.toDataURL(res.totpAuthUrl, { margin: 1, width: 196 }));
      setStage("enrol");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "This invitation could not be accepted.");
    }
    setBusy(false);
  };

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/auth/mfa/enroll", { method: "POST", body: { code } });
      setStage("done");
      setTimeout(() => { window.location.href = "/"; }, 900);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That code did not verify. Check the authenticator and retry.");
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <AuthShell note="Management Console — invitation">
        <div className={AUTH_ERROR} role="alert"><span>This invitation link is incomplete. Ask the administrator who invited you for a new link.</span></div>
      </AuthShell>
    );
  }

  return (
    <AuthShell note="Management Console — accept your invitation">
      {stage === "password" && (
        <form onSubmit={submitPassword}>
          <h2 className="mb-1.5 text-[15px] font-semibold text-[#F4F7FA]">Set your password</h2>
          <p className="mb-5 text-[12.5px] leading-relaxed text-[#B6C0CC]">At least 12 characters. After this step you will enrol an authenticator — MFA is mandatory, and the account activates only when enrolment is complete.</p>
          {error && <div className={AUTH_ERROR} role="alert"><Icon name="alert" size={16} className="mt-0.5 shrink-0" /><span>{error}</span></div>}
          <div className="mb-4">
            <label className={AUTH_LABEL} htmlFor="pw">Password</label>
            <input id="pw" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={AUTH_INPUT} />
          </div>
          <div className="mb-6">
            <label className={AUTH_LABEL} htmlFor="pw2">Repeat password</label>
            <input id="pw2" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={AUTH_INPUT} />
          </div>
          <button type="submit" disabled={busy} className={AUTH_BUTTON}>{busy ? "Saving…" : "Set password and continue"}</button>
        </form>
      )}
      {stage === "enrol" && (
        <form onSubmit={submitCode}>
          <h2 className="mb-1.5 text-[15px] font-semibold text-[#F4F7FA]">Enrol your authenticator</h2>
          <p className="text-[12.5px] leading-relaxed text-[#B6C0CC]">Scan the code, then enter the 6-digit code it shows to activate your account.</p>
          {qr && <div className="mt-4 flex justify-center"><img src={qr} alt="TOTP enrolment QR code" className="rounded-xl bg-white p-2" width={212} height={212} /></div>}
          <p className="mt-3 text-center text-[12px] text-[#7E8997]">Manual secret:<span className="mt-1 block break-all font-mono text-[12.5px] text-[#F4F7FA]">{secret}</span></p>
          <div className="mt-5 rounded-2xl bg-[#E8B34D]/10 px-4 py-3 ring-1 ring-[#E8B34D]/25">
            <p className="text-[12px] font-semibold text-[#E8B34D]">Recovery codes — save these now. Each works once, and they are never shown again.</p>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[13px] text-[#F4F7FA]">
              {recoveryCodes.map((c) => <span key={c}>{c}</span>)}
            </div>
          </div>
          {error && <div className={`${AUTH_ERROR} mt-4`} role="alert"><Icon name="alert" size={16} className="mt-0.5 shrink-0" /><span>{error}</span></div>}
          <div className="mb-6 mt-5">
            <label className={AUTH_LABEL} htmlFor="code">Authenticator code</label>
            <input id="code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} className={`${AUTH_INPUT} text-center font-mono text-[18px] tracking-[0.3em]`} placeholder="••••••" />
          </div>
          <button type="submit" disabled={busy} className={AUTH_BUTTON}>{busy ? "Activating…" : "Activate my account"}</button>
        </form>
      )}
      {stage === "done" && (
        <div className="py-4 text-center">
          <Icon name="check" size={28} className="mx-auto text-[#39C993]" />
          <p className="mt-3 text-[14.5px] font-semibold text-[#F4F7FA]">Account active — taking you in…</p>
        </div>
      )}
    </AuthShell>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense>
      <AcceptInviteInner />
    </Suspense>
  );
}
