/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserSession } from "@/lib/auth/session";
import { generateReadablePassword, normalizePhone } from "@/lib/auth/credentials";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUserSession();
    if (!session || session.role !== "super_admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Super Admin access required." },
        { status: 403 }
      );
    }

    const pgId = req.nextUrl.searchParams.get("pgId")?.trim();
    if (!pgId) {
      return NextResponse.json(
        { success: false, error: "Missing pgId query parameter." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const [pgRes, buildingsRes, roomsRes, bedsRes, tenantsRes, profilesRes, usersRes] =
      await Promise.all([
        (admin.from("pgs" as any) as any).select("*").eq("id", pgId).maybeSingle(),
        (admin.from("buildings" as any) as any).select("id, name, type").eq("pg_id", pgId),
        (admin.from("rooms" as any) as any).select("id, room_number, building_id, floor_id").eq("pg_id", pgId),
        (admin.from("beds" as any) as any).select("id, bed_label, room_id, tenant_id").eq("pg_id", pgId),
        (admin.from("tenants" as any) as any).select("*").eq("pg_id", pgId).order("created_at", { ascending: false }),
        (admin.from("profiles" as any) as any).select("*").eq("pg_id", pgId),
        admin.auth.admin.listUsers({ perPage: 1000 }),
      ]);

    const pg = pgRes.data;
    if (!pg) {
      return NextResponse.json({ success: false, error: "PG not found." }, { status: 404 });
    }

    const authUsers = usersRes?.data?.users || [];
    const authById = new Map<string, any>();
    const authByPhone = new Map<string, any>();
    const authByEmail = new Map<string, any>();

    for (const u of authUsers) {
      authById.set(u.id, u);
      const uPhone = normalizePhone(u.phone || u.user_metadata?.phone);
      if (uPhone.length === 10) authByPhone.set(uPhone, u);
      if (u.email) authByEmail.set(u.email.toLowerCase(), u);
    }

    const buildingMap = new Map<string, string>();
    for (const b of buildingsRes.data || []) {
      buildingMap.set(b.id, b.name);
    }

    const roomMap = new Map<string, { room_number: string; building_id: string }>();
    for (const r of roomsRes.data || []) {
      roomMap.set(r.id, r);
    }

    const bedByTenantId = new Map<string, { bed_label: string; room_id: string }>();
    for (const bed of bedsRes.data || []) {
      if (bed.tenant_id) {
        bedByTenantId.set(bed.tenant_id, bed);
      }
    }

    const findAuthUser = (userId?: string | null, phone?: string | null, email?: string | null) => {
      if (userId && authById.has(userId)) return authById.get(userId);
      const cleanPhone = normalizePhone(phone);
      if (cleanPhone.length === 10 && authByPhone.has(cleanPhone)) return authByPhone.get(cleanPhone);
      if (cleanPhone.length === 10 && authByEmail.has(`${cleanPhone}@login.shunystays.app`)) {
        return authByEmail.get(`${cleanPhone}@login.shunystays.app`);
      }
      if (email && authByEmail.has(email.toLowerCase())) return authByEmail.get(email.toLowerCase());
      return null;
    };

    const resolveLoginId = (authUser: any, fallbackPhone?: string | null, fallbackEmail?: string | null) => {
      const p = normalizePhone(authUser?.phone || authUser?.user_metadata?.phone || fallbackPhone);
      if (p.length === 10) return p;
      const e = authUser?.email || fallbackEmail || "";
      if (e.endsWith("@login.shunystays.app")) {
        return e.split("@")[0];
      }
      return e || "Not Set";
    };

    // 1. Owner Credentials
    const ownerProfile = (profilesRes.data || []).find((p: any) => p.role === "owner") || null;
    const ownerAuth = findAuthUser(pg.owner_id || ownerProfile?.id, pg.owner_phone || ownerProfile?.phone, pg.owner_email || ownerProfile?.email);
    const ownerVisiblePwd = ownerAuth?.user_metadata?.visible_password || null;
    const ownerPassword = ownerVisiblePwd || pg.owner_initial_password || "Not recorded";

    const ownerInfo = {
      userId: ownerAuth?.id || pg.owner_id || ownerProfile?.id || null,
      name: ownerProfile?.full_name || pg.owner_name || "PG Owner",
      phone: normalizePhone(ownerAuth?.user_metadata?.phone || pg.owner_phone || ownerProfile?.phone) || pg.owner_phone || "",
      email: ownerAuth?.user_metadata?.contact_email || pg.owner_email || ownerProfile?.email || "",
      loginId: resolveLoginId(ownerAuth, pg.owner_phone || ownerProfile?.phone, pg.owner_email || ownerProfile?.email),
      password: ownerPassword,
      passwordChanged: Boolean(ownerVisiblePwd && pg.owner_initial_password && ownerVisiblePwd === pg.owner_initial_password) || Boolean(ownerVisiblePwd),
      lastSignInAt: ownerAuth?.last_sign_in_at || null,
    };

    // 2. Wardens / Staff Credentials
    const staffProfiles = (profilesRes.data || []).filter((p: any) => p.role === "admin");
    const staff = staffProfiles.map((sp: any) => {
      const authU = findAuthUser(sp.id, sp.phone, sp.email);
      const visiblePwd = authU?.user_metadata?.visible_password || null;
      return {
        userId: sp.id,
        name: sp.full_name || "Warden",
        phone: normalizePhone(sp.phone || authU?.user_metadata?.phone) || sp.phone || "",
        loginId: resolveLoginId(authU, sp.phone, sp.email),
        password: visiblePwd || "Set via Staff Desk",
        passwordChanged: Boolean(visiblePwd),
        lastSignInAt: authU?.last_sign_in_at || null,
      };
    });

    // 3. Tenants / Residents Credentials
    const tenants = (tenantsRes.data || []).map((t: any) => {
      const authU = findAuthUser(t.user_id, t.phone, t.email);
      const visiblePwd = authU?.user_metadata?.visible_password || null;
      const bedInfo = bedByTenantId.get(t.id);
      const roomInfo = bedInfo ? roomMap.get(bedInfo.room_id) : null;
      const buildingName = roomInfo ? buildingMap.get(roomInfo.building_id) || "Block" : "Unassigned";

      const fallbackPwd = t.phone ? generateReadablePassword(t.name, t.phone) : "Not recorded";
      return {
        id: t.id,
        userId: authU?.id || t.user_id || null,
        name: t.name || "Resident",
        phone: normalizePhone(t.phone || authU?.user_metadata?.phone) || t.phone || "",
        buildingName,
        roomNumber: roomInfo?.room_number || t.room_number || "—",
        bedLabel: bedInfo?.bed_label || t.bed_label || "—",
        rentAmount: Number(t.rent_amount) || 0,
        rentPaid: Boolean(t.rent_paid),
        kycStatus: t.kyc_status || "Pending",
        status: t.status || "active",
        loginId: resolveLoginId(authU, t.phone, t.email),
        password: visiblePwd || fallbackPwd,
        passwordChanged: Boolean(visiblePwd),
        lastSignInAt: authU?.last_sign_in_at || null,
      };
    });

    return NextResponse.json({
      success: true,
      pg: {
        id: pg.id,
        name: pg.name,
        city: pg.city,
        slug: pg.slug,
        status: pg.status,
      },
      owner: ownerInfo,
      staff,
      tenants,
    });
  } catch (err: any) {
    console.error("pg-directory error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load PG directory" },
      { status: 500 }
    );
  }
}
