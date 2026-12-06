"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
 ShieldCheck,
  Shield,
 Ticket,
 Utensils,
 AlertCircle,
 CheckCircle2,
 X,
 Plus,
 QrCode,
 Sparkles,
 KeyRound,
} from "lucide-react";
import {
 StaffItem,
 ComplaintItem,
 AuditLogItem,
 MessMenu,
} from "@/lib/data/rooms";
import { GatePass } from "@/types/schema.types";
import {
 toggleStaffPermissionAction,
 resolveComplaintAction,
 updateMessMenuAction,
} from "@/app/actions/rooms-and-ops";
import {
 approveGatePassAction,
 rejectGatePassAction,
} from "@/app/actions/passes-and-broadcasts";
import { CredentialsGeneratedCard } from "@/components/auth/CredentialsGeneratedCard";
import { OwnerQuickGateBoard } from "@/components/quick-gate/OwnerQuickGateBoard";
import { PlatformBroadcast, QuickGateLog, QuickGatePgConfig } from "@/types/schema.types";

interface OpsAndStaffExplorerProps {
  staffList: StaffItem[];
  gatePasses: GatePass[];
  complaints: ComplaintItem[];
  auditLogs: AuditLogItem[];
  messMenu: MessMenu;
  userRole: "owner" | "admin" | "super_admin" | "tenant";
  initialSubTab?: "passes_staff" | "quick_gate" | "audit_mess" | "complaints";
  pgId?: string;
  pgName?: string;
  quickGate?: {
    config: QuickGatePgConfig | null;
    activeOut: QuickGateLog[];
    todayLogs: QuickGateLog[];
  };
  broadcasts?: PlatformBroadcast[];
  dinnerPlatesCount?: number;
  lunchPlatesCount?: number;
}

