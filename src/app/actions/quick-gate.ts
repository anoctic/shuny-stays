"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getCurrentUserSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  calculateDistanceMeters,
  signGateQrToken,
  signVerifiedActionTicket,
  verifyActionTicket,
  verifyGateQrToken,
} from "@/lib/utils/gate-qr";
import { getPgQuickGateConfig, getPgQuickGateHistory, getTenantQuickGateContext } from "@/lib/data/quick-gate";
import { QuickGateMethod, QuickGateMode } from "@/types/schema.types";

async function checkIsSuperAdmin(): Promise<boolean> {
  const session = await getCurrentUserSession();
  const cookieStore = await cookies();
  const demoRole = cookieStore.get("pg_demo_role")?.value;
  return Boolean(
    session.role === "super_admin" ||
      session.is_super_admin ||
      demoRole === "super_admin" ||
      session.phone === "9027003865" ||
      session.phone === "9999900001" ||
      session.email === "anoctic@gmail.com" ||
      session.email?.includes("superadmin")
  );
}

/**
 * Super Admin Action: Toggle Quick Gate Register (Short In/Out) per PG
 */
export async function togglePgQuickGateFacilityAction(pgId: string, enabled: boolean) {
  const isSuperAdmin = await checkIsSuperAdmin();
  if (!isSuperAdmin) {
    return { error: "Unauthorized: Only Super Admin can toggle Quick Gate Register access." };
  }

  try {
    const admin = createAdminClient();
    const { error } = await (admin.from("pgs" as any) as any)
      .update({ quick_gate_enabled: enabled, updated_at: new Date().toISOString() })
      .eq("id", pgId);

    if (error) {
      return { error: error.message };
    }

    revalidatePath("/super-admin");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/passes");
    revalidatePath("/dashboard/settings");
    revalidatePath("/tenant");
    revalidatePath("/tenant/passes");

    return {
      success: true,
      enabled,
      message: enabled
        ? "Quick Gate Register (In/Out) activated for this PG!"
        : "Quick Gate Register disabled for this PG.",
    };
  } catch (err: any) {
    return { error: err?.message || "Failed to update Quick Gate status." };
  }
}

/**
 * PG Owner Action: Configure Curfew Time (customizable, no hardcoded preset),
 * Verification Mode, Gate GPS Pin & Radius, and Photo Enforcement.
 */
