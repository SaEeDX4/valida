"use client";
import React, { useCallback, useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { Card, GhostButton, Icon, PageHeader } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { apiFetch, ApiError } from "@/lib/apiClient";

interface DeviceRow {
  id: string;
  deviceLabel: string;
  ip: string;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
}

export default function SecuritySettingsPage() {
  const store = useStore();
  const toast = useToast();
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [totp, setTotp] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ sessions: DeviceRow[] }>("/api/auth/sessions");
      setDevices(data.sessions);
    } catch { /* handled by empty state */ }
  }, []);

  useEffect(() => { if (store.production) void load(); }, [store.production, load]);

  const revoke = async (id: string) => {
    try {
      await apiFetch(`/api/auth/sessions/${id}`, { method: "DELETE" });
      toast.show("Session revoked — that device must sign in again.");
      void load();
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Could not revoke the session.");
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/api/auth/password", { method: "POST", body: { currentPassword: currentPw, newPassword: newPw, totpCode: totp } });
      toast.show("Password changed. Your other sessions were revoked.");
      setCurrentPw(""); setNewPw(""); setTotp("");
      void load();
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Password change failed.");
    }
    setBusy(false);
  };

  if (!store.production) {
    return (
      <div>
        <PageHeader title="Devices & password" sub="Available in the production build — the demo build uses the role switcher." />
      </div>
    );
  }

  const input = "w-full rounded-xl bg-[#121B25] px-4 py-2.5 text-[13.5px] text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 outline-none focus:ring-[#087EF7]/60";
  const label = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7E8997]";

  return (
    <div>
      <PageHeader title="Devices & password" sub="Your signed-in devices and password. Revoking a device signs it out immediately." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="border-b border-[#BED2E6]/10 px-5 py-3.5 text-[13.5px] font-semibold text-[#F4F7FA]">Signed-in devices</div>
          {devices.length === 0 ? (
            <p className="px-5 py-4 text-[13px] text-[#7E8997]">No active sessions found.</p>
          ) : (
            <ul className="divide-y divide-[#BED2E6]/8">
              {devices.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-5 py-3.5">
                  <Icon name="monitor" size={17} className="shrink-0 text-[#7E8997]" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-medium text-[#F4F7FA]">
                      {d.deviceLabel} {d.current && <span className="ml-1 rounded-full bg-[#39C993]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[#39C993] ring-1 ring-inset ring-[#39C993]/30">This device</span>}
                    </div>
                    <div className="text-[12px] text-[#7E8997]">IP {d.ip} · last active {new Date(d.lastSeenAt).toLocaleString("en-GB")}</div>
                  </div>
                  {!d.current && <GhostButton onClick={() => void revoke(d.id)}>Revoke</GhostButton>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <div className="border-b border-[#BED2E6]/10 px-5 py-3.5 text-[13.5px] font-semibold text-[#F4F7FA]">Change password</div>
          <div className="p-5">
          <form onSubmit={changePassword} className="space-y-4">
            <div><label className={label} htmlFor="cpw">Current password</label><input id="cpw" type="password" autoComplete="current-password" required value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className={input} /></div>
            <div><label className={label} htmlFor="npw">New password (min 12 characters)</label><input id="npw" type="password" autoComplete="new-password" required value={newPw} onChange={(e) => setNewPw(e.target.value)} className={input} /></div>
            <div><label className={label} htmlFor="totp">Current authenticator code</label><input id="totp" inputMode="numeric" autoComplete="one-time-code" required value={totp} onChange={(e) => setTotp(e.target.value)} className={input} /></div>
            <p className="text-[12px] leading-relaxed text-[#7E8997]">A password change revokes every other session and is written to the audit log.</p>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#087EF7] px-4 py-2.5 text-[13.5px] font-semibold text-white transition hover:bg-[#087EF7]/85 disabled:opacity-50">{busy ? "Changing…" : "Change password"}</button>
          </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
