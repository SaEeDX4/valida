"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import AuthShell, { AUTH_BUTTON, AUTH_ERROR, AUTH_INPUT, AUTH_LABEL } from "@/components/AuthShell";
import { Icon } from "@/components/ui";
import { apiFetch, ApiError } from "@/lib/apiClient";

type Stage = "loading" | "verify" | "enroll";

export default function MfaPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("loading");
  const [secret, setSecret] = useState("");
  const [qr, setQr] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const enroll = await apiFetch<{ enrolled: boolean; secret?: string; authUrl?: string }>("/api/auth/mfa/enroll");
        if (enroll.enrolled) {
          setStage("verify");
        } else {
          setSecret(enroll.secret ?? "");
          if (enroll.authUrl) setQr(await QRCode.toDataURL(enroll.authUrl, { margin: 1, width: 196 }));
          setStage("enroll");
        }
      } catch {
        router.replace("/login");
      }
    })();
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (stage === "enroll") {
        await apiFetch("/api/auth/mfa/enroll", { method: "POST", body: { code } });
      } else {
        await apiFetch("/api/auth/mfa/verify", { method: "POST", body: { code } });
      }
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Verification failed. Please retry.");
      setBusy(false);
    }
  };

  if (stage === "loading") {
    return (
      <AuthShell note="Management Console — two-factor verification">
        <p className="text-center text-[13.5px] text-[#B6C0CC]">Preparing verification…</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell note="Management Console — two-factor verification">
      {stage === "enroll" && (
        <div className="mb-5">
          <h2 className="text-[15px] font-semibold text-[#F4F7FA]">Set up your authenticator</h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#B6C0CC]">
            MFA enrolment is required before this account can be used. Scan the
            code with your authenticator app, then enter the 6-digit code it shows.
          </p>
          {qr && (
            <div className="mt-4 flex justify-center">
              <img src={qr} alt="TOTP enrolment QR code" className="rounded-xl bg-white p-2" width={212} height={212} />
            </div>
          )}
          <p className="mt-3 text-center text-[12px] text-[#7E8997]">
            No scanner? Enter this secret manually:
            <span className="mt-1 block break-all font-mono text-[12.5px] text-[#F4F7FA]">{secret}</span>
          </p>
        </div>
      )}
      {stage === "verify" && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl bg-[#087EF7]/10 px-4 py-3 text-[12.5px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#087EF7]/25">
          <Icon name="shield" size={16} className="mt-0.5 shrink-0 text-[#66B3FF]" />
          <span>Enter the 6-digit code from your authenticator app. A single-use recovery code (10 digits) also works — using one is recorded in the audit log.</span>
        </div>
      )}
      <form onSubmit={submit}>
        {error && (
          <div className={AUTH_ERROR} role="alert">
            <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="mb-6">
          <label className={AUTH_LABEL} htmlFor="code">Authenticator code</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" required value={code}
            onChange={(e) => setCode(e.target.value)} className={`${AUTH_INPUT} text-center font-mono text-[18px] tracking-[0.3em]`}
            placeholder="••••••" />
        </div>
        <button type="submit" disabled={busy} className={AUTH_BUTTON}>{busy ? "Verifying…" : "Verify and continue"}</button>
      </form>
    </AuthShell>
  );
}