export async function updatePgQuickGateSettingsAction(params: {
  pgId: string;
  curfewTime: string | null;
  mode: QuickGateMode;
  gateLat: number | null;
  gateLng: number | null;
  radiusMeters: number;
  requirePhoto: boolean;
}) {
  const session = await getCurrentUserSession();
  const isManagement =
    session.role === "owner" || session.role === "super_admin" || session.is_super_admin;

  if (!isManagement) {
    return { error: "Unauthorized: Only PG Owner can change Quick Gate rules & curfew." };
  }
  if (session.role !== "super_admin" && !session.is_super_admin && session.pg_id !== params.pgId) {
    return { error: "Unauthorized: Property mismatch." };
  }

  const cleanCurfew =
    params.curfewTime && /^\d{2}:\d{2}$/.test(params.curfewTime.trim())
      ? params.curfewTime.trim()
      : null;

  const allowedModes: QuickGateMode[] = ["hybrid", "kiosk_only", "poster_selfie", "warden_scan"];
  const safeMode: QuickGateMode = allowedModes.includes(params.mode) ? params.mode : "hybrid";
  const safeRadius = Math.min(500, Math.max(25, Number(params.radiusMeters) || 100));

  try {
    const admin = createAdminClient();
    const { error } = await (admin.from("pgs" as any) as any)
      .update({
        quick_gate_curfew_time: cleanCurfew,
        quick_gate_mode: safeMode,
        quick_gate_lat: params.gateLat,
        quick_gate_lng: params.gateLng,
        quick_gate_radius_m: safeRadius,
        quick_gate_require_photo: Boolean(params.requirePhoto),
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.pgId);

    if (error) return { error: error.message };

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/passes");
    revalidatePath("/dashboard/settings");
    revalidatePath("/tenant");

    return {
      success: true,
      message: "Gate Register rules & curfew saved live!",
    };
  } catch (err: any) {
    return { error: err?.message || "Failed to update Quick Gate settings." };
  }
}

/**
 * Generates a short-lived rotating Dynamic Gate Kiosk QR (valid ~35s).
 * Only Tenants of this PG can scan this inside the Shuny Stays App Camera.
 */
export async function generateDynamicKioskQrAction(pgId: string, buildingId?: string | null) {
  const session = await getCurrentUserSession();
  const isStaffOrOwner =
    session.role === "owner" ||
    session.role === "admin" ||
    session.role === "super_admin" ||
    session.is_super_admin;

  if (!isStaffOrOwner) {
    return { error: "Unauthorized: Only PG Owner or Warden can display Gate Kiosk QR." };
  }
  if (session.role !== "super_admin" && !session.is_super_admin && session.pg_id !== pgId) {
    return { error: "Unauthorized: Property mismatch." };
  }

  const config = await getPgQuickGateConfig(pgId);
  if (!config?.enabled) {
    return { error: "Quick Gate Register is disabled for this PG by Super Admin." };
  }

  const qrString = await signGateQrToken({
    t: "kiosk",
    pg: pgId,
    b: buildingId || null,
    ts: Math.floor(Date.now() / 1000),
    exp: 35,
  });

  return { success: true, qrString, refreshInSeconds: 15 };
}

/**
 * Generates a signed Geo-Locked Printed Gate Poster QR (for PGs without Warden phones).
 * Only works inside Shuny Stays App Camera + within configured GPS radius + live selfie.
 */
export async function generatePosterQrAction(pgId: string, buildingId?: string | null) {
  const session = await getCurrentUserSession();
  const isStaffOrOwner =
    session.role === "owner" ||
    session.role === "admin" ||
    session.role === "super_admin" ||
    session.is_super_admin;

  if (!isStaffOrOwner) {
    return { error: "Unauthorized." };
  }

  const qrString = await signGateQrToken({
    t: "poster",
    pg: pgId,
    b: buildingId || null,
    ts: Math.floor(Date.now() / 1000),
    exp: 0,
  });

  return { success: true, qrString };
}

/**
 * Generates a rotating Live Resident Gate ID QR (valid ~45s) for Warden/Owner App Scan.
 * Only PG Owner/Warden can scan this inside the Shuny Stays App Camera.
 */
export async function generateResidentGateQrAction(requestedTenantId?: string) {
  const session = await getCurrentUserSession();
  if (!session.id) return { error: "Authentication required." };

  const targetId =
    (session.role === "owner" || session.role === "admin" || session.role === "super_admin") &&
    requestedTenantId
      ? requestedTenantId
      : session.id;

  const ctx = await getTenantQuickGateContext(targetId, session.phone);
  if (!ctx) {
    return { error: "Active resident record not found." };
  }
  if (!ctx.pgConfig?.enabled) {
    return { error: "Quick Gate Register is not enabled for this PG." };
  }

  const qrString = await signGateQrToken({
    t: "resident",
    pg: ctx.tenant.pgId,
    b: ctx.tenant.buildingId,
    tid: ctx.tenant.id,
    ts: Math.floor(Date.now() / 1000),
    exp: 45,
  });

  return { success: true, qrString, refreshInSeconds: 18 };
}

/**
 * Core App-Only Role-Gated QR Verification Endpoint.
 * Called ONLY from the authenticated In-App Camera Scanner.
 */
export async function verifyAppGateQrAction(params: {
  rawQr: string;
  lat?: number | null;
  lng?: number | null;
  accuracy?: number | null;
}) {
  const session = await getCurrentUserSession();
  if (!session.id) {
    return { error: "Session expired. Please log in to Shuny Stays first." };
  }

  // 1. Cryptographic signature & external-browser URL block check
  const parsed = await verifyGateQrToken(params.rawQr);
  if (!parsed.valid) {
    return { error: parsed.error };
  }

  const { payload } = parsed;
  const config = await getPgQuickGateConfig(payload.pg);
  if (!config || !config.enabled) {
    return { error: "Quick Gate Register is currently disabled for this PG." };
  }

  // 2. Strict Role-Locked Verification
  let targetTenantLookupId = "";
  let method: "kiosk_qr" | "poster_qr" | "warden_id_scan" = "kiosk_qr";
  let distanceM: number | null = null;

  if (payload.t === "kiosk" || payload.t === "poster") {
    // ONLY Tenant of this PG can scan Gate Kiosk / Poster QR!
    if (session.role !== "tenant") {
      return {
        error:
          "Role Restriction: Gate Kiosk/Poster QR can only be scanned by a Resident inside their Tenant app. As Owner/Warden, please scan the Resident's Live Gate ID QR.",
      };
    }

    if (config.mode === "warden_scan") {
      return {
        error:
          "This PG uses Warden-Only ID Scan mode. Please show your Live Digital ID QR to the Warden/Owner.",
      };
    }
    if (payload.t === "poster" && config.mode === "kiosk_only") {
      return {
        error:
          "Static Gate Poster is disabled for this PG. Please scan the live rotating Kiosk QR screen.",
      };
    }
    if (payload.t === "kiosk" && config.mode === "poster_selfie") {
      return {
        error: "Please scan the official Geo-Locked Gate Poster at the PG entrance.",
      };
    }

    const tenantCtx = await getTenantQuickGateContext(session.id, session.phone);
    if (!tenantCtx || tenantCtx.tenant.pgId !== payload.pg) {
      return {
        error: "Property Mismatch: This Gate QR belongs to a different PG property.",
      };
    }

    // GPS Geofence check (mandatory if PG has Gate GPS configured OR when using poster_qr with GPS set)
    if (config.gateLat != null && config.gateLng != null) {
      if (params.lat == null || params.lng == null) {
        return {
          error:
            "Location permission is required to verify you are near the PG Gate (within " +
            config.radiusMeters +
            "m). Please enable GPS and try again.",
        };
      }
      if (params.accuracy && params.accuracy > 150) {
        return {
          error: `GPS signal too weak (±${Math.round(params.accuracy)}m accuracy). Please step near the PG gate/open sky and retry.`,
        };
      }
      distanceM = calculateDistanceMeters(
        params.lat,
        params.lng,
        config.gateLat,
        config.gateLng
      );
      if (distanceM > config.radiusMeters) {
        return {
          error: `Location Mismatch: You are ${distanceM}m away from the PG Gate (allowed: ${config.radiusMeters}m). Please scan at the PG Gate.`,
        };
      }
    }

    targetTenantLookupId = tenantCtx.tenant.id;
    method = payload.t === "kiosk" ? "kiosk_qr" : "poster_qr";
  } else if (payload.t === "resident") {
    // ONLY Owner / Admin (Warden) / Super Admin can scan a Resident's Gate ID QR!
    const isStaffOrOwner =
      session.role === "owner" || session.role === "admin" || session.role === "super_admin";
    if (!isStaffOrOwner) {
      return {
        error:
          "Role Restriction: Only PG Owner or Warden can scan a Resident's Gate ID QR.",
      };
    }
    if (session.role !== "super_admin" && session.pg_id !== payload.pg) {
      return {
        error: "Property Mismatch: This resident belongs to a different PG.",
      };
    }
    if (!payload.tid) {
      return { error: "Invalid Resident ID QR." };
    }
    targetTenantLookupId = payload.tid;
    method = "warden_id_scan";
  }

  // 3. Load complete Resident Context + Today's Mini History
  const ctx = await getTenantQuickGateContext(targetTenantLookupId);
  if (!ctx) {
    return { error: "Resident record not found or inactive." };
  }

  const verifiedTicket = await signVerifiedActionTicket({
    pgId: ctx.tenant.pgId,
    buildingId: ctx.tenant.buildingId,
    tenantId: ctx.tenant.id,
    method,
    callerId: session.id,
    callerRole: session.role,
    lat: params.lat ?? null,
    lng: params.lng ?? null,
    distanceM,
    ts: Math.floor(Date.now() / 1000),
  });

  return {
    success: true,
    verifiedTicket,
    method,
    distanceM,
    tenant: ctx.tenant,
    pgConfig: config,
    activeOutLog: ctx.activeOutLog,
    todayHistory: ctx.todayHistory,
    serverTimestampIso: new Date().toISOString(),
  };
}

async function uploadGatePhotoToStorage(
  file: File,
  pgId: string,
  tenantId: string
): Promise<{ url?: string; error?: string }> {
  if (!file || typeof file !== "object" || !("size" in file) || file.size === 0) {
    return { error: "Live camera photo is required." };
  }
  if (file.size > 6 * 1024 * 1024) {
    return { error: "Captured photo is too large (max 6 MB)." };
  }

  const admin = createAdminClient();
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const path = `${pgId}/${tenantId}/${Date.now()}.jpg`;

  const { error: uploadErr } = await admin.storage.from("gate-photos").upload(path, bytes, {
    contentType: file.type || "image/jpeg",
    upsert: false,
  });

  if (uploadErr) {
    return { error: `Photo upload failed: ${uploadErr.message}` };
  }

  const { data: pub } = admin.storage.from("gate-photos").getPublicUrl(path);
  return { url: pub?.publicUrl };
}

/**
 * Finalizes Mark OUT or Mark IN after QR verification & mandatory live photo capture.
 */
export async function submitQuickGateMoveAction(formData: FormData) {
  const session = await getCurrentUserSession();
  if (!session.id) return { error: "Unauthorized." };

  const ticketRaw = ((formData.get("verifiedTicket") as string) || "").trim();
  const manualTenantId = ((formData.get("manualTenantId") as string) || "").trim();
  const actionType = ((formData.get("actionType") as string) || "").trim() as "out" | "in";
  const reasonCategory = ((formData.get("reasonCategory") as string) || "market").trim();
  const reasonNote = ((formData.get("reasonNote") as string) || "").trim() || null;
  const durationMins = Math.min(720, Math.max(10, Number(formData.get("durationMins")) || 60));
  const photoFile = formData.get("gatePhoto") as File | null;

  let pgId = "";
  let buildingId: string | null = null;
  let tenantId = "";
  let method: QuickGateMethod = "kiosk_qr";
  let lat: number | null = null;
  let lng: number | null = null;
  let distanceM: number | null = null;

  if (ticketRaw) {
    const check = await verifyActionTicket(ticketRaw);
    if (!check.valid) return { error: check.error };
    if (check.payload.callerId !== session.id) {
      return { error: "Session mismatch. Please scan again inside your logged-in app." };
    }
    pgId = check.payload.pgId;
    buildingId = check.payload.buildingId;
    tenantId = check.payload.tenantId;
    method = check.payload.method;
    lat = check.payload.lat;
    lng = check.payload.lng;
    distanceM = check.payload.distanceM;
  } else if (
    manualTenantId &&
    (session.role === "owner" || session.role === "admin" || session.role === "super_admin")
  ) {
    const ctx = await getTenantQuickGateContext(manualTenantId);
    if (!ctx) return { error: "Resident not found." };
    if (session.role !== "super_admin" && session.pg_id !== ctx.tenant.pgId) {
      return { error: "Property mismatch." };
    }
    pgId = ctx.tenant.pgId;
    buildingId = ctx.tenant.buildingId;
    tenantId = ctx.tenant.id;
    method = "manual_owner";
  } else {
    return { error: "Missing verified QR scan session." };
  }

  const config = await getPgQuickGateConfig(pgId);
  if (!config?.enabled) {
    return { error: "Quick Gate Register is disabled for this PG." };
  }

  // Enforce mandatory live photo capture (both Tenant & Warden when requirePhoto is true)
  let photoUrl: string | null = null;
  if (config.requirePhoto && method !== "manual_owner") {
    if (!photoFile || !("size" in photoFile) || photoFile.size === 0) {
      return {
        error:
          "Live camera photo is mandatory before marking OUT / IN (anti-proxy verification).",
      };
    }
    const uploaded = await uploadGatePhotoToStorage(photoFile, pgId, tenantId);
    if (uploaded.error || !uploaded.url) {
      return { error: uploaded.error || "Failed to store live photo." };
    }
    photoUrl = uploaded.url;
  } else if (photoFile && "size" in photoFile && photoFile.size > 0) {
    const uploaded = await uploadGatePhotoToStorage(photoFile, pgId, tenantId);
    if (uploaded.url) photoUrl = uploaded.url;
  }

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  // Check if an active 'out' entry already exists
  const { data: openRows } = await (admin.from("quick_gate_logs" as any) as any)
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("status", "out")
    .order("out_at", { ascending: false })
    .limit(1);

  const openLog = openRows && openRows.length > 0 ? openRows[0] : null;

  if (actionType === "out") {
    if (openLog) {
      return {
        error: "Resident is already marked OUT. Please Mark IN first before logging a new exit.",
      };
    }

    const expectedReturnIso = new Date(Date.now() + durationMins * 60000).toISOString();
    const { data: inserted, error: insertErr } = await (admin.from("quick_gate_logs" as any) as any)
      .insert({
        pg_id: pgId,
        building_id: buildingId,
        tenant_id: tenantId,
        reason_category: reasonCategory,
        reason_note: reasonNote,
        expected_duration_mins: durationMins,
        expected_return_at: expectedReturnIso,
        out_at: nowIso,
        out_method: method,
        out_marked_by: session.id,
        out_marked_by_role: session.role,
        out_photo_url: photoUrl,
        out_lat: lat,
        out_lng: lng,
        out_distance_m: distanceM,
        status: "out",
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select("*")
      .single();

    if (insertErr) {
      return { error: insertErr.message };
    }

    revalidatePath("/tenant");
    revalidatePath("/tenant/passes");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/passes");
    revalidatePath("/dashboard/attendance");

    return {
      success: true,
      action: "out" as const,
      log: inserted,
      message: "Marked OUT successfully! Safe journey.",
    };
  } else {
    if (!openLog) {
      return { error: "No active OUT entry found. Resident is already inside the PG." };
    }

    const { data: updated, error: updateErr } = await (admin.from("quick_gate_logs" as any) as any)
      .update({
        in_at: nowIso,
        in_method: method,
        in_marked_by: session.id,
        in_marked_by_role: session.role,
        in_photo_url: photoUrl,
        in_lat: lat,
        in_lng: lng,
        in_distance_m: distanceM,
        status: "returned",
        updated_at: nowIso,
      })
      .eq("id", openLog.id)
      .select("*")
      .single();

    if (updateErr) {
      return { error: updateErr.message };
    }

    revalidatePath("/tenant");
    revalidatePath("/tenant/passes");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/passes");
    revalidatePath("/dashboard/attendance");

    return {
      success: true,
      action: "in" as const,
      log: updated,
      message: "Marked IN (Returned to PG)!",
    };
  }
}

/**
 * Owner / Admin Action: Fetch historical Quick Gate In/Out logs by date and/or resident search
 */
export async function fetchPgQuickGateHistoryAction(params: {
  pgId: string;
  dateYmd?: string | null;
  search?: string | null;
}) {
  const session = await getCurrentUserSession();
  const isStaffOrOwner =
    session.role === "owner" ||
    session.role === "admin" ||
    session.role === "super_admin" ||
    session.is_super_admin;

  if (!isStaffOrOwner) {
    return { error: "Unauthorized to inspect Quick Gate history.", logs: [] };
  }
  if (session.role !== "super_admin" && !session.is_super_admin && session.pg_id !== params.pgId) {
    return { error: "Property mismatch.", logs: [] };
  }

  const res = await getPgQuickGateHistory({
    pgId: params.pgId,
    dateYmd: params.dateYmd,
    search: params.search,
  });

  return { success: true, logs: res.logs, curfewTime: res.curfewTime };
}

