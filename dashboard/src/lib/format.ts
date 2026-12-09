export function eur(n: number): string {
  return money(n, "EUR");
}

/** Currency-aware money formatting — one formatter for every currency so a
 *  figure reads identically wherever it appears (NN/g consistency rule). */
export function money(n: number, currency: string): string {
  return new Intl.NumberFormat("lt-LT", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

/** Plain number with LT grouping, 2dp — for table cells where the currency
 *  is carried by the column/account context. */
export function num(n: number): string {
  return new Intl.NumberFormat("lt-LT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "2 min ago" / "3 h ago" / a date beyond a day — for sync timestamps. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const secs = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  if (secs < 60) return "just now";
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return fmtDateTime(iso);
}

export function maskIban(iban: string): string {
  const clean = iban.replace(/\s/g, "");
  if (clean.length <= 8) return clean;
  return `${clean.slice(0, 4)} •••• •••• •••• ${clean.slice(-4)}`;
}

export function fmtDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function daysUntil(date: Date): number {
  const now = new Date();
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const b = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

/** Next statutory filing deadline: the 15th of the month after the current payroll month. */
export function nextFilingDeadline(from: Date = new Date()): Date {
  return new Date(from.getFullYear(), from.getMonth() + 1, 15);
}

/** Next pay date: last day of the current month (Valida pays monthly, in arrears). */
export function nextPayDate(from: Date = new Date()): Date {
  return new Date(from.getFullYear(), from.getMonth() + 1, 0);
}

export function currentPeriod(from: Date = new Date()): string {
  return `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}`;
}

export function payslipId(period: string, employeeId: string): string {
  return `PS-${period}-${employeeId}`;
}

export function periodLabel(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}
