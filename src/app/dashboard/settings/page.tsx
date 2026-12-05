export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import { ArrowLeft, Building2, KeyRound, LogOut } from "lucide-react";
import { getCurrentUserSession } from "@/lib/auth/session";
import { getAllBuildings } from "@/lib/data/rooms";
import { getPgById } from "@/lib/data/pgs";
import { AccountSecurityCard } from "@/components/settings/AccountSecurityCard";
import { PgWifiAndTemplatesCard } from "@/components/settings/PgWifiAndTemplatesCard";
import { BulkSetupSettingsCard } from "@/components/settings/BulkSetupSettingsCard";
import { signOutAction } from "@/app/actions/auth";

export default async function DashboardSettingsPage() {
 const session = await getCurrentUserSession();
 const [buildings, dbPg] = await Promise.all([
 getAllBuildings(),
 session.pg_id ? getPgById(session.pg_id) : Promise.resolve(null),
 ]);
 const canEditTemplates = session.role === "owner" || session.role === "super_admin";

 return (
 <div className="space-y-4 max-w-2xl mx-auto pb-8">
 {/* Page Header */}
 <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
 <div className="flex items-center gap-2.5">
 <Link
 href="/dashboard"
 className="p-2 rounded-xl bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-600 transition"
 >
 <ArrowLeft className="w-4 h-4" />
 </Link>
 <div>
 <h1 className="text-[18px] font-bold text-[#0F172A] flex items-center gap-1.5">
 <KeyRound className="w-4 h-4 text-[#1D5CE6]" />
 <span>PG &amp; Account Settings</span>
 </h1>
 <p className="text-[12px] text-[#64748B]">
 {session.role === "owner"
 ? "Bulk Setup (80+), Floor Wi-Fi, Templates & Account Security"
 : "Warden Account Security & Property Settings"}
 </p>
 </div>
 </div>
 </div>

 {/* 1. Property & Bulk Setup (80+ Rooms & CSV) */}
 <BulkSetupSettingsCard
 buildings={buildings}
 isOwner={canEditTemplates}
 />

 {/* 2. Floor-Wise Wi-Fi Credentials & Custom WhatsApp Message Templates */}
 <PgWifiAndTemplatesCard
 pgId={dbPg?.id || session.pg_id || ""}
 pgName={dbPg?.name || session.pg_name || "Sunrise PG"}
 buildings={buildings}
 initialWelcomeTemplate={dbPg?.welcome_message_template}
 initialCustomTemplate={dbPg?.custom_message_template}
 canEdit={canEditTemplates}
 />

 {/* 3. Account Security Card Component */}
 <AccountSecurityCard
 role={session.role}
 currentEmail={session.email}
 currentPhone={session.phone}
 />

 {/* 4. Active Property Scope & Sign Out */}
 <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
 <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
 <Building2 className="w-4 h-4 text-[#1D5CE6]" />
 <span>Active Property Scope</span>
 </h3>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
 <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70">
 <span className="text-[10.5px] text-[#64748B] font-semibold uppercase block">
 Property Brand
 </span>
 <span className="font-bold text-[#0F172A]">
 {session.pg_name || "Sunrise PG"}
 </span>
 </div>
 <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70">
 <span className="text-[10.5px] text-[#64748B] font-semibold uppercase block">
 Role Authority
 </span>
 <span className="font-bold text-[#1D5CE6] capitalize">
 {session.role === "admin" ? "Warden / Staff" : session.role}
 </span>
 </div>
 </div>

 <form action={signOutAction} className="pt-1">
 <button
 type="submit"
 className="w-full py-2.5 rounded-xl bg-[#FEF2F2] hover:bg-red-100 text-[#DC2626] text-[13px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
 >
 <LogOut className="w-4 h-4" />
 <span>Sign Out of {session.role === "admin" ? "Warden" : "Owner"} Portal</span>
 </button>
 </form>
 </div>
 </div>
 );
}
