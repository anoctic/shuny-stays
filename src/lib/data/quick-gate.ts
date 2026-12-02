import { createAdminClient } from "@/lib/supabase/admin";
import { QuickGateLog, QuickGatePgConfig } from "@/types/schema.types";
import { evaluateQuickGateOverdue } from "@/lib/utils/gate-qr";

export async function getPgQuickGateConfig(pgId: string): Promise<QuickGatePgConfig | null> {
  if (!pgId) return null;
  try {
    const admin = createAdminClient();
    const { data, error } = await (admin.from("pgs" as any) as any)
      .select(`
        id,
        name,
        quick_gate_enabled,
        quick_gate_curfew_time,
        quick_gate_mode,
        quick_gate_lat,
        quick_gate_lng,
        quick_gate_radius_m,
        quick_gate_require_photo
      `)
      .eq("id", pgId)
      .maybeSingle();

    if (error || !data) return null;

    return {
      pgId: data.id,
      pgName: data.name || "PG Property",
      enabled: data.quick_gate_enabled === true,
      curfewTime: data.quick_gate_curfew_time || null,
      mode: (data.quick_gate_mode || "hybrid") as any,
      gateLat: data.quick_gate_lat ?? null,
      gateLng: data.quick_gate_lng ?? null,
      radiusMeters: Number(data.quick_gate_radius_m) || 100,
      requirePhoto: data.quick_gate_require_photo !== false,
    };
  } catch (err) {
    console.warn("getPgQuickGateConfig error:", err);
    return null;
  }
}

function getTodayIstStartIso(): string {
  const todayIst = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  return `${todayIst}T00:00:00+05:30`;
}

