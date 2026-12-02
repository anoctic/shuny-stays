import {
  AttendanceStatus,
  BedAttendanceItem,
  UserRole,
} from "@/types/schema.types";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPassesForManagement } from "./gate-passes";
import { getTodayISTDateString } from "@/lib/utils/billing-cycle";
import { formatDeterministicShortDate } from "@/lib/utils/date-format";

export interface TenantAttendanceHistoryDay {
  date: string;
  label: string;
  status: AttendanceStatus | "unmarked";
  markedAt?: string | null;
}

export interface TenantAttendanceSummary {
  todayStatus: AttendanceStatus;
  isTodayMarked: boolean;
  markedAt: string;
  markedBy: string;
  joiningDate: string;
  formattedJoiningDate: string;
  totalDaysSinceJoin: number;
  markedDaysCount: number;
  presentCount: number;
  absentCount: number;
  passCount: number;
  percentage: number;
  history: TenantAttendanceHistoryDay[];
}

function addDaysYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    dt.getUTCDate()
  ).padStart(2, "0")}`;
}

function diffDaysInclusive(startYmd: string, endYmd: string): number {
  const [sy, sm, sd] = startYmd.split("-").map(Number);
  const [ey, em, ed] = endYmd.split("-").map(Number);
  const a = Date.UTC(sy, sm - 1, sd);
  const b = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}

/**
 * Fetch hierarchical attendance sheet for a specific date (defaults to Today IST)
 * directly from Supabase `public.pg_attendance_logs`!
 */
export async function getAttendanceSheetForDate(options?: {
  dateStr?: string;
  pgId?: string;
  buildingId?: string | null;
  userRole?: UserRole;
  assignedBuildingIds?: string[];
}) {
  const todayStr = getTodayISTDateString();
  const targetDate =
    options?.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(options.dateStr.trim())
      ? options.dateStr.trim()
      : todayStr;
  const admin = createAdminClient();

  if (!options?.pgId && options?.userRole !== "super_admin") {
    return [];
  }

  // 1. Fetch gate passes covering targetDate to auto-link
  const passes = await getPassesForManagement({ pgId: options?.pgId });
  const activePassMap = new Map<
    string,
    { passType: "day_pass" | "night_pass"; passNumber: string; status: string }
  >();

  passes.forEach((p) => {
    if (p.approval_status !== "rejected") {
      const isDayMatch = p.outing_date === targetDate;
      const isNightMatch =
        targetDate >= p.outing_date && targetDate <= p.expected_return_date;

      if (
        (p.pass_type === "day_pass" && isDayMatch) ||
        (p.pass_type === "night_pass" && isNightMatch)
      ) {
        activePassMap.set(p.tenant_id, {
          passType: p.pass_type,
          passNumber: p.pass_number,
          status: p.approval_status,
        });
      }
    }
  });

  // 2. Query pg_attendance_logs for targetDate
  let logQuery = (admin.from("pg_attendance_logs" as any) as any)
    .select("tenant_id, status, updated_at, marked_by")
    .eq("attendance_date", targetDate);

  if (options?.pgId) {
    logQuery = logQuery.eq("pg_id", options.pgId);
  }

  const { data: dbLogs } = await logQuery;

  const logsMap = new Map<
    string,
    { status: AttendanceStatus; updatedAt?: string; markedBy?: string }
  >();
  if (dbLogs) {
    dbLogs.forEach((l: any) => {
      logsMap.set(l.tenant_id, {
        status: l.status as AttendanceStatus,
        updatedAt: l.updated_at,
        markedBy: l.marked_by,
      });
    });
  }

  // 3. Query buildings hierarchy from Supabase
  let bldgQuery = (admin.from("buildings" as any) as any).select(
    `id, name, gender_type, pg_id,
     floors (
       id, floor_name, floor_number,
       rooms (
         id, room_number, sharing_type,
         beds (
           id, bed_name, status,
           tenants (
             id, full_name, phone, is_active, check_in_date
           )
         )
       )
     )`
  );

  if (options?.pgId) {
    bldgQuery = bldgQuery.eq("pg_id", options.pgId);
  }

  if (options?.buildingId && options.buildingId !== "all") {
    bldgQuery = bldgQuery.eq("id", options.buildingId);
  }

  const { data: dbBuildings } = await bldgQuery;
  let rawBuildings = (dbBuildings || []) as any[];

  if (
    options?.userRole === "admin" &&
    options?.assignedBuildingIds &&
    options.assignedBuildingIds.length > 0
  ) {
    rawBuildings = rawBuildings.filter((b) =>
      options.assignedBuildingIds!.includes(b.id)
    );
  }

  // 4. Construct live hierarchy
  const result = rawBuildings.map((building: any) => {
    const rawFloors = (building.floors || []).sort(
      (a: any, b: any) => (a.floor_number ?? 0) - (b.floor_number ?? 0)
    );

    const floors = rawFloors.map((floor: any) => {
      const rawRooms = (floor.rooms || []).sort((a: any, b: any) =>
        String(a.room_number).localeCompare(String(b.room_number), undefined, {
          numeric: true,
        })
      );

      const beds: (BedAttendanceItem & { is_marked?: boolean })[] = [];

      rawRooms.forEach((room: any) => {
        const rawBeds = (room.beds || []).sort((a: any, b: any) =>
          String(a.bed_name).localeCompare(String(b.bed_name))
        );

        rawBeds.forEach((bed: any) => {
          const tenantList = Array.isArray(bed.tenants)
            ? bed.tenants
            : bed.tenants
            ? [bed.tenants]
            : [];
          const rawTenant =
            tenantList.find((t: any) => t?.is_active) || tenantList[0] || null;

          if (!rawTenant && bed.status !== "occupied") {
            return;
          }

          const checkInStr = rawTenant?.check_in_date
            ? String(rawTenant.check_in_date).slice(0, 10)
            : null;

          const tenantId = rawTenant?.id || bed.id;
          const savedLog = logsMap.get(tenantId);
          if (checkInStr && targetDate < checkInStr && !savedLog) {
            return;
          }

          const tenantName = rawTenant?.full_name || "Resident";
          const tenantPhone = rawTenant?.phone || undefined;
          const activePass = activePassMap.get(tenantId);

          let currentStatus: AttendanceStatus = "present";
          if (savedLog) {
            currentStatus = savedLog.status;
          } else if (activePass) {
            currentStatus =
              activePass.passType === "day_pass" ? "day_pass" : "night_pass";
          }

          beds.push({
            bed_id: bed.id,
            bed_name: bed.bed_name,
            room_id: room.id,
            room_number: room.room_number,
            sharing_type: room.sharing_type,
            floor_id: floor.id,
            floor_name: floor.floor_name,
            floor_number: floor.floor_number,
            building_id: building.id,
            building_name: building.name,
            tenant_id: tenantId,
            tenant_name: tenantName,
            tenant_phone: tenantPhone,
            status: currentStatus,
            has_active_pass: !!activePass,
            pass_type: activePass?.passType || null,
            pass_number: activePass?.passNumber || null,
            pass_status: (activePass?.status as any) || null,
            updated_at: savedLog?.updatedAt,
            is_marked: Boolean(savedLog),
          });
        });
      });

      const totalBeds = beds.length;
      const presentCount = beds.filter((b) => b.status === "present").length;
      const passCount = beds.filter(
        (b) => b.status === "day_pass" || b.status === "night_pass"
      ).length;
      const absentCount = beds.filter((b) => b.status === "absent").length;

      return {
        floor_id: floor.id,
        floor_name: floor.floor_name,
        floor_number: floor.floor_number,
        beds,
        stats: {
          total: totalBeds,
          present: presentCount,
          onPass: passCount,
          absent: absentCount,
        },
      };
    });

    const buildingTotalBeds = floors.reduce(
      (acc: number, f: any) => acc + f.stats.total,
      0
    );
    const buildingPresent = floors.reduce(
      (acc: number, f: any) => acc + f.stats.present,
      0
    );
    const buildingOnPass = floors.reduce(
      (acc: number, f: any) => acc + f.stats.onPass,
      0
    );
    const buildingAbsent = floors.reduce(
      (acc: number, f: any) => acc + f.stats.absent,
      0
    );

    return {
      building_id: building.id,
      building_name: building.name,
      gender_type: building.gender_type,
      floors,
      stats: {
        total: buildingTotalBeds,
        present: buildingPresent,
        onPass: buildingOnPass,
        absent: buildingAbsent,
      },
    };
  });

  return result;
}

export async function getTodayAttendanceSheet(options?: {
  pgId?: string;
  buildingId?: string | null;
  userRole?: UserRole;
  assignedBuildingIds?: string[];
}) {
  return getAttendanceSheetForDate({
    ...options,
    dateStr: getTodayISTDateString(),
  });
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Save / Update attendance logs live in Supabase `public.pg_attendance_logs`
 */
export async function saveAttendanceLogs(
  items: {
    tenant_id: string;
    status: AttendanceStatus;
    bed_id?: string;
    floor_id?: string;
    building_id?: string;
    pg_id?: string;
  }[],
  markedByUserId?: string | null,
  attendanceDate?: string
) {
  try {
    const admin = createAdminClient();
    const targetDate =
      attendanceDate && /^\d{4}-\d{2}-\d{2}$/.test(attendanceDate.trim())
        ? attendanceDate.trim()
        : getTodayISTDateString();

    const safeMarkedBy =
      markedByUserId && UUID_REGEX.test(markedByUserId) ? markedByUserId : null;

    const validItems = items.filter(
      (i) => UUID_REGEX.test(i.tenant_id) && (!i.bed_id || UUID_REGEX.test(i.bed_id))
    );
    if (validItems.length === 0) {
      return { success: true, count: 0 };
    }

    const tenantIds = Array.from(new Set(validItems.map((i) => i.tenant_id)));
    const { data: tenantRows, error: tenantLookupError } = await (
      admin.from("tenants" as any) as any
    )
      .select("id, pg_id, building_id, room_id, bed_id, rooms(floor_id)")
      .in("id", tenantIds);

    if (tenantLookupError) {
      console.error("saveAttendanceLogs tenant lookup error:", tenantLookupError);
    }

    const bedIds = Array.from(
      new Set(validItems.map((i) => i.bed_id).filter((id): id is string => Boolean(id)))
    );
    const bedMetaMap = new Map<string, { pg_id?: string; building_id?: string; floor_id?: string }>();
    if (bedIds.length > 0) {
      const { data: bedRows } = await (admin.from("beds" as any) as any)
        .select("id, pg_id, building_id, room_id, rooms(floor_id)")
        .in("id", bedIds);
      (bedRows || []).forEach((b: any) => {
        const rmObj = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
        bedMetaMap.set(b.id, {
          pg_id: b.pg_id || undefined,
          building_id: b.building_id || undefined,
          floor_id: rmObj?.floor_id || undefined,
        });
      });
    }

    const tenantMetaMap = new Map<string, any>();
    (tenantRows || []).forEach((t: any) => {
      const roomObj = Array.isArray(t.rooms) ? t.rooms[0] : t.rooms;
      const bedMeta = t.bed_id ? bedMetaMap.get(t.bed_id) : undefined;
      tenantMetaMap.set(t.id, {
        pg_id: t.pg_id || bedMeta?.pg_id || null,
        building_id: t.building_id || bedMeta?.building_id || null,
        bed_id: t.bed_id || null,
        floor_id: roomObj?.floor_id || bedMeta?.floor_id || null,
      });
    });

    const nowIso = new Date().toISOString();
    const records = validItems
      .map((i) => {
        const meta = tenantMetaMap.get(i.tenant_id);
        const bedMeta = i.bed_id ? bedMetaMap.get(i.bed_id) : undefined;
        const pgId = i.pg_id || meta?.pg_id || bedMeta?.pg_id;
        const buildingId = i.building_id || meta?.building_id || bedMeta?.building_id;
        const bedId = i.bed_id || meta?.bed_id;
        const floorId = i.floor_id || meta?.floor_id || bedMeta?.floor_id;
        if (!pgId || !buildingId || !bedId || !floorId) return null;

        return {
          pg_id: pgId,
          building_id: buildingId,
          floor_id: floorId,
          bed_id: bedId,
          tenant_id: i.tenant_id,
          attendance_date: targetDate,
          status: i.status,
          marked_by: safeMarkedBy,
          updated_at: nowIso,
        };
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    if (records.length === 0) {
      return {
        success: false,
        count: 0,
        error: "Could not resolve PG/building/floor metadata for selected resident(s).",
      };
    }

    let { error } = await (admin.from("pg_attendance_logs" as any) as any).upsert(
      records,
      { onConflict: "tenant_id,attendance_date" }
    );

    if (error && safeMarkedBy && /marked_by|foreign key/i.test(error.message || "")) {
      const fallbackRecords = records.map((r) => ({ ...r, marked_by: null }));
      const retry = await (admin.from("pg_attendance_logs" as any) as any).upsert(
        fallbackRecords,
        { onConflict: "tenant_id,attendance_date" }
      );
      error = retry.error;
    }

    if (error) {
      console.error("saveAttendanceLogs upsert error:", error);
      return { success: false, count: 0, error: error.message };
    }

    return { success: true, count: records.length };
  } catch (err: any) {
    console.error("Error saving attendance to Supabase:", err);
    return { success: false, count: 0, error: err?.message };
  }
}

/**
 * Get tenant's real attendance status & history starting STRICTLY from their joining date
 */
export async function getTenantAttendanceStatus(
  tenantOrUserId: string,
  phone?: string | null
): Promise<TenantAttendanceSummary> {
  const todayStr = getTodayISTDateString();

  const fallback: TenantAttendanceSummary = {
    todayStatus: "present",
    isTodayMarked: false,
    markedAt: new Date().toISOString(),
    markedBy: "Roll Call Pending",
    joiningDate: todayStr,
    formattedJoiningDate: formatDeterministicShortDate(`${todayStr}T12:00:00Z`),
    totalDaysSinceJoin: 1,
    markedDaysCount: 0,
    presentCount: 0,
    absentCount: 0,
    passCount: 0,
    percentage: 100,
    history: [
      {
        date: todayStr,
        label: formatDeterministicShortDate(`${todayStr}T12:00:00Z`),
        status: "unmarked",
      },
    ],
  };

  if (!tenantOrUserId) return fallback;

  try {
    const admin = createAdminClient();
    let tenantRec: any = null;

    const { data: direct } = await (admin.from("tenants" as any) as any)
      .select("id, user_id, pg_id, check_in_date, created_at, is_active")
      .or(`id.eq.${tenantOrUserId},user_id.eq.${tenantOrUserId}`)
      .order("is_active", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    tenantRec = direct;

    if (!tenantRec && phone) {
      const clean = phone.replace(/\D/g, "").slice(-10);
      if (clean.length === 10) {
        const { data: byPhone } = await (admin.from("tenants" as any) as any)
          .select("id, user_id, pg_id, check_in_date, created_at, is_active")
          .ilike("phone", `%${clean}`)
          .order("is_active", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        tenantRec = byPhone;
      }
    }

    if (!tenantRec) return fallback;

    const rawJoin = String(
      tenantRec.check_in_date || tenantRec.created_at || todayStr
    ).slice(0, 10);
    const joiningDate =
      /^\d{4}-\d{2}-\d{2}$/.test(rawJoin) && rawJoin <= todayStr ? rawJoin : todayStr;

    const [{ data: logs }, { data: passes }] = await Promise.all([
      (admin.from("pg_attendance_logs" as any) as any)
        .select("attendance_date, status, updated_at, marked_by")
        .eq("tenant_id", tenantRec.id)
        .gte("attendance_date", joiningDate)
        .lte("attendance_date", todayStr)
        .order("attendance_date", { ascending: true }),
      (admin.from("gate_passes" as any) as any)
        .select("pass_type, outing_date, expected_return_date, approval_status")
        .eq("tenant_id", tenantRec.id)
        .neq("approval_status", "rejected")
        .gte("expected_return_date", joiningDate),
    ]);

    const logByDate = new Map<
      string,
      { status: AttendanceStatus; updatedAt?: string }
    >();
    (logs || []).forEach((l: any) => {
      logByDate.set(String(l.attendance_date).slice(0, 10), {
        status: l.status as AttendanceStatus,
        updatedAt: l.updated_at,
      });
    });

    const totalDaysSinceJoin = diffDaysInclusive(joiningDate, todayStr);
    const windowDays = Math.min(45, totalDaysSinceJoin);
    const windowStart =
      totalDaysSinceJoin > 45 ? addDaysYmd(todayStr, -44) : joiningDate;

    const history: TenantAttendanceHistoryDay[] = [];
    let presentCount = 0;
    let absentCount = 0;
    let passCount = 0;
    let markedDaysCount = 0;

    for (let i = 0; i < windowDays; i++) {
      const d = addDaysYmd(windowStart, i);
      const log = logByDate.get(d);
      let dayStatus: AttendanceStatus | "unmarked" = "unmarked";

      if (log) {
        dayStatus = log.status;
      } else {
        const activePass = (passes || []).find((p: any) =>
          p.pass_type === "day_pass"
            ? p.outing_date === d
            : d >= p.outing_date && d <= p.expected_return_date
        );
        if (activePass) {
          dayStatus = activePass.pass_type as AttendanceStatus;
        }
      }

      if (dayStatus !== "unmarked") {
        markedDaysCount++;
        if (dayStatus === "present") presentCount++;
        else if (dayStatus === "absent") absentCount++;
        else passCount++;
      }

      history.push({
        date: d,
        label: formatDeterministicShortDate(`${d}T12:00:00Z`),
        status: dayStatus,
        markedAt: log?.updatedAt || null,
      });
    }

    const todayEntry = logByDate.get(todayStr);
    const todayHistoryEntry = history[history.length - 1];
    const todayStatus: AttendanceStatus =
      todayEntry?.status ||
      (todayHistoryEntry && todayHistoryEntry.status !== "unmarked"
        ? todayHistoryEntry.status
        : "present");

    const positiveDays = presentCount + passCount;
    const percentage =
      markedDaysCount > 0 ? Math.round((positiveDays / markedDaysCount) * 100) : 100;

    return {
      todayStatus,
      isTodayMarked: Boolean(todayEntry),
      markedAt: todayEntry?.updatedAt || new Date().toISOString(),
      markedBy: todayEntry ? "Warden / Management" : "Roll Call Pending",
      joiningDate,
      formattedJoiningDate: formatDeterministicShortDate(`${joiningDate}T12:00:00Z`),
      totalDaysSinceJoin,
      markedDaysCount,
      presentCount,
      absentCount,
      passCount,
      percentage,
      history,
    };
  } catch (err) {
    console.warn("getTenantAttendanceStatus error:", err);
    return fallback;
  }
}
