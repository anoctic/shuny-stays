const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

/**
 * Deterministic date formatter safe for Next.js SSR and CSR.
 * Avoids browser vs Node toLocaleDateString ICU discrepancies.
 */
export function formatDeterministicDate(input: string | Date | null | undefined): string {
  if (!input) return "";
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return "";
  const day = String(d.getDate()).padStart(2, "0");
  const month = MONTH_NAMES[d.getMonth()] || "Jan";
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDeterministicShortDate(input: string | Date | null | undefined): string {
  if (!input) return "";
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return "";
  const day = String(d.getDate()).padStart(2, "0");
  const month = MONTH_NAMES[d.getMonth()] || "Jan";
  return `${day} ${month}`;
}

/**
 * Deterministic IST time formatter (e.g. "05:14 PM") safe for SSR & CSR.
 */
export function formatDeterministicIstTime(input: string | Date | null | undefined): string {
  if (!input) return "--:--";
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return "--:--";
  // Shift UTC ms by +05:30 (19800000 ms) to avoid locale/ICU differences across Node vs Browser
  const ist = new Date(d.getTime() + 19800000);
  const h24 = ist.getUTCHours();
  const m = String(ist.getUTCMinutes()).padStart(2, "0");
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = String(h24 % 12 === 0 ? 12 : h24 % 12).padStart(2, "0");
  return `${h12}:${m} ${suffix}`;
}