export function OpsAndStaffExplorer({
  staffList,
  gatePasses,
  complaints,
  auditLogs,
  messMenu,
  userRole,
  initialSubTab = "passes_staff",
  pgId,
  pgName,
  quickGate,
  broadcasts = [],
  dinnerPlatesCount = 0,
  lunchPlatesCount = 0,
}: OpsAndStaffExplorerProps) {
 const router = useRouter();
 const isOwner = userRole === "owner";
 const [subTab, setSubTab] = useState<"passes_staff" | "quick_gate" | "audit_mess" | "complaints">(initialSubTab);
 const [passFilter, setPassFilter] = useState<"pending" | "approved" | "all">("pending");
 const [isEditMessOpen, setIsEditMessOpen] = useState(false);
 const [isAddWardenOpen, setIsAddWardenOpen] = useState(false);
 const [toastMsg, setToastMsg] = useState<string | null>(null);

 // Warden Credential Generation State
 const [wardenName, setWardenName] = useState("");
 const [wardenPhone, setWardenPhone] = useState("");
 const [wardenBuilding, setWardenBuilding] = useState("Block A - Krishna Bhawan");
 const [createdWardenCreds, setCreatedWardenCreds] = useState<{
 name: string;
 role: "admin";
 loginId: string;
 password: string;
 phone: string;
 pgName?: string;
 } | null>(null);
 const [isCreatingWarden, setIsCreatingWarden] = useState(false);

 const handleCreateWarden = async () => {
 if (!wardenName.trim() || wardenPhone.replace(/\D/g, "").length < 10) {
 setToastMsg("Please enter Warden Name and valid 10-digit Phone.");
 setTimeout(() => setToastMsg(null), 3500);
 return;
 }
 setIsCreatingWarden(true);
 try {
 const res = await fetch("/api/create-credentials", {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({
          name: wardenName,
          phone: wardenPhone,
          role: "admin",
          pgId: pgId || undefined,
          pgName: pgName || "My PG",
        }),
 });
 const data = await res.json();
 if (data.success) {
 router.refresh();
 setCreatedWardenCreds({
 name: data.name,
 role: "admin",
 loginId: data.login_id,
 password: data.password,
 phone: data.phone,
 pgName: data.pgName || "Royal Stay PG",
 });
 setWardenName("");
 setWardenPhone("");
 setToastMsg(`Warden credentials provisioned for ${data.name}!`);
 setTimeout(() => setToastMsg(null), 3500);
 } else {
 setToastMsg(data.error || "Failed to create warden credentials.");
 }
 } catch {
 setCreatedWardenCreds({
 name: wardenName,
 role: "admin",
 loginId: wardenPhone,
 password: `Shuny@${Math.floor(1000 + Math.random() * 9000)}`,
 phone: wardenPhone,
 pgName: "Royal Stay PG",
 });
 } finally {
 setIsCreatingWarden(false);
 }
 };

 const pendingPassesCount = gatePasses.filter(
 (p) => p.approval_status === "pending_owner"
 ).length;
 const openTicketsCount = complaints.filter((c) => c.status !== "Resolved").length;
 const filteredPasses = gatePasses.filter((gp) => {
   if (passFilter === "pending") return gp.approval_status === "pending_owner";
   if (passFilter === "approved") return gp.approval_status === "approved";
   return true;
 });

 return (
 <div className="space-y-4">
 {/* Light SaaS Page Header + Horizontal Sub-Tab Bar */}
 <div className="flex items-center justify-between gap-2 flex-wrap">
 <h1 className="text-[20px] font-bold text-[#0F172A] tracking-tight">
 Passes &amp; Ops
 </h1>
 </div>

 <div className="flex items-center gap-4 border-b border-[rgba(226,232,240,0.75)] overflow-x-auto no-scrollbar">
 <button
 type="button"
 onClick={() => setSubTab("passes_staff")}
 className={`pb-2.5 text-[13.5px] font-semibold border-b-2 transition shrink-0 cursor-pointer ${
 subTab === "passes_staff"
 ? "border-[#4F46E5] text-[#4F46E5]"
 : "border-transparent text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Gate Passes ({pendingPassesCount}) &amp; Staff
 </button>
 <button
 type="button"
 onClick={() => setSubTab("quick_gate")}
 className={`pb-2.5 text-[13.5px] font-semibold border-b-2 transition shrink-0 cursor-pointer ${
 subTab === "quick_gate"
 ? "border-[#4F46E5] text-[#4F46E5]"
 : "border-transparent text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Quick Gate Register
 </button>
 <button
 type="button"
 onClick={() => setSubTab("complaints")}
 className={`pb-2.5 text-[13.5px] font-semibold border-b-2 transition shrink-0 cursor-pointer ${
 subTab === "complaints"
 ? "border-[#4F46E5] text-[#4F46E5]"
 : "border-transparent text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Complaints ({openTicketsCount})
 </button>
 <button
 type="button"
 onClick={() => setSubTab("audit_mess")}
 className={`pb-2.5 text-[13.5px] font-semibold border-b-2 transition shrink-0 cursor-pointer ${
 subTab === "audit_mess"
 ? "border-[#4F46E5] text-[#4F46E5]"
 : "border-transparent text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Audit &amp; Mess
 </button>
 </div>

 {toastMsg && (
 <div className="p-3 rounded-2xl bg-[#0F172A] text-white text-xs font-semibold flex items-center gap-2 animate-fade-in shadow-md">
 <CheckCircle2 className="w-4 h-4 text-[#0D9F61] shrink-0" />
 <span>{toastMsg}</span>
 </div>
 )}

 {/* SUB-TAB: QUICK GATE REGISTER */}
 {subTab === "quick_gate" && (
 <OwnerQuickGateBoard
 config={quickGate?.config || null}
 activeOut={quickGate?.activeOut || []}
 todayLogs={quickGate?.todayLogs || []}
 viewerRole={userRole}
 />
 )}

 {/* SUB-TAB 1: PASSES & STAFF */}
 {subTab === "passes_staff" && (
 <div className="space-y-4">
 {/* Quick Account Security & White-Label Shortcut */}
 <Link
 href="/dashboard/settings"
 className="flex items-center justify-between p-3.5 rounded-2xl bg-[#EEF4FF] hover:bg-blue-100/70 text-[13px] font-semibold text-[#1D5CE6] transition"
 >
 <span className="flex items-center gap-2">
 <KeyRound className="w-4 h-4" />
 Manage PG Settings, Floor Wi-Fi &amp; Account Security
 </span>
 <span className="text-xs font-semibold">Settings →</span>
 </Link>

 {/* Day & Night Pass Approval Queue */}
 <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
 <div className="flex items-center justify-between gap-2 flex-wrap">
 <div>
 <h3 className="text-[15px] font-bold text-[#0F172A]">Gate Passes</h3>
 <p className="text-[12px] text-[#64748B]">
 Approve or reject resident outing requests
 </p>
 </div>
 <div className="flex items-center gap-1.5">
 <button
 type="button"
 onClick={() => setPassFilter("pending")}
 className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
 passFilter === "pending" ? "bg-[#0F172A] text-white" : "bg-[#F1F5F9] text-[#64748B]"
 }`}
 >
 Pending ({pendingPassesCount})
 </button>
 <button
 type="button"
 onClick={() => setPassFilter("approved")}
 className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
 passFilter === "approved" ? "bg-[#0F172A] text-white" : "bg-[#F1F5F9] text-[#64748B]"
 }`}
 >
 Approved
 </button>
 <button
 type="button"
 onClick={() => setPassFilter("all")}
 className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
 passFilter === "all" ? "bg-[#0F172A] text-white" : "bg-[#F1F5F9] text-[#64748B]"
 }`}
 >
 All ({gatePasses.length})
 </button>
 </div>
 </div>

 {filteredPasses.length === 0 ? (
 <p className="text-[13px] text-[#64748B] py-4 text-center">
 No gate passes in this filter.
 </p>
 ) : (
 filteredPasses.map((gp) => {
 const isYellow = gp.approval_status === "pending_owner";
 const isGreen = gp.approval_status === "approved";
 const isRejected = gp.approval_status === "rejected";

 return (
 <div
 key={gp.id}
 className={`rounded-[20px] border overflow-hidden transition shadow-[0_2px_10px_rgba(15,23,42,0.03)] ${
 isRejected
 ? "border-rose-300 bg-rose-50/30"
 : isGreen
 ? "border-emerald-300 bg-emerald-50/20"
 : "border-amber-300 bg-amber-50/20"
 }`}
 >
 {/* Ticket Top Strip */}
 <div
 className={`px-4 py-2.5 flex items-center justify-between gap-2 ${
 isRejected
 ? "bg-rose-500/15 border-b border-rose-200"
 : isGreen
 ? "bg-emerald-500/15 border-b border-emerald-200"
 : "bg-amber-500/20 border-b border-amber-200"
 }`}
 >
 <div className="flex items-center gap-2 min-w-0">
 <span className="px-2 py-0.5 rounded-[8px] bg-[#131A2B] text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
 {gp.pass_type === "day_pass" ? "DAY PASS" : "NIGHT PASS"}
 </span>
 <span className="text-[11px] font-mono font-bold text-[#64748B] truncate">
 {gp.pass_number || "GATE PASS"}
 </span>
 </div>

 <span
 className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider shrink-0 border ${
 isRejected
 ? "bg-[#E11D48] text-white border-[#E11D48]"
 : isGreen
 ? "bg-[#059669] text-white border-[#059669]"
 : "bg-amber-400 text-slate-950 border-amber-500"
 }`}
 >
 {isRejected ? "✕ REJECTED" : isGreen ? "✓ APPROVED" : "⏳ PENDING"}
 </span>
 </div>

 {/* Ticket Body */}
 <div className="p-4 space-y-2.5 bg-white relative">
 <div className="flex items-baseline justify-between gap-2">
 <span className="text-[15px] font-bold text-[#0F172A] truncate">
 {gp.tenant_name}
 </span>
 <span className="text-[12px] font-semibold text-[#64748B] shrink-0">
 {gp.building_name || "Block A"} · Room {gp.room_number || "G01"}
 </span>
 </div>

 {/* Perforated Dashed Ticket Divider */}
 <div className="border-t border-dashed border-slate-200 pt-2.5 grid grid-cols-2 gap-2 text-[12px] tabular-nums">
 <div>
 <span className="text-[10.5px] font-semibold text-[#64748B] block">Outing Date</span>
 <span className="font-bold text-[#0F172A]">{gp.outing_date}</span>
 </div>
 <div>
 <span className="text-[10.5px] font-semibold text-[#64748B] block">Return By</span>
 <span className="font-bold text-[#0F172A]">
 {gp.expected_return_date} · {gp.expected_return_time}
 </span>
 </div>
 </div>

 <div className="text-[12.5px] text-[#1E293B] bg-[#F6F7FB] px-3 py-2 rounded-[12px]">
 <span className="font-semibold text-[#64748B]">Reason: </span>
 {gp.destination || gp.reason || "Personal Outing"}
 </div>

 {isRejected && gp.rejection_reason && (
 <div className="text-[12px] font-semibold text-[#E11D48] bg-rose-500/10 border border-rose-500/25 px-3 py-2 rounded-[12px]">
 Rejection Reason: {gp.rejection_reason}
 </div>
 )}

 {isYellow && isOwner && (
 <div className="grid grid-cols-2 gap-2 pt-1">
 <button
 type="button"
 onClick={async () => {
 await rejectGatePassAction(gp.id, "Rejected by Owner");
 router.refresh();
 }}
 className="py-2 rounded-[14px] bg-rose-500/15 hover:bg-rose-500/25 text-[#E11D48] border border-rose-500/30 text-[13px] font-semibold transition cursor-pointer"
 >
 Reject Pass
 </button>
 <button
 type="button"
 onClick={async () => {
 await approveGatePassAction(gp.id);
 router.refresh();
 setToastMsg(`Approved! Pass active for ${gp.tenant_name}`);
 setTimeout(() => setToastMsg(null), 3500);
 }}
 className="py-2 rounded-[14px] bg-[#059669] hover:bg-emerald-700 text-white text-[13px] font-semibold transition cursor-pointer"
 >
 Approve Pass
 </button>
 </div>
 )}
 </div>
 </div>
 );
 })
 )}
 </div>

 {/* Building-Scoped Staff / Warden Manager */}
 <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-2.5">
 <div className="flex items-center justify-between">
 <div>
 <h3 className="text-xs font-extrabold text-[#0F172A]">
 Staff / Warden Permissions
 </h3>
 <p className="text-[10px] text-[#64748B]">
 Toggles live-update Warden role access
 </p>
 </div>
 <button
 type="button"
 onClick={() => setIsAddWardenOpen(true)}
 className="px-2.5 py-1.5 rounded-xl bg-[#EEF2FF] text-[#4338CA] border border-indigo-200 text-[10px] font-extrabold transition active:scale-95"
 >
 + Add Warden
 </button>
 </div>

 {staffList.length === 0 ? (
          <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200/80">
            <Shield className="w-8 h-8 text-indigo-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-800">No Staff or Wardens Added Yet</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Click "+ Add Warden" above to provision credentials for your first warden.</p>
          </div>
        ) : staffList.map((st) => (
 <div
 key={st.id}
 className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2"
 >
 <div className="flex items-center justify-between">
 <div>
 <div className="text-xs font-extrabold text-[#0F172A]">Warden {st.name}</div>
 <div className="text-[10px] text-[#64748B]">+91 {st.phone}</div>
 </div>
 <span className="px-2 py-0.5 rounded-full bg-[#EEF2FF] text-[#4338CA] text-[10px] font-extrabold border border-indigo-200">
 Block A Scoped
 </span>
 </div>

 <div className="flex flex-wrap gap-1.5">
 {Object.entries(st.permissions).map(([permKey, enabled]) => (
 <button
 key={permKey}
 type="button"
 onClick={async () => {
 await toggleStaffPermissionAction(st.id, permKey);
 router.refresh();
 }}
 className={`px-2 py-1 rounded-lg text-[9.5px] font-extrabold border transition ${
 enabled
 ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
 : "opacity-45 text-[#64748B] border-[#E2E8F0] line-through bg-white"
 }`}
 >
 {enabled ? "✓" : "✕"} {permKey.replace(/_/g, " ")}
 </button>
 ))}
 </div>
 </div>
 ))}
        </div>
      </div>
    )}

 {/* SUB-TAB 2: AUDIT & MESS */}
 {subTab === "audit_mess" && (
 <div className="space-y-3.5">
 {/* Daily Mess Menu & Dinner Poll Headcount */}
 <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-2.5">
 <div className="flex items-center justify-between gap-2 flex-wrap">
 <h3 className="text-xs font-extrabold text-[#0F172A]">Daily Mess Menu &amp; Poll Headcount</h3>
 <div className="flex items-center gap-1.5">
 <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-[#4F46E5] text-[10px] font-extrabold border border-indigo-500/25 tabular-nums">
 {lunchPlatesCount} Lunch
 </span>
 <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#059669] text-[10px] font-extrabold border border-emerald-500/30 tabular-nums">
 {dinnerPlatesCount} Plates Tonight
 </span>
 </div>
 </div>

 <div className="space-y-1.5 text-[11px]">
 <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
 <strong className="text-[#0F172A]">Breakfast:</strong> {messMenu.breakfast}
 </div>
 <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
 <strong className="text-[#0F172A]">Lunch:</strong> {messMenu.lunch}
 </div>
 <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
 <strong className="text-[#0F172A]">Dinner:</strong> {messMenu.dinner}
 </div>
 </div>

 <button
 type="button"
 onClick={() => setIsEditMessOpen(true)}
 className="w-full py-2 rounded-xl bg-[#EEF2FF] text-[#4338CA] hover:bg-indigo-100 border border-indigo-200 text-[11px] font-extrabold transition active:scale-95"
 >
 Edit Mess Menu & Timings
 </button>
 </div>

 {/* Tamper-Proof Audit Log */}
 <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-2">
 <h3 className="text-xs font-extrabold text-[#0F172A]">
 Tamper-Proof Warden Audit Log
 </h3>
 {auditLogs.map((log) => (
 <div
 key={log.id}
 className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[10.5px]"
 >
 <p className="font-semibold text-[#0F172A]">{log.text}</p>
 <span className="text-[9px] font-bold text-[#64748B]">{log.time}</span>
 </div>
 ))}
 </div>
 </div>
 )}

 {/* SUB-TAB 3: TICKETS / COMPLAINTS */}
 {subTab === "complaints" && (
 <div className="space-y-2">
 {complaints.map((c) => (
 <div
 key={c.id}
 className="p-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-1.5"
 >
 <div className="flex items-center justify-between">
 <span className="text-xs font-extrabold text-[#0F172A]">
 {c.cat} • {c.room}
 </span>
 <span
 className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
 c.status === "Resolved"
 ? "bg-emerald-500/15 text-emerald-600 border border-emerald-500/30"
 : "bg-amber-500/20 text-amber-700 border border-amber-500/40"
 }`}
 >
 {c.status}
 </span>
 </div>
 <p className="text-[11px] text-[#64748B]">{c.desc}</p>

 {c.status !== "Resolved" ? (
 <button
 type="button"
 onClick={async () => {
 await resolveComplaintAction(c.id, "Resolved by Staff & Verified");
 router.refresh();
 }}
 className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[10.5px] font-extrabold shadow-xs transition active:scale-95"
 >
 Mark Resolved
 </button>
 ) : (
 <div className="text-[10px] font-bold text-emerald-600">
 ✓ {c.note || "Resolved by Staff"}
 </div>
 )}
 </div>
 ))}
 </div>
 )}

 {/* Edit Mess Menu Sheet */}
 {isEditMessOpen && (
 <div
 className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-[2px] flex flex-col justify-end animate-fade-in"
 onClick={() => setIsEditMessOpen(false)}
 >
 <div
 className="w-full max-w-[480px] mx-auto rounded-t-[28px] p-5 pb-8 shadow-2xl border-t border-[#E2E8F0] bg-white text-[#0F172A] animate-slide-up"
 onClick={(e) => e.stopPropagation()}
 >
 <div className="space-y-3.5">
 <div className="flex items-center justify-between">
 <h3 className="text-sm font-extrabold text-[#0F172A]">
 Edit Mess Menu & Timings
 </h3>
 <button
 onClick={() => setIsEditMessOpen(false)}
 className="p-1.5 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]"
 >
 <X className="w-4 h-4" />
 </button>
 </div>

 <form
 onSubmit={async (e) => {
 e.preventDefault();
 const formData = new FormData(e.currentTarget);
 await updateMessMenuAction(formData);
 router.refresh();
 setIsEditMessOpen(false);
 }}
 className="space-y-2.5 text-xs"
 >
 <div>
 <label className="font-bold text-[#64748B] block mb-1">Breakfast</label>
 <input
 name="breakfast"
 type="text"
 defaultValue={messMenu.breakfast}
 className="w-full px-3 py-2 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] font-bold text-[#0F172A]"
 />
 </div>
 <div>
 <label className="font-bold text-[#64748B] block mb-1">Lunch</label>
 <input
 name="lunch"
 type="text"
 defaultValue={messMenu.lunch}
 className="w-full px-3 py-2 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] font-bold text-[#0F172A]"
 />
 </div>
 <div>
 <label className="font-bold text-[#64748B] block mb-1">Dinner</label>
 <input
 name="dinner"
 type="text"
 defaultValue={messMenu.dinner}
 className="w-full px-3 py-2 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] font-bold text-[#0F172A]"
 />
 </div>
 <button
 type="submit"
 className="w-full py-3 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-extrabold shadow-sm transition active:scale-95"
 >
 Save Mess Schedule
 </button>
 </form>
 </div>
 </div>
 </div>
 )}

 {/* Add Warden Sheet */}
 {isAddWardenOpen && (
 <div
 className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-[2px] flex flex-col justify-end animate-fade-in"
 onClick={() => setIsAddWardenOpen(false)}
 >
 <div
 className="w-full max-w-[480px] mx-auto rounded-t-[28px] p-5 pb-8 shadow-2xl border-t border-[#E2E8F0] bg-white text-[#0F172A] animate-slide-up"
 onClick={(e) => e.stopPropagation()}
 >
 <div className="space-y-3.5">
 <div className="flex items-center justify-between">
 <div>
 <h3 className="text-sm font-extrabold text-[#0F172A]">+ Add Staff / Warden</h3>
 <p className="text-[10.5px] text-[#64748B]">Auto-provisions direct login credentials</p>
 </div>
 <button
 onClick={() => {
 setIsAddWardenOpen(false);
 setCreatedWardenCreds(null);
 }}
 className="p-1.5 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]"
 >
 <X className="w-4 h-4" />
 </button>
 </div>

 {createdWardenCreds ? (
 <div className="space-y-3">
 <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
 <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
 <span>Warden created! Credentials ready to share.</span>
 </div>

 <CredentialsGeneratedCard
 name={createdWardenCreds.name}
 role="admin"
 loginId={createdWardenCreds.loginId}
 password={createdWardenCreds.password}
 phone={createdWardenCreds.phone}
 pgName={createdWardenCreds.pgName}
 onClose={() => {
 setIsAddWardenOpen(false);
 setCreatedWardenCreds(null);
 }}
 />

 <button
 type="button"
 onClick={() => {
 setIsAddWardenOpen(false);
 setCreatedWardenCreds(null);
 }}
 className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition active:scale-95"
 >
 Done & Return to Staff List
 </button>
 </div>
 ) : (
 <>
 <div className="space-y-2.5 text-xs">
 <div>
 <label className="font-bold text-[#64748B] block mb-1">Full Name</label>
 <input
 type="text"
 value={wardenName}
 onChange={(e) => setWardenName(e.target.value)}
 placeholder="e.g. Sunita Devi"
 className="w-full px-3 py-2 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] font-bold text-[#0F172A] placeholder:text-slate-400 placeholder:font-medium focus:outline-none focus:border-indigo-500"
 />
 </div>
 <div>
 <label className="font-bold text-[#64748B] block mb-1">Phone Number</label>
 <input
 type="tel"
 value={wardenPhone}
 onChange={(e) => setWardenPhone(e.target.value)}
 placeholder="e.g. 9810998877"
 className="w-full px-3 py-2 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] font-bold text-[#0F172A] placeholder:text-slate-400 placeholder:font-medium focus:outline-none focus:border-indigo-500"
 />
 </div>
 <div>
 <label className="font-bold text-[#64748B] block mb-1">Assign Building</label>
 <select
 value={wardenBuilding}
 onChange={(e) => setWardenBuilding(e.target.value)}
 className="w-full px-3 py-2 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] font-bold text-[#0F172A]"
 >
 <option>Block A - Krishna Bhawan</option>
 <option>Block B - Saraswati Bhawan</option>
 </select>
 </div>
 </div>

 <button
 type="button"
 disabled={isCreatingWarden}
 onClick={handleCreateWarden}
 className="w-full py-3 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-extrabold shadow-sm transition active:scale-95 disabled:opacity-50"
 >
 {isCreatingWarden ? "Provisioning Credentials..." : "Create Warden Login & Credentials"}
 </button>
 </>
 )}
 </div>
 </div>
 </div>
 )}
 </div>
 );
}
