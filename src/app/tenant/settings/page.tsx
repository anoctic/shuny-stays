export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";
import { getCurrentUserSession } from "@/lib/auth/session";
import { TenantSettingsShell } from "@/components/settings/TenantSettingsShell";

export default async function TenantSettingsPage() {
 const session = await getCurrentUserSession();

 return (
 <div className="space-y-4 max-w-2xl mx-auto pb-8">
 {/* Header */}
 <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/80">
 <Link
 href="/tenant"
 className="p-2 rounded-xl bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-600 transition"
 >
 <ArrowLeft className="w-4 h-4" />
 </Link>
 <div>
 <h1 className="text-[19px] font-bold text-[#0F172A] flex items-center gap-1.5">
 <Settings className="w-4 h-4 text-[#1D5CE6]" />
 <span>Settings</span>
 </h1>
 <p className="text-[12px] text-[#64748B]">
 Portal Shortcuts, Account Security &amp; Sign Out
 </p>
 </div>
 </div>

 <TenantSettingsShell
 fullName={session.full_name}
 pgName={session.pg_name || "My PG Stay"}
 email={session.email}
 phone={session.phone}
 />
 </div>
 );
}
