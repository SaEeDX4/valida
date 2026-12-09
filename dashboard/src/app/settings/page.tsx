"use client";
import { TAX_RULE_REGISTER, LT_2026 } from "@/lib/payroll/rules";
import { eur } from "@/lib/format";
import { Card, PageHeader, Pill, Icon } from "@/components/ui";
import UsersAdmin from "@/components/UsersAdmin";

function RuleRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 py-3">
      <div className="max-w-md">
        <div className="text-sm font-semibold text-[#F4F7FA]">{label}</div>
        {note && <div className="mt-0.5 text-[12px] leading-relaxed text-[#7E8997]">{note}</div>}
      </div>
      <div className="font-mono text-sm font-semibold text-[#F4F7FA]">{value}</div>
    </div>
  );
}

export default function SettingsPage() {
  const r = LT_2026;
  return (
    <div>
      <PageHeader title="Tax Rules & Settings"
        sub="The versioned Tax Rule Register. Rates are configuration with a source and a validity period — never constants buried in code. This page is read-only: registering a new version is a controlled, audited change." />

      <UsersAdmin />
      {TAX_RULE_REGISTER.map((rs) => (
        <Card key={rs.id} className="mb-4 overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#BED2E6]/10 bg-[#121B25] px-6 py-4 text-[#F4F7FA]">
            <Icon name="scale" size={20} className="text-[#087EF7]" />
            <div className="flex-1">
              <div className="font-semibold tracking-wide">Lithuania — {rs.id} · version {rs.version}</div>
              <div className="text-[12px] text-[#7E8997]">Effective {rs.effectiveFrom} → {rs.effectiveTo}</div>
            </div>
            <Pill tone="green">Active</Pill>
          </div>

          <div className="grid gap-x-10 px-6 py-2 lg:grid-cols-2">
            <div className="divide-y divide-[#BED2E6]/10">
              <RuleRow label="GPM — income tax bands (annual taxable income)"
                value="20% · 25% · 32%"
                note={`20% up to ${eur(83237.40)} (36 VDU) · 25% up to ${eur(138729)} (60 VDU) · 32% above`} />
              <RuleRow label="NPD — monthly tax-free allowance"
                value={`max ${eur(rs.npd.maxMonthly)}`}
                note="NPD = 747 − 0.49 × (gross − €1,153), floored at €0 (≈ €2,677). Applied ONLY on the employee's written request." />
              <RuleRow label="Minimum wage" value={`${eur(rs.minimumWage.monthly)} / mo · ${eur(rs.minimumWage.hourly)} / hr`} />
              <RuleRow label="Filing deadlines" value="15th of next month" note="GPM313 declaration + SAM notification + GPM and Sodra payments." />
            </div>
            <div className="divide-y divide-[#BED2E6]/10">
              <RuleRow label="Sodra — employee" value="19.50%" note="VSD (pension) 12.52% + PSD (health) 6.98%. Pillar II participants: +3.00%." />
              <RuleRow label="Sodra — employee annual ceiling" value={eur(rs.sodraCeilingAnnual)} note="60 VDU. Contributions stop once the year's base reaches the ceiling." />
              <RuleRow label="Sodra — employer (risk group I)" value="1.77% / 2.49%" note="1.77% indefinite contracts · 2.49% fixed-term. Uncapped." />
              <RuleRow label="Expired-rule behaviour" value="Hard stop" note="If no active RuleSet covers a payroll date, the engine refuses to calculate. Payroll never silently runs on last year's rules." />
            </div>
          </div>

          <div className="border-t border-[#BED2E6]/8 bg-[#16212D]/70 px-6 py-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Sources</div>
            <ul className="space-y-1.5">
              {rs.sources.map((s) => (
                <li key={s.label} className="flex gap-2 text-[12.5px] leading-relaxed text-[#B6C0CC]">
                  <Icon name="check" size={13} className="mt-0.5 shrink-0 text-[#39C993]" />
                  <span><b className="text-[#B6C0CC]">{s.label}:</b> {s.note}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      ))}

      <Card className="mb-4 overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#BED2E6]/10 bg-[#121B25] px-6 py-4 text-[#F4F7FA]">
          <Icon name="bank" size={20} className="text-[#087EF7]" />
          <div className="flex-1">
            <div className="font-semibold tracking-wide">Bank connection — Revolut Business (go-live)</div>
            <div className="text-[12px] text-[#7E8997]">The dashboard is built for the real Revolut API (read-only key + Ed25519 signing). Until management creates the key, the Bank page honestly shows “Not connected” and no figures. The steps below are what management must do.</div>
          </div>
          <Pill tone="amber">Not connected</Pill>
        </div>
        <div className="grid gap-x-10 px-6 py-2 lg:grid-cols-2">
          <div className="divide-y divide-[#BED2E6]/10">
            <RuleRow label="1 · Plan" value="Grow or higher" note="API access is not included in the Free plan. An admin with full account access upgrades the plan." />
            <RuleRow label="2 · Permission" value="Manage API" note="The person creating the key needs the 'Manage API' permission (Owner/Admin by default)." />
            <RuleRow label="3 · Create the key (Mode A)" value="Read-only" note="API Console → New API key → name 'valida-dashboard' → scope strictly READ. Payments are never requested — the system structurally cannot move money." />
            <RuleRow label="4 · Signing key" value="Ed25519 pair" note="Generate a fresh pair for production; the private key lives only in the server secret store, never in email, chat or this repo." />
          </div>
          <div className="divide-y divide-[#BED2E6]/10">
            <RuleRow label="5 · IP allowlist + expiry" value="Server IPs · ≤ 12 months" note="Allowlist the dashboard server's egress IPs and set the shortest workable expiry. The Bank page surfaces 'Authorisation expired' the day the key stops working." />
            <RuleRow label="6 · Webhooks" value="Transaction events" note="Register a webhook for TransactionCreated / TransactionStateChanged; a scheduled sync reconciles anything a webhook misses." />
            <RuleRow label="7 · Sandbox first, then smoke test" value="Test → live" note="Run the full flow in the Revolut sandbox, then one read-only live sync and one reconciliation pass against a locked run before declaring it live." />
            <RuleRow label="Legacy note" value="OAuth flow deprecated" note="The older OAuth/certificate connection flow is legacy — new connections use the API-key + Ed25519 signing model above." />
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-[#F4F7FA]">System settings (production)</h2>
        <div className="mt-2 grid gap-3 text-[13px] leading-relaxed text-[#B6C0CC] sm:grid-cols-2">
          <div className="flex gap-2"><Icon name="shield" size={15} className="mt-0.5 shrink-0 text-[#087EF7]" />Sign-in is invite-only: Argon2id passwords, mandatory TOTP MFA (never SMS), server-side sessions with device revocation.</div>
          <div className="flex gap-2"><Icon name="lock" size={15} className="mt-0.5 shrink-0 text-[#087EF7]" />Payroll runs as a separate subsystem with its own database, keys, logs and encrypted backups — hosted in the EEA only.</div>
          <div className="flex gap-2"><Icon name="users" size={15} className="mt-0.5 shrink-0 text-[#087EF7]" />Roles: Super Admin · Finance · Manager · Employee Self-Service. There is deliberately no accountant role — the system is autonomous, and legal responsibility for filings stays with the company.</div>
          <div className="flex gap-2"><Icon name="scroll" size={15} className="mt-0.5 shrink-0 text-[#087EF7]" />Every settings or rule change is versioned and written to the audit log with before/after values.</div>
        </div>
      </Card>
    </div>
  );
}
