export function eur(n: number): string {
  return new Intl.NumberFormat("lt-LT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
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
