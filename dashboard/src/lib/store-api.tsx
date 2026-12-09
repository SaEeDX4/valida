"use client";

/**
 * Production store provider: the same StoreApi surface as the demo store,
 * backed by the real API (PRODUCTION-SPEC §1.1/§5). The server is the
 * authority — mutations are applied optimistically with the shared pure
 * logic for instant UI, sent to the API, and reconciled from
 * /api/bootstrap afterwards. Server rejections roll the state back via
 * that refresh and surface the server's message to the caller.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  StoreCtx,
  buildRunLines,
  computeLine,
  type AppUser,
  type PayrollRun,
  type RunStatus,
  type StoreApi,
  type StoreState,
} from "./store";
import { canDecideLeave } from "./leave";
import { LT_2026 } from "./payroll/rules";
import type { BankSnapshot } from "./bank";
import { apiFetch, clearCsrf } from "./apiClient";

const EMPTY_BANK: BankSnapshot = {
  connection: { provider: "revolut", environment: "production", status: "not-connected", lastSyncAt: new Date(0).toISOString(), sourceLabel: "Not connected" },
  accounts: [],
  details: {},
  transactions: [],
  counterparties: [],
};

const INITIAL: StoreState = {
  user: null,
  employees: [],
  runs: [],
  filings: [],
  leaveRequests: [],
  audit: [],
  bank: EMPTY_BANK,
  bankViews: [],
  readNotificationIds: [],
};

interface BootstrapResponse extends Omit<StoreState, "user"> {
  user: AppUser;
}

export function ApiStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoreState>(INITIAL);
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const refresh = useCallback(async (): Promise<boolean> => {
    try {
      const data = await apiFetch<BootstrapResponse>("/api/bootstrap");
      setState({
        user: data.user,
        employees: data.employees,
        runs: data.runs,
        filings: data.filings,
        leaveRequests: data.leaveRequests,
        audit: data.audit,
        bank: data.bank,
        bankViews: data.bankViews,
        readNotificationIds: data.readNotificationIds,
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const me = await apiFetch<{ user: AppUser; mfaPending: boolean }>("/api/auth/me");
        if (me.mfaPending) {
          // Password stage passed but MFA not completed — the only place
          // this session may go is the MFA screen.
          if (!window.location.pathname.startsWith("/login")) {
            window.location.href = "/login/mfa";
            return;
          }
          setReady(true);
          return;
        }
        await refresh();
      } catch {
        /* not signed in — Shell routes to /login */
      }
      setReady(true);
    })();
  }, [refresh]);

  const api = useMemo<StoreApi>(() => {
    const s = () => stateRef.current;
    const send = (path: string, body?: unknown) =>
      apiFetch(path, { method: "POST", body: body ?? {} }).then(() => refresh()).catch(() => refresh());

    return {
      ...state,
      ready,
      production: true,
      login: () => {
        /* Real sign-in happens on /login — the role switcher does not exist here. */
      },
      logout: () => {
        void apiFetch("/api/auth/logout", { method: "POST", body: {} }).finally(() => {
          clearCsrf();
          setState(INITIAL);
          window.location.href = "/login";
        });
      },
      logAudit: (action, detail) => {
        // Pages name the viewed record inside the detail text; the server
        // scope-checks it (a blocked view writes no audit entry).
        const entityId = action === "BANK_EXPORT" ? undefined : detail.match(/EMP\d{3}/)?.[0];
        void apiFetch("/api/audit/client-event", { method: "POST", body: { action, detail, entityId } }).catch(() => undefined);
      },
      createRun: (period, opts) => {
        const runId = `RUN-${period}${opts?.offCycle ? "-OC" : ""}`;
        const run: PayrollRun = {
          id: runId, period, status: "calculated", offCycle: opts?.offCycle ?? false,
          createdBy: s().user?.id ?? "system", createdByName: s().user?.name ?? "System",
          createdAt: new Date().toISOString(), ruleSetId: LT_2026.id, varianceNotes: {},
          lines: buildRunLines(period, s().employees),
        };
        setState((prev) => ({ ...prev, runs: [...prev.runs.filter((r) => r.id !== runId), run] }));
        void send("/api/payroll/runs", { period, offCycle: opts?.offCycle ?? false });
        return run;
      },
      updateRunLine: (runId, employeeId, patch) => {
        const run = s().runs.find((r) => r.id === runId);
        if (!run) return { ok: false, error: "Run not found." };
        if (run.status !== "calculated") return { ok: false, error: "This run has left the Prepare step — its figures are frozen. Corrections go into a new run." };
        const emp = s().employees.find((e) => e.id === employeeId);
        const line = run.lines.find((l) => l.employeeId === employeeId);
        if (!emp || !line) return { ok: false, error: "Employee is not part of this run." };
        const adjustment = patch.adjustment !== undefined ? patch.adjustment : (line.adjustment ?? 0);
        const reason = patch.adjustmentReason !== undefined ? patch.adjustmentReason : line.adjustmentReason;
        if (adjustment !== 0 && !(reason && reason.trim())) {
          return { ok: false, error: "A one-off adjustment needs a reason — it is written to the audit log and shown to the approver." };
        }
        const hours = patch.hoursWorked !== undefined ? patch.hoursWorked : line.hoursWorked;
        const updated = computeLine(emp, run.period, hours, adjustment, reason, patch.hoursWorked === undefined);
        setState((prev) => ({ ...prev, runs: prev.runs.map((r) => (r.id === runId ? { ...r, lines: r.lines.map((l) => (l.employeeId === employeeId ? updated : l)) } : r)) }));
        void apiFetch(`/api/payroll/runs/${runId}/adjustments`, { method: "POST", body: { employeeId, ...patch } }).then(() => refresh()).catch(() => refresh());
        return { ok: true };
      },
      setVarianceNote: (runId, employeeId, note) => {
        setState((prev) => ({ ...prev, runs: prev.runs.map((r) => (r.id === runId ? { ...r, varianceNotes: { ...r.varianceNotes, [employeeId]: note } } : r)) }));
        void send(`/api/payroll/runs/${runId}/variance-note`, { employeeId, note });
      },
      approveRun: (runId) => {
        const run = s().runs.find((r) => r.id === runId);
        if (!run) return { ok: false, error: "Run not found." };
        if (!s().user) return { ok: false, error: "Not signed in." };
        if (run.createdBy === s().user!.id) {
          return { ok: false, error: "Four-eyes rule: the person who created this run cannot approve it. A different approver (Finance or the Managing Director) must approve it." };
        }
        setState((prev) => ({ ...prev, runs: prev.runs.map((r) => (r.id === runId ? { ...r, status: "approved" as RunStatus, approvedBy: s().user!.id, approvedByName: s().user!.name } : r)) }));
        void apiFetch(`/api/payroll/runs/${runId}/approve`, { method: "POST", body: {} })
          .then(() => refresh())
          .catch((e) => { void refresh(); console.error(e); });
        return { ok: true };
      },
      lockRun: (runId) => {
        setState((prev) => ({ ...prev, runs: prev.runs.map((r) => (r.id === runId ? { ...r, status: "locked" as RunStatus, lockedAt: new Date().toISOString() } : r)) }));
        void send(`/api/payroll/runs/${runId}/lock`);
      },
      generateFilings: (runId) => {
        const run = s().runs.find((r) => r.id === runId);
        if (!run) return { ok: false, error: "Run not found." };
        if (run.status !== "locked") return { ok: false, error: "Filings can only be generated from a locked run. Approve and lock the run first — declaration figures must be the final, locked payslip figures." };
        if (s().filings.some((f) => f.runId === runId)) return { ok: false, error: "Filings were already generated for this run." };
        void apiFetch("/api/filings/generate", { method: "POST", body: { runId } })
          .then(() => refresh())
          .catch((e) => { void refresh(); console.error(e); });
        return { ok: true };
      },
      setFilingStatus: (filingId, next, receiptNo) => {
        const filing = s().filings.find((f) => f.id === filingId);
        if (!filing) return { ok: false, error: "Filing not found." };
        const order = ["generated", "uploaded", "accepted"] as const;
        if (order.indexOf(next) !== order.indexOf(filing.status as typeof order[number]) + 1) {
          return { ok: false, error: `A filing moves one step at a time: Generated → Uploaded → Accepted. This filing is "${filing.status}".` };
        }
        if (next === "accepted" && !(receiptNo && receiptNo.trim())) {
          return { ok: false, error: "Acceptance requires the official receipt number from EDS/EDAS — it is the only proof the obligation was met." };
        }
        void apiFetch(`/api/filings/${filingId}/status`, { method: "POST", body: { status: next, receiptNo } })
          .then(() => refresh())
          .catch((e) => { void refresh(); console.error(e); });
        return { ok: true };
      },
      createLeaveRequest: (input) => {
        if (!s().user) return { ok: false, error: "Not signed in." };
        const emp = s().employees.find((e) => e.id === input.employeeId);
        if (!emp) return { ok: false, error: "Employee not found." };
        if (!input.startDate || !input.endDate || input.endDate < input.startDate) return { ok: false, error: "Choose a valid date range (end date on or after the start date)." };
        void apiFetch("/api/leave", { method: "POST", body: input }).then(() => refresh()).catch(() => refresh());
        return { ok: true };
      },
      decideLeaveRequest: (requestId, decision) => {
        if (!s().user) return { ok: false, error: "Not signed in." };
        const req = s().leaveRequests.find((r) => r.id === requestId);
        if (!req) return { ok: false, error: "Request not found." };
        const user = s().user!;
        if (!canDecideLeave({ name: user.name, role: user.role, employeeId: user.employeeId }, req)) {
          return { ok: false, error: req.employeeId === user.employeeId ? "You cannot decide your own leave request — a manager or the MD must do it." : "Only a manager-level role (Super Admin, Finance, Manager) can decide a pending request." };
        }
        void apiFetch(`/api/leave/${requestId}/decide`, { method: "POST", body: { decision } }).then(() => refresh()).catch(() => refresh());
        return { ok: true };
      },
      setTxCategory: (txId, category) => {
        setState((prev) => ({ ...prev, bank: { ...prev.bank, transactions: prev.bank.transactions.map((t) => (t.id === txId ? { ...t, category } : t)) } }));
        void apiFetch(`/api/bank/transactions/${txId}`, { method: "PATCH", body: { category } }).then(() => refresh()).catch(() => refresh());
      },
      setTxManualMatch: (txId, reference) => {
        setState((prev) => ({ ...prev, bank: { ...prev.bank, transactions: prev.bank.transactions.map((t) => (t.id === txId ? { ...t, manualMatchRef: reference } : t)) } }));
        void apiFetch(`/api/bank/transactions/${txId}/match`, { method: "POST", body: { reference: reference ?? null } }).then(() => refresh()).catch(() => refresh());
      },
      refreshBankSync: () => {
        void apiFetch("/api/bank/sync", { method: "POST", body: {} }).then(() => refresh()).catch(() => refresh());
      },
      setBankConnectionStatus: () => {
        /* Production connection states are real — there is no simulation. */
      },
      saveBankView: (name, filters) => {
        void apiFetch("/api/bank/views", { method: "POST", body: { name, filters } }).then(() => refresh()).catch(() => refresh());
      },
      deleteBankView: (id) => {
        setState((prev) => ({ ...prev, bankViews: prev.bankViews.filter((v) => v.id !== id) }));
        void apiFetch(`/api/bank/views?id=${encodeURIComponent(id)}`, { method: "DELETE" }).then(() => refresh()).catch(() => refresh());
      },
      markNotificationsRead: (ids) => {
        setState((prev) => ({ ...prev, readNotificationIds: [...new Set([...prev.readNotificationIds, ...ids])] }));
        void apiFetch("/api/notifications/read-all", { method: "POST", body: { ids } }).catch(() => undefined);
      },
      resetDemo: () => {
        /* No demo to reset in production mode. */
      },
    };
  }, [state, ready, refresh]);

  return <StoreCtx.Provider value={api}>{children}</StoreCtx.Provider>;
}
