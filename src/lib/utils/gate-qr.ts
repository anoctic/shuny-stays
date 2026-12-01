/**
 * Cryptographic App-Locked QR Payloads & Geospatial/Curfew Helpers
 *
 * All Quick Gate QR codes encode opaque app-only prefixes (`SHUNY:KIOSK:v1:...`,
 * `SHUNY:POSTER:v1:...`, `SHUNY:RESIDENT:v1:...`) signed with HMAC-SHA256.
 * External browsers / native phone cameras see only opaque strings and cannot
 * open URLs or control Mark IN / Mark OUT outside the authenticated app scanner.
 */

export type GateQrKind = "kiosk" | "poster" | "resident";

export interface GateQrPayload {
  t: GateQrKind;
  pg: string;
  b?: string | null;
  tid?: string | null;
  ts: number; // unix seconds
  exp?: number; // validity window in seconds (0 = permanent poster)
}

function getSigningSecret(): string {
  return (
    process.env.GATE_QR_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "shunystays-gate-default-hmac-key"
  );
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64u: string): string {
  const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64u.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await globalThis.crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

export async function signGateQrToken(payload: GateQrPayload): Promise<string> {
  const prefix =
    payload.t === "kiosk"
      ? "SHUNY:KIOSK:v1:"
      : payload.t === "poster"
      ? "SHUNY:POSTER:v1:"
      : "SHUNY:RESIDENT:v1:";
  const body = toBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(`${prefix}${body}`, getSigningSecret());
  return `${prefix}${body}.${sig}`;
}

export async function verifyGateQrToken(
  rawQr: string
): Promise<{ valid: true; payload: GateQrPayload } | { valid: false; error: string }> {
  const trimmed = (rawQr || "").trim();
  if (!trimmed) {
    return { valid: false, error: "Empty QR code scanned." };
  }

  // Explicitly block external http(s) URLs from being used as Quick Gate triggers
  if (/^https?:\/\//i.test(trimmed)) {
    return {
      valid: false,
      error:
        "External web link QR detected! Quick In/Out works ONLY with Shuny Stays App-Locked Gate QR codes.",
    };
  }

  let prefix = "";
  if (trimmed.startsWith("SHUNY:KIOSK:v1:")) prefix = "SHUNY:KIOSK:v1:";
  else if (trimmed.startsWith("SHUNY:POSTER:v1:")) prefix = "SHUNY:POSTER:v1:";
  else if (trimmed.startsWith("SHUNY:RESIDENT:v1:")) prefix = "SHUNY:RESIDENT:v1:";
  else {
    return {
      valid: false,
      error: "Unrecognized QR code. Please scan an official Shuny Stays Gate QR or Resident Gate ID.",
    };
  }

  const rest = trimmed.slice(prefix.length);
  const dotIdx = rest.lastIndexOf(".");
  if (dotIdx <= 0) {
    return { valid: false, error: "Corrupted Shuny Stays Gate QR signature." };
  }

  const body = rest.slice(0, dotIdx);
  const providedSig = rest.slice(dotIdx + 1);
  const expectedSig = await hmacSha256Hex(`${prefix}${body}`, getSigningSecret());

  if (providedSig !== expectedSig) {
    return { valid: false, error: "Invalid or tampered Gate QR signature." };
  }

  try {
    const payload = JSON.parse(fromBase64Url(body)) as GateQrPayload;
    if (!payload?.t || !payload?.pg) {
      return { valid: false, error: "Malformed Gate QR payload." };
    }

    // Check expiry for dynamic rotating QRs (kiosk = 35s grace, resident = 45s grace)
    if (payload.exp && payload.exp > 0) {
      const nowSec = Math.floor(Date.now() / 1000);
      if (nowSec - payload.ts > payload.exp) {
        return {
          valid: false,
          error:
            "This dynamic QR expired! Please scan the latest live QR on the screen (anti-screenshot protection).",
        };
      }
    }

    return { valid: true, payload };
  } catch {
    return { valid: false, error: "Unable to decode Gate QR payload." };
  }
}

/**
 * Haversine distance in meters between two lat/lng coordinates.
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Evaluates whether an active 'out' log is overdue based on expected return time
 * OR the PG owner's configured curfew time (in IST, Asia/Kolkata).
 */
export function evaluateQuickGateOverdue(params: {
  status: string;
  outAt: string;
  expectedReturnAt?: string | null;
  curfewTimeHHmm?: string | null;
}): { isOverdue: boolean; reason: string | null } {
  if (params.status !== "out") {
    return { isOverdue: false, reason: null };
  }

  const now = new Date();

  // 1. Check Expected Return ETA
  if (params.expectedReturnAt) {
    const expMs = new Date(params.expectedReturnAt).getTime();
    if (!isNaN(expMs) && now.getTime() > expMs) {
      const lateMins = Math.max(1, Math.round((now.getTime() - expMs) / 60000));
      return {
        isOverdue: true,
        reason: `ETA exceeded by ${lateMins >= 60 ? `${Math.floor(lateMins / 60)}h ${lateMins % 60}m` : `${lateMins}m`}`,
      };
    }
  }

  // 2. Check PG Owner's Custom Curfew Time (only if owner configured one!)
  if (params.curfewTimeHHmm && /^\d{2}:\d{2}$/.test(params.curfewTimeHHmm)) {
    const [cH, cM] = params.curfewTimeHHmm.split(":").map(Number);
    // Current IST time components
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const nowH = Number(parts.find((p) => p.type === "hour")?.value || "0");
    const nowM = Number(parts.find((p) => p.type === "minute")?.value || "0");

    // Check if tenant exited today or earlier and current time is past curfew
    const outDateIst = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
    }).format(new Date(params.outAt));
    const todayIst = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
    }).format(now);

    if (outDateIst < todayIst) {
      return { isOverdue: true, reason: `Past ${params.curfewTimeHHmm} curfew (out since previous day)` };
    }

    const nowTotalMins = nowH * 60 + nowM;
    const curfewTotalMins = cH * 60 + cM;
    // Curfew applies if current IST time >= curfew and curfew is evening/night (>= 18:00) OR out was before curfew
    if (nowTotalMins >= curfewTotalMins && curfewTotalMins >= 12 * 60) {
      return { isOverdue: true, reason: `Past PG Curfew (${params.curfewTimeHHmm})` };
    }
  }

  return { isOverdue: false, reason: null };
}

