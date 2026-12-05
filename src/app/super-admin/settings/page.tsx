export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import { ArrowLeft, KeyRound, LogOut, Database, Activity } from "lucide-react";
import { getCurrentUserSession } from "@/lib/auth/session";
import { AccountSecurityCard } from "@/components/settings/AccountSecurityCard";
import { signOutAction } from "@/app/actions/auth";

export default async function SuperAdminSettingsPage() {
 const session = await getCurrentUserSession();

 return (
 <div className="space-y-4 max-w-2xl mx-auto pb-8">
 {/* Header */}
 <div className="flex items-center justify-between pb-3 border-b border-slate-200">
 <div className="flex items-center gap-2.5">
 <Link
 href="/super-admin"
 className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
 >
 <ArrowLeft className="w-4 h-4" />
 </Link>
 <div>
 <h1 className="text-base font-black text-slate-900 flex items-center gap-1.5">
 <KeyRound className="w-5 h-5 text-purple-600" />
 Super Admin Platform & Login Security
 </h1>
 <p className="text-[11px] text-slate-400">
 Manage root governance credentials and multi-tenant access authentication.
 </p>
 </div>
 </div>
 </div>

 {/* Account Security Card Component */}
 <AccountSecurityCard
 role="super_admin"
 currentEmail={session.email || "superadmin@apnapg.com"}
 currentPhone={session.phone || "9999900001"}
 />

 {/* Quick Governance Links */}
 <div className="grid grid-cols-2 gap-2.5">
 <Link
 href="/super-admin/database"
 className="p-3 rounded-2xl bg-white border border-slate-200/80 hover:bg-slate-50 text-xs font-semibold text-[#0F172A] flex items-center gap-2 transition"
 >
 <Database className="w-4 h-4 text-[#1D5CE6]" />
 <span>Database Console</span>
 </Link>
 <Link
 href="/super-admin/health"
 className="p-3 rounded-2xl bg-white border border-slate-200/80 hover:bg-slate-50 text-xs font-semibold text-[#0F172A] flex items-center gap-2 transition"
 >
 <Activity className="w-4 h-4 text-[#0D9F61]" />
 <span>System Health</span>
 </Link>
 </div>

 {/* Clean Sign Out */}
 <form action={signOutAction}>
 <button
 type="submit"
 className="w-full py-3 rounded-2xl bg-[#FEF2F2] hover:bg-red-100 border border-red-200/70 text-[#DC2626] text-[13.5px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
 >
 <LogOut className="w-4 h-4" />
 <span>Sign Out</span>
 </button>
 </form>
 </div>
 );
}