function enrichLogRow(row: any, curfewTimeHHmm?: string | null): QuickGateLog {
  const tenantObj = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants;
  const roomObj = tenantObj?.rooms
    ? Array.isArray(tenantObj.rooms)
      ? tenantObj.rooms[0]
      : tenantObj.rooms
    : null;
  const bedObj = tenantObj?.beds
    ? Array.isArray(tenantObj.beds)
      ? tenantObj.beds[0]
      : tenantObj.beds
    : null;
  const bldgObj = tenantObj?.buildings
    ? Array.isArray(tenantObj.buildings)
      ? tenantObj.buildings[0]
      : tenantObj.buildings
    : null;

  const overdue = evaluateQuickGateOverdue({
    status: row.status,
    outAt: row.out_at,
    expectedReturnAt: row.expected_return_at,
    curfewTimeHHmm,
  });

  return {
    id: row.id,
    pg_id: row.pg_id,
    building_id: row.building_id || tenantObj?.building_id || null,
    tenant_id: row.tenant_id,
    tenant_name: tenantObj?.full_name || "Resident",
    tenant_phone: tenantObj?.phone || null,
    tenant_photo_url: tenantObj?.profile_photo_url || null,
    room_number: roomObj?.room_number || "Room",
    bed_name: bedObj?.bed_name || "Bed",
    building_name: bldgObj?.name || "Main Block",
    reason_category: row.reason_category || "market",
    reason_note: row.reason_note || null,
    expected_duration_mins: Number(row.expected_duration_mins) || 60,
    expected_return_at: row.expected_return_at || null,
    out_at: row.out_at,
    out_method: row.out_method,
    out_marked_by: row.out_marked_by || null,
    out_marked_by_role: row.out_marked_by_role || null,
    out_photo_url: row.out_photo_url || null,
    out_lat: row.out_lat ?? null,
    out_lng: row.out_lng ?? null,
    out_distance_m: row.out_distance_m ?? null,
    in_at: row.in_at || null,
    in_method: row.in_method || null,
    in_marked_by: row.in_marked_by || null,
    in_marked_by_role: row.in_marked_by_role || null,
    in_photo_url: row.in_photo_url || null,
    in_lat: row.in_lat ?? null,
    in_lng: row.in_lng ?? null,
    in_distance_m: row.in_distance_m ?? null,
    status: row.status,
    is_overdue: overdue.isOverdue,
    overdue_reason: overdue.reason,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function getTenantQuickGateContext(tenantOrUserId: string, phone?: string | null) {
  try {
    const admin = createAdminClient();
    let tenant: any = null;

    const { data: direct } = await (admin.from("tenants" as any) as any)
      .select(`
        id, pg_id, building_id, full_name, phone, profile_photo_url, is_active,
        buildings(name), rooms(room_number), beds(bed_name)
      `)
      .or(`id.eq.${tenantOrUserId},user_id.eq.${tenantOrUserId}`)
      .order("is_active", { ascending: false })
      .limit(1)
      .maybeSingle();

    tenant = direct;

    if (!tenant && phone) {
      const clean = phone.replace(/\D/g, "").slice(-10);
      if (clean.length === 10) {
        const { data: byPhone } = await (admin.from("tenants" as any) as any)
          .select(`
            id, pg_id, building_id, full_name, phone, profile_photo_url, is_active,
            buildings(name), rooms(room_number), beds(bed_name)
          `)
          .ilike("phone", `%${clean}`)
          .order("is_active", { ascending: false })
          .limit(1)
          .maybeSingle();
        tenant = byPhone;
      }
    }

    if (!tenant) {
      return null;
    }

    const pgConfig = await getPgQuickGateConfig(tenant.pg_id);
    const todayStart = getTodayIstStartIso();

    const [{ data: activeRows }, { data: todayRows }] = await Promise.all([
      (admin.from("quick_gate_logs" as any) as any)
        .select("*")
        .eq("tenant_id", tenant.id)
        .eq("status", "out")
        .order("out_at", { ascending: false })
        .limit(1),
      (admin.from("quick_gate_logs" as any) as any)
        .select("*")
        .eq("tenant_id", tenant.id)
        .gte("out_at", todayStart)
        .order("out_at", { ascending: false })
        .limit(15),
    ]);

    const roomObj = Array.isArray(tenant.rooms) ? tenant.rooms[0] : tenant.rooms;
    const bedObj = Array.isArray(tenant.beds) ? tenant.beds[0] : tenant.beds;
    const bldgObj = Array.isArray(tenant.buildings) ? tenant.buildings[0] : tenant.buildings;

    const enrichTenantLog = (r: any): QuickGateLog => ({
      ...r,
      tenant_name: tenant.full_name,
      tenant_phone: tenant.phone,
      tenant_photo_url: tenant.profile_photo_url,
      room_number: roomObj?.room_number || "Room",
      bed_name: bedObj?.bed_name || "Bed",
      building_name: bldgObj?.name || "Main Block",
      ...(() => {
        const od = evaluateQuickGateOverdue({
          status: r.status,
          outAt: r.out_at,
          expectedReturnAt: r.expected_return_at,
          curfewTimeHHmm: pgConfig?.curfewTime,
        });
        return { is_overdue: od.isOverdue, overdue_reason: od.reason };
      })(),
    });

    const activeOutLog =
      activeRows && activeRows.length > 0 ? enrichTenantLog(activeRows[0]) : null;
    const todayHistory = (todayRows || []).map(enrichTenantLog);

    return {
      tenant: {
        id: tenant.id as string,
        pgId: tenant.pg_id as string,
        buildingId: (tenant.building_id || null) as string | null,
        fullName: tenant.full_name as string,
        phone: (tenant.phone || null) as string | null,
        photoUrl: (tenant.profile_photo_url || null) as string | null,
        roomNumber: roomObj?.room_number || "Pending",
        bedLabel: bedObj?.bed_name || "Bed",
        buildingName: bldgObj?.name || "Main Block",
      },
      pgConfig,
      activeOutLog,
      todayHistory,
    };
  } catch (err) {
    console.warn("getTenantQuickGateContext error:", err);
    return null;
  }
}

export async function getPgQuickGateRegister(
  pgId: string,
  buildingId?: string | null
): Promise<{
  config: QuickGatePgConfig | null;
  activeOut: QuickGateLog[];
  todayLogs: QuickGateLog[];
}> {
  if (!pgId) return { config: null, activeOut: [], todayLogs: [] };
  try {
    const admin = createAdminClient();
    const config = await getPgQuickGateConfig(pgId);
    const todayStart = getTodayIstStartIso();

    let activeQuery = (admin.from("quick_gate_logs" as any) as any)
      .select(`
        *,
        tenants(full_name, phone, profile_photo_url, building_id, buildings(name), rooms(room_number), beds(bed_name))
      `)
      .eq("pg_id", pgId)
      .eq("status", "out")
      .order("out_at", { ascending: false });

    let todayQuery = (admin.from("quick_gate_logs" as any) as any)
      .select(`
        *,
        tenants(full_name, phone, profile_photo_url, building_id, buildings(name), rooms(room_number), beds(bed_name))
      `)
      .eq("pg_id", pgId)
      .gte("out_at", todayStart)
      .order("out_at", { ascending: false })
      .limit(100);

    if (buildingId) {
      activeQuery = activeQuery.eq("building_id", buildingId);
      todayQuery = todayQuery.eq("building_id", buildingId);
    }

    const [{ data: activeData }, { data: todayData }] = await Promise.all([
      activeQuery,
      todayQuery,
    ]);

    const activeOut = (activeData || []).map((r: any) =>
      enrichLogRow(r, config?.curfewTime)
    );
    const todayLogs = (todayData || []).map((r: any) =>
      enrichLogRow(r, config?.curfewTime)
    );

    return { config, activeOut, todayLogs };
  } catch (err) {
    console.warn("getPgQuickGateRegister error:", err);
    return { config: null, activeOut: [], todayLogs: [] };
  }
}

export async function getPgQuickGateHistory(params: {
  pgId: string;
  dateYmd?: string | null;
  search?: string | null;
  buildingId?: string | null;
}): Promise<{ logs: QuickGateLog[]; curfewTime: string | null }> {
  if (!params.pgId) return { logs: [], curfewTime: null };
  try {
    const admin = createAdminClient();
    const config = await getPgQuickGateConfig(params.pgId);

    let q = (admin.from("quick_gate_logs" as any) as any)
      .select(`
        *,
        tenants(full_name, phone, profile_photo_url, building_id, buildings(name), rooms(room_number), beds(bed_name))
      `)
      .eq("pg_id", params.pgId)
      .order("out_at", { ascending: false })
      .limit(250);

    if (params.buildingId) {
      q = q.eq("building_id", params.buildingId);
    }

    if (params.dateYmd && /^\d{4}-\d{2}-\d{2}$/.test(params.dateYmd.trim())) {
      const d = params.dateYmd.trim();
      q = q.gte("out_at", `${d}T00:00:00+05:30`).lte("out_at", `${d}T23:59:59+05:30`);
    }

    const { data, error } = await q;
    if (error) {
      console.warn("getPgQuickGateHistory error:", error);
      return { logs: [], curfewTime: config?.curfewTime || null };
    }

    let logs = (data || []).map((r: any) => enrichLogRow(r, config?.curfewTime));
    const searchQ = (params.search || "").trim().toLowerCase();
    if (searchQ) {
      logs = logs.filter(
        (l: QuickGateLog) =>
          (l.tenant_name || "").toLowerCase().includes(searchQ) ||
          (l.room_number || "").toLowerCase().includes(searchQ) ||
          (l.tenant_phone || "").toLowerCase().includes(searchQ) ||
          (l.reason_category || "").toLowerCase().includes(searchQ)
      );
    }

    return { logs, curfewTime: config?.curfewTime || null };
  } catch (err) {
    console.warn("getPgQuickGateHistory exception:", err);
    return { logs: [], curfewTime: null };
  }
}