export interface VerifiedScanTicketPayload {
  pgId: string;
  buildingId: string | null;
  tenantId: string;
  method: "kiosk_qr" | "poster_qr" | "warden_id_scan";
  callerId: string;
  callerRole: string;
  lat: number | null;
  lng: number | null;
  distanceM: number | null;
  ts: number;
}

export async function signVerifiedActionTicket(
  payload: VerifiedScanTicketPayload
): Promise<string> {
  const body = toBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(`SHUNY:TICKET:v1:${body}`, getSigningSecret());
  return `${body}.${sig}`;
}

export async function verifyActionTicket(
  ticket: string
): Promise<{ valid: true; payload: VerifiedScanTicketPayload } | { valid: false; error: string }> {
  const dotIdx = (ticket || "").lastIndexOf(".");
  if (dotIdx <= 0) {
    return { valid: false, error: "Invalid gate verification session." };
  }
  const body = ticket.slice(0, dotIdx);
  const sig = ticket.slice(dotIdx + 1);
  const expected = await hmacSha256Hex(`SHUNY:TICKET:v1:${body}`, getSigningSecret());
  if (sig !== expected) {
    return { valid: false, error: "Tampered gate verification ticket." };
  }
  try {
    const payload = JSON.parse(fromBase64Url(body)) as VerifiedScanTicketPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    // Ticket stays valid for 180s while user selects reason & snaps live camera photo
    if (nowSec - payload.ts > 180) {
      return { valid: false, error: "Scan session timed out. Please re-scan the QR code." };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, error: "Corrupted gate verification ticket." };
  }
}

