"use client";
import React, { useCallback, useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { Card, GhostButton, Pill } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { apiFetch, ApiError } from "@/lib/apiClient";

interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  mfaEnrolled: boolean;
  employeeId: string | null;
  lastLoginAt: string | null;
  lockedUntil: string | null;
}

const ROLES = ["Super Admin", "Finance", "Manager", "Employee"];

/**
 * Users & access (production only): invite-only account management.
 * Invites are created by a Super Admin; when SMTP is not configured the
 * acceptance link is shown here once so it can be handed over securely —
 * the system never pretends an email was sent.
 */
export default function UsersAdmin() {
  const store = useStore();
  const toast = useToast();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("Employee");
  const [employeeId, setEmployeeId] = useState("");
  const [acceptUrl, setAcceptUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ users: AdminUser[] }>("/api/admin/users");
      setUsers(data.users);
    } catch { /* Super Admin only — component is only rendered for them */ }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAcceptUrl(null);
    try {
      const res = await apiFetch<{ emailed: boolean; acceptUrl?: string }>("/api/admin/invites", {
        method: "POST",
        body: { email, name, role, employeeId: employeeId || undefined },
      });
      if (res.emailed) toast.show("Invitation email sent.");
      else if (res.acceptUrl) { setAcceptUrl(res.acceptUrl); toast.show("Invitation created — email is not configured, share the link securely."); }
      setEmail(""); setName("");
      void load();
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Invite failed.");
    }
    setBusy(false);
  };

  const act = async (id: string, action: "reset-mfa" | "suspend" | "revoke-sessions", label: string) => {
    try {
      await apiFetch(`/api/admin/users/${id}/${action}`, { method: "POST", body: {} });
      toast.show(label);
      void load();
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Action failed.");
    }
  };

  if (!store.production || store.user?.role !== "Super Admin") return null;

  const input = "rounded-xl bg-[#121B25] px-3.5 py-2.5 text-[13.5px] text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 outline-none focus:ring-[#087EF7]/60";
  const labelCls = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7E8997]";

  return (
    <Card className="mb-5 p-6">
      <h2 className="mb-3 text-[15px] font-semibold text-[#F4F7FA]">Users &amp; access — invite-only accounts</h2>
      <p className="mb-4 text-[12.5px] leading-relaxed text-[#B6C0CC]">
        There is no public registration. Accounts are created only by invitation, every account must enrol
        MFA before first use, and every administrative action is written to the audit log.
      </p>
      <form onSubmit={invite} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div><label className={labelCls} htmlFor="inv-email">Email</label><input id="inv-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} w-full`} /></div>
        <div><label className={labelCls} htmlFor="inv-name">Full name</label><input id="inv-name" required value={name} onChange={(e) => setName(e.target.value)} className={`${input} w-full`} /></div>
        <div><label className={labelCls} htmlFor="inv-role">Role</label>
          <select id="inv-role" value={role} onChange={(e) => setRole(e.target.value)} className={`${input} w-full`}>
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div><label className={labelCls} htmlFor="inv-emp">Linked employee (optional)</label>
          <select id="inv-emp" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={`${input} w-full`}>
            <option value="">— none —</option>
            {store.employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.id} · {emp.firstName} {emp.lastName}</option>)}
          </select>
        </div>
        <div className="flex items-end"><button type="submit" disabled={busy} className="w-full rounded-xl bg-[#087EF7] px-4 py-2.5 text-[13.5px] font-semibold text-white transition hover:bg-[#087EF7]/85 disabled:opacity-50">{busy ? "Sending…" : "Send invitation"}</button></div>
      </form>
      {acceptUrl && (
        <div className="mt-4 rounded-2xl bg-[#E8B34D]/10 px-4 py-3 ring-1 ring-[#E8B34D]/25">
          <p className="text-[12px] font-semibold text-[#E8B34D]">Email is not configured on this service — hand this one-time link to the invitee over a secure channel (valid 72 hours):</p>
          <p className="mt-1.5 break-all font-mono text-[12px] text-[#F4F7FA]">{acceptUrl}</p>
        </div>
      )}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.08em] text-[#7E8997]">
              <th className="pb-2 pr-3 font-semibold">User</th><th className="pb-2 pr-3 font-semibold">Role</th>
              <th className="pb-2 pr-3 font-semibold">Status</th><th className="pb-2 pr-3 font-semibold">MFA</th>
              <th className="pb-2 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-[#BED2E6]/8 align-middle">
                <td className="py-2.5 pr-3"><div className="font-medium text-[#F4F7FA]">{u.name}</div><div className="text-[12px] text-[#7E8997]">{u.email}{u.employeeId ? ` · ${u.employeeId}` : ""}</div></td>
                <td className="py-2.5 pr-3 text-[#B6C0CC]">{u.role}</td>
                <td className="py-2.5 pr-3">{u.lockedUntil && new Date(u.lockedUntil) > new Date() ? <Pill tone="red">Locked</Pill> : u.status === "active" ? <Pill tone="green">Active</Pill> : u.status === "invited" ? <Pill tone="amber">Invited</Pill> : <Pill tone="neutral">{u.status}</Pill>}</td>
                <td className="py-2.5 pr-3">{u.mfaEnrolled ? <Pill tone="green">Enrolled</Pill> : <Pill tone="neutral">Not enrolled</Pill>}</td>
                <td className="py-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    <GhostButton onClick={() => void act(u.id, "reset-mfa", "MFA reset — the user must re-enrol at next sign-in.")}>Reset MFA</GhostButton>
                    <GhostButton onClick={() => void act(u.id, "revoke-sessions", "All sessions revoked.")}>Revoke sessions</GhostButton>
                    {u.status !== "suspended" && <GhostButton onClick={() => void act(u.id, "suspend", "User suspended and signed out everywhere.")}>Suspend</GhostButton>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
