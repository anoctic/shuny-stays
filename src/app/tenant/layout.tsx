import { redirect } from "next/navigation";
import { getCurrentUserSession } from "@/lib/auth/session";
import { getActiveBroadcastsForRole } from "@/lib/data/broadcasts";
import { getTenantQuickGateContext, getPgQuickGateConfig } from "@/lib/data/quick-gate";
import { MobileTopHeader } from "@/components/layout/MobileTopHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { DesktopSidebar } from "@/components/layout/DesktopSidebar";
import { DesktopTopBar } from "@/components/layout/DesktopTopBar";
import { DesktopLayoutShell } from "@/components/layout/DesktopLayoutShell";
import { RealtimeSyncSubscriber } from "@/components/common/RealtimeSyncSubscriber";

export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function TenantLayout({
 children,
}: {
 children: React.ReactNode;
}) {
 const session = await getCurrentUserSession();

 // If unauthenticated, redirect to login
 if (!session.id) {
 redirect("/login");
 }

 const [broadcasts, quickGateCtx, fallbackPgCfg] = await Promise.all([
 getActiveBroadcastsForRole("tenant"),
 getTenantQuickGateContext(session.id, session.phone),
 session.pg_id ? getPgQuickGateConfig(session.pg_id) : Promise.resolve(null),
 ]);

 const quickGateEnabled = (quickGateCtx?.pgConfig || fallbackPgCfg)?.enabled === true;
 const isCurrentlyOut = Boolean(quickGateCtx?.activeOutLog);

 // If super_admin or owner/admin, redirect to respective portals
 if (session.role === "super_admin") {
 redirect("/super-admin");
 } else if (session.role === "owner" || session.role === "admin") {
 redirect("/dashboard");
 }

 return (
 <div className="flex-1 flex flex-col min-h-screen">
 <RealtimeSyncSubscriber
 tables={[
 "tenants",
 "rent_payments",
 "security_deposits",
 "pg_attendance_logs",
 "complaints",
 "mess_menu",
 "meal_polls",
 "meal_poll_responses",
 "gate_passes",
 "quick_gate_logs",
 "pgs",
 "platform_broadcasts",
 ]}
 />
 <DesktopLayoutShell
 sidebar={
 <DesktopSidebar
 role="tenant"
 fullName={session.full_name}
 pgName={session.pg_name || "My PG Stay"}
 pendingDuesCount={1}
 />
 }
 mobileHeader={
 <MobileTopHeader
 fullName={session.full_name}
 role="tenant"
 pgName={session.pg_name || "My PG Stay"}
 broadcasts={broadcasts}
 />
 }
 topBar={
 <DesktopTopBar
 fullName={session.full_name}
 role="tenant"
 pgName={session.pg_name || "My PG Stay"}
 broadcasts={broadcasts}
 />
 }
 >
 {children}
 </DesktopLayoutShell>
 <MobileBottomNav
 role="tenant"
 pendingDuesCount={1}
 quickGateEnabled={quickGateEnabled}
 isCurrentlyOut={isCurrentlyOut}
 />
 </div>
 );
}
