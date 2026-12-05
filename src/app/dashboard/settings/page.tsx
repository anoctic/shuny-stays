export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";
import { getCurrentUserSession } from "@/lib/auth/session";
import { getAllBuildings } from "@/lib/data/rooms";
import { getPgById } from "@/lib/data/pgs";
import { getAllBroadcasts } from "@/lib/data/broadcasts";
import { OwnerSettingsShell } from "@/components/settings/OwnerSettingsShell";

export default async function DashboardSettingsPage() {
 const session = await getCurrentUserSession();
 const [buildings, dbPg, broadcasts] = await Promise.all([
 getAllBuildings(),
 session.pg_id ? getPgById(session.pg_id) : Promise.resolve(null),
 getAllBroadcasts(),
 ]);
 const canEditTemplates = session.role === "owner" || session.role === "super_admin";

 return (
 <div className="space-y-4 max-w-2xl mx-auto pb-8">
 {/* Page Header */}
 <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/80">
 <Link
 href="/dashboard"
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
 {session.role === "owner"
 ? "Property Setup, Wi-Fi & Templates, Security & Sign Out"
 : "Warden Account Security & Sign Out"}
 </p>
 </div>
 </div>

 <OwnerSettingsShell
 role={session.role}
 fullName={session.full_name}
 pgId={dbPg?.id || session.pg_id || ""}
 pgName={dbPg?.name || session.pg_name || "Sunrise PG"}
 primaryColor={dbPg?.primary_color}
 email={session.email}
 phone={session.phone}
 buildings={buildings}
 broadcasts={broadcasts}
 initialWelcomeTemplate={dbPg?.welcome_message_template}
 initialCustomTemplate={dbPg?.custom_message_template}
 canEditTemplates={canEditTemplates}
 />
 </div>
 );
}
