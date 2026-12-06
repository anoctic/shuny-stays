import { getCurrentUserSession } from "@/lib/auth/session";
import {
 getStaffList,
 getComplaints,
 getAuditLogs,
 getMessMenu,
} from "@/lib/data/rooms";
import { getPassesForManagement } from "@/lib/data/gate-passes";
import { getAllBroadcasts } from "@/lib/data/broadcasts";
import { getPgQuickGateRegister } from "@/lib/data/quick-gate";
import { getMealPollSummary } from "@/lib/data/meal-polls";
import { OpsAndStaffExplorer } from "@/components/ops/OpsAndStaffExplorer";

export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function StaffPage() {
 const session = await getCurrentUserSession();
 const [staffList, complaints, auditLogs, messMenu, passes, broadcasts, quickGate, dinnerSummary, lunchSummary] = await Promise.all([
   getStaffList(session.pg_id || undefined),
   getComplaints(),
   getAuditLogs(),
   getMessMenu(),
   getPassesForManagement({ pgId: session.pg_id || undefined }),
   getAllBroadcasts(),
   session.pg_id ? getPgQuickGateRegister(session.pg_id) : Promise.resolve({ config: null, activeOut: [], todayLogs: [] }),
   session.pg_id ? getMealPollSummary(session.pg_id, "dinner") : Promise.resolve({ totalYes: 0 } as any),
   session.pg_id ? getMealPollSummary(session.pg_id, "lunch") : Promise.resolve({ totalYes: 0 } as any),
 ]);

 return (
 <OpsAndStaffExplorer
      staffList={staffList}
      gatePasses={passes}
      complaints={complaints}
      auditLogs={auditLogs}
      messMenu={messMenu}
      userRole={session.role}
      initialSubTab="passes_staff"
      pgId={session.pg_id || undefined}
      pgName={session.pg_name || undefined}
      quickGate={quickGate}
      broadcasts={broadcasts}
      dinnerPlatesCount={dinnerSummary?.totalYes ?? 0}
      lunchPlatesCount={lunchSummary?.totalYes ?? 0}
    />
 );
}
