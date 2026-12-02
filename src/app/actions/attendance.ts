"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserSession } from "@/lib/auth/session";
import { AttendanceStatus } from "@/types/schema.types";
import {
  getAttendanceSheetForDate,
  getTenantAttendanceStatus,
  saveAttendanceLogs,
} from "@/lib/data/attendance";

export async function saveAttendanceAction(
  items: {
    tenant_id: string;
    status: AttendanceStatus;
    bed_id?: string;
    floor_id?: string;
    building_id?: string;
    pg_id?: string;
  }[],
  attendanceDate?: string
) {
  const session = await getCurrentUserSession();

  if (
    session.role !== "owner" &&
    session.role !== "admin" &&
    session.role !== "super_admin"
  ) {
    return { error: "Unauthorized to record attendance." };
  }

  const result = await saveAttendanceLogs(items, session.id, attendanceDate);
  if (!result.success) {
    return { error: result.error || "Failed to save attendance." };
  }

  revalidatePath("/dashboard/attendance");
  revalidatePath("/dashboard");
  revalidatePath("/tenant");

  return { success: true, count: result.count };
}

export async function getAttendanceHistoryByDateAction(
  dateYmd: string,
  buildingId?: string | null
) {
  const session = await getCurrentUserSession();
  if (
    session.role !== "owner" &&
    session.role !== "admin" &&
    session.role !== "super_admin"
  ) {
    return { error: "Unauthorized", buildings: [] };
  }

  const buildings = await getAttendanceSheetForDate({
    dateStr: dateYmd,
    pgId: session.pg_id || undefined,
    buildingId: buildingId && buildingId !== "all" ? buildingId : undefined,
    userRole: session.role,
    assignedBuildingIds: session.assigned_building_ids || [],
  });

  return { success: true, buildings, dateStr: dateYmd };
}

export async function getMyLiveAttendanceAction(tenantRecordId?: string | null) {
  const session = await getCurrentUserSession();
  if (!session?.id) {
    return { error: "Unauthorized" };
  }

  const attendance = await getTenantAttendanceStatus(
    tenantRecordId || session.id,
    session.phone
  );
  return { success: true, attendance };
}
