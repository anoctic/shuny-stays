"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
 AlertCircle,
 CheckCircle2,
 CheckCheck,
 CloudUpload,
 Building2,
 Lock,
 Calendar,
 History,
 RefreshCw,
} from "lucide-react";
import {
 AttendanceStatus,
 BedAttendanceItem,
 UserRole,
} from "@/types/schema.types";
import {
 getAttendanceHistoryByDateAction,
 saveAttendanceAction,
} from "@/app/actions/attendance";
import { formatDeterministicDate } from "@/lib/utils/date-format";

interface FloorData {
 floor_id: string;
 floor_name: string;
 floor_number: number;
 beds: BedAttendanceItem[];
 stats: {
 total: number;
 present: number;
 onPass: number;
 absent: number;
 };
}

interface BuildingData {
 building_id: string;
 building_name: string;
 gender_type: string;
 floors: FloorData[];
 stats: {
 total: number;
 present: number;
 onPass: number;
 absent: number;
 };
}

interface AttendanceSheetProps {
 initialBuildings: BuildingData[];
 userRole: UserRole;
 userName: string;
 assignedBuildingIds?: string[];
 todayDateStr?: string;
}

export function AttendanceSheet({
 initialBuildings,
 userRole,
 userName,
 assignedBuildingIds = [],
 todayDateStr,
}: AttendanceSheetProps) {
 const router = useRouter();
 const isAdminScoped = userRole === "admin";
 const fallbackToday = todayDateStr || new Date().toISOString().slice(0, 10);
 const [selectedDate, setSelectedDate] = useState<string>(fallbackToday);
 const [buildingsData, setBuildingsData] = useState<BuildingData[]>(initialBuildings);
 const [loadingHistory, setLoadingHistory] = useState(false);
 const [selectedBuildingId, setSelectedBuildingId] = useState<string>("all");
 const [isPending, startTransition] = useTransition();
 const [savingBedIds, setSavingBedIds] = useState<Record<string, boolean>>({});
 const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
 const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
 const pendingOpsRef = useRef<Map<string, number>>(new Map());
 const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

 const showSuccessToast = (msg: string) => {
   setSaveErrorMsg(null);
   setSaveSuccessMsg(msg);
   if (successTimerRef.current) clearTimeout(successTimerRef.current);
   successTimerRef.current = setTimeout(() => setSaveSuccessMsg(null), 3500);
 };

 const buildStatusMap = (bldgs: BuildingData[]) => {
   const map: Record<string, { status: AttendanceStatus; tenant_id: string }> = {};
   bldgs.forEach((b) => {
     b.floors.forEach((f) => {
       f.beds.forEach((bed) => {
         map[bed.bed_id] = {
           status: bed.status,
           tenant_id: bed.tenant_id,
         };
       });
     });
   });
   return map;
 };

 // Maintain local state of bed statuses keyed by bed_id
 const [bedStatuses, setBedStatuses] = useState<
 Record<string, { status: AttendanceStatus; tenant_id: string }>
 >(() => buildStatusMap(initialBuildings));

 // Sync live server updates (from Realtime / router.refresh) for Today's Roll Call
 // without overwriting beds that currently have an in-flight tap save.
 useEffect(() => {
   if (selectedDate !== fallbackToday) return;
   setBuildingsData(initialBuildings);
   const fresh = buildStatusMap(initialBuildings);
   setBedStatuses((prev) => {
     const next: Record<string, { status: AttendanceStatus; tenant_id: string }> = {};
     Object.keys(fresh).forEach((bedId) => {
       if ((pendingOpsRef.current.get(bedId) || 0) > 0 && prev[bedId]) {
         next[bedId] = prev[bedId];
       } else {
         next[bedId] = fresh[bedId];
       }
     });
     return next;
   });
 }, [initialBuildings, selectedDate, fallbackToday]);

 const handleDateChange = async (newDate: string) => {
   if (!newDate) return;
   setSelectedDate(newDate);
   setSaveErrorMsg(null);
   setLoadingHistory(true);
   try {
     const res = await getAttendanceHistoryByDateAction(newDate, selectedBuildingId);
     if (res?.buildings) {
       setBuildingsData(res.buildings as BuildingData[]);
       setBedStatuses(buildStatusMap(res.buildings as BuildingData[]));
     }
   } finally {
     setLoadingHistory(false);
   }
 };

 const getYesterdayStr = () => {
   const [y, m, d] = fallbackToday.split("-").map(Number);
   const dt = new Date(Date.UTC(y, m - 1, d - 1));
   return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
 };

 // Filter buildings according to selection & admin permissions
 const filteredBuildings = buildingsData.filter((b) => {
 if (isAdminScoped && assignedBuildingIds.length > 0) {
 if (!assignedBuildingIds.includes(b.building_id)) return false;
 }
 if (selectedBuildingId === "all") return true;
 return b.building_id === selectedBuildingId;
 });

 // Compute live summary counts
 let presentCnt = 0;
 let absentCnt = 0;
 let passCnt = 0;

 filteredBuildings.forEach((b) => {
 b.floors.forEach((f) => {
 f.beds.forEach((bed) => {
 const st = bedStatuses[bed.bed_id]?.status || bed.status;
 if (st === "present") presentCnt++;
 else if (st === "absent") absentCnt++;
 else passCnt++;
 });
 });
 });

 // Immediate auto-save status toggle handler
 const handleStatusChange = async (
 bed: BedAttendanceItem,
 newStatus: AttendanceStatus
 ) => {
 const bedId = bed.bed_id;
 const prevStatus = bedStatuses[bedId]?.status || bed.status;

 pendingOpsRef.current.set(bedId, (pendingOpsRef.current.get(bedId) || 0) + 1);
 setSavingBedIds((prev) => ({ ...prev, [bedId]: true }));
 setSaveErrorMsg(null);
 setBedStatuses((prev) => ({
 ...prev,
 [bedId]: { status: newStatus, tenant_id: bed.tenant_id },
 }));

 try {
 const res = await saveAttendanceAction(
 [
 {
 tenant_id: bed.tenant_id,
 bed_id: bed.bed_id,
 floor_id: bed.floor_id,
 building_id: bed.building_id,
 status: newStatus,
 },
 ],
 selectedDate
 );

 if (res && "error" in res && res.error) {
 setBedStatuses((prev) => ({
 ...prev,
 [bedId]: { status: prevStatus, tenant_id: bed.tenant_id },
 }));
 setSaveErrorMsg(res.error);
 } else {
 showSuccessToast(
 `${bed.tenant_name}: Marked ${newStatus.replace("_", " ")} & synced live!`
 );
 router.refresh();
 }
 } catch {
 setBedStatuses((prev) => ({
 ...prev,
 [bedId]: { status: prevStatus, tenant_id: bed.tenant_id },
 }));
 setSaveErrorMsg("Failed to sync attendance. Please check connection and retry.");
 } finally {
 const remaining = Math.max(0, (pendingOpsRef.current.get(bedId) || 1) - 1);
 if (remaining === 0) pendingOpsRef.current.delete(bedId);
 else pendingOpsRef.current.set(bedId, remaining);
 setSavingBedIds((prev) => {
 const next = { ...prev };
 delete next[bedId];
 return next;
 });
 }
 };

 // Mark all remaining beds on a floor as "present" and immediately persist
 const handleMarkFloorRemainingPresent = async (floorBeds: BedAttendanceItem[]) => {
 const updates: {
 tenant_id: string;
 bed_id: string;
 floor_id: string;
 building_id: string;
 status: AttendanceStatus;
 }[] = [];

 floorBeds.forEach((bed) => {
 const current = bedStatuses[bed.bed_id]?.status || bed.status;
 if (current !== "day_pass" && current !== "night_pass") {
 updates.push({
 tenant_id: bed.tenant_id,
 bed_id: bed.bed_id,
 floor_id: bed.floor_id,
 building_id: bed.building_id,
 status: "present",
 });
 }
 });

 if (updates.length === 0) return;

 setSaveErrorMsg(null);
 setBedStatuses((prev) => {
 const next = { ...prev };
 updates.forEach((u) => {
 pendingOpsRef.current.set(u.bed_id, (pendingOpsRef.current.get(u.bed_id) || 0) + 1);
 next[u.bed_id] = { status: "present", tenant_id: u.tenant_id };
 });
 return next;
 });

 try {
 const res = await saveAttendanceAction(updates, selectedDate);
 if (res && "error" in res && res.error) {
 setSaveErrorMsg(res.error);
 } else {
 showSuccessToast(`Marked ${updates.length} resident(s) Present & synced live!`);
 router.refresh();
 }
 } catch {
 setSaveErrorMsg("Failed to save floor attendance. Please try again.");
 } finally {
 updates.forEach((u) => {
 const remaining = Math.max(0, (pendingOpsRef.current.get(u.bed_id) || 1) - 1);
 if (remaining === 0) pendingOpsRef.current.delete(u.bed_id);
 else pendingOpsRef.current.set(u.bed_id, remaining);
 });
 }
 };

 // Save & Sync all attendance
 const handleSaveAndSync = () => {
 setSaveErrorMsg(null);
 startTransition(async () => {
 const itemsToSave: {
 tenant_id: string;
 bed_id: string;
 floor_id: string;
 building_id: string;
 status: AttendanceStatus;
 }[] = [];

 filteredBuildings.forEach((b) => {
 b.floors.forEach((f) => {
 f.beds.forEach((bed) => {
 const entry = bedStatuses[bed.bed_id];
 if (entry) {
 itemsToSave.push({
 tenant_id: entry.tenant_id,
 bed_id: bed.bed_id,
 floor_id: bed.floor_id,
 building_id: bed.building_id,
 status: entry.status,
 });
 }
 });
 });
 });

 const res = await saveAttendanceAction(itemsToSave, selectedDate);
 if (res && "error" in res && res.error) {
 setSaveErrorMsg(res.error);
 return;
 }
 router.refresh();
 showSuccessToast(
 selectedDate === fallbackToday
 ? "Today's attendance saved & synced live to all Tenant apps!"
 : `Attendance for ${formatDeterministicDate(`${selectedDate}T12:00:00Z`)} saved & synced!`
 );
 });
 };

 const isViewingPastDate = selectedDate !== fallbackToday;
 const totalResidentsCount = presentCnt + passCnt + absentCnt;
 const presentPct = totalResidentsCount > 0 ? (presentCnt / totalResidentsCount) * 100 : 0;
 const passPct = totalResidentsCount > 0 ? (passCnt / totalResidentsCount) * 100 : 0;
 const absentPct = totalResidentsCount > 0 ? (absentCnt / totalResidentsCount) * 100 : 0;

 return (
 <div className="space-y-4 pb-24">
 {/* 0. Sunrise PG Header Row: Attendance + Date Filter Pills */}
 <div className="flex flex-wrap items-center justify-between gap-2.5">
 <div className="flex items-center gap-2">
 <h1 className="text-[20px] font-bold text-[#0F172A] tracking-tight">
 Attendance
 </h1>
 {isViewingPastDate && (
 <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-[#B45309] text-xs font-semibold tabular-nums">
 {formatDeterministicDate(`${selectedDate}T12:00:00Z`)}
 </span>
 )}
 </div>

 <div className="flex items-center gap-1.5 flex-wrap">
 <button
 type="button"
 onClick={() => handleDateChange(fallbackToday)}
 className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
 selectedDate === fallbackToday
 ? "bg-[#0F172A] text-white"
 : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
 }`}
 >
 Today
 </button>
 <button
 type="button"
 onClick={() => handleDateChange(getYesterdayStr())}
 className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
 selectedDate === getYesterdayStr()
 ? "bg-[#0F172A] text-white"
 : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
 }`}
 >
 Yesterday
 </button>
 <div className="flex items-center gap-1.5 bg-white border border-slate-200/80 rounded-full px-3 py-1">
 <Calendar className="w-3.5 h-3.5 text-[#1D5CE6]" />
 <input
 type="date"
 value={selectedDate}
 max={fallbackToday}
 onChange={(e) => handleDateChange(e.target.value)}
 className="text-xs font-semibold text-[#0F172A] bg-transparent focus:outline-hidden tabular-nums"
 aria-label="Select Attendance History Date"
 />
 </div>
 {loadingHistory && <RefreshCw className="w-4 h-4 animate-spin text-[#1D5CE6]" />}
 </div>
 </div>

 {/* 1. Sunrise PG Summary Card: 4-Column Metric Bar + Multi-Segment Progress Bar */}
 <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
 <div className="grid grid-cols-4 gap-2 text-center">
 <div>
 <div className="text-[18px] font-bold text-[#0D9F61] tabular-nums leading-tight">
 {presentCnt}
 </div>
 <div className="text-[11px] font-medium text-[#64748B] mt-0.5">Present</div>
 </div>
 <div>
 <div className="text-[18px] font-bold text-[#1D5CE6] tabular-nums leading-tight">
 {passCnt}
 </div>
 <div className="text-[11px] font-medium text-[#64748B] mt-0.5">On Pass</div>
 </div>
 <div>
 <div className="text-[18px] font-bold text-[#DC2626] tabular-nums leading-tight">
 {absentCnt}
 </div>
 <div className="text-[11px] font-medium text-[#64748B] mt-0.5">Absent</div>
 </div>
 <div>
 <div className="text-[18px] font-bold text-[#64748B] tabular-nums leading-tight">
 0
 </div>
 <div className="text-[11px] font-medium text-[#64748B] mt-0.5">Not Marked</div>
 </div>
 </div>

 <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden flex">
 {presentPct > 0 && (
 <div style={{ width: `${presentPct}%` }} className="bg-[#0D9F61] transition-all" />
 )}
 {passPct > 0 && (
 <div style={{ width: `${passPct}%` }} className="bg-[#1D5CE6] transition-all" />
 )}
 {absentPct > 0 && (
 <div style={{ width: `${absentPct}%` }} className="bg-[#DC2626] transition-all" />
 )}
 </div>
 </div>

 {/* 2. Building Switcher Tabs */}
 <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
 {!isAdminScoped && (
 <button
 type="button"
 onClick={() => setSelectedBuildingId("all")}
 className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-semibold shrink-0 transition cursor-pointer ${
 selectedBuildingId === "all"
 ? "bg-[#0F172A] text-white"
 : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
 }`}
 >
 <Building2 className="w-3.5 h-3.5" />
 <span>All Buildings</span>
 </button>
 )}

 {buildingsData.map((b) => {
 const locked = isAdminScoped && assignedBuildingIds.length > 0 && !assignedBuildingIds.includes(b.building_id);
 const selected = selectedBuildingId === b.building_id;

 return (
 <button
 key={b.building_id}
 type="button"
 onClick={() => {
 if (!locked) setSelectedBuildingId(b.building_id);
 }}
 className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-semibold shrink-0 transition cursor-pointer ${
 selected
 ? "bg-[#0F172A] text-white"
 : locked
 ? "opacity-50 bg-slate-100 text-slate-400 border border-slate-200"
 : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
 }`}
 >
 <span>{b.building_name}</span>
 {locked && <Lock className="w-3 h-3 text-slate-400" />}
 </button>
 );
 })}
 </div>

 {/* 3. Building Sections -> Floor Sections -> Resident Attendance Cards */}
 <div className="space-y-4">
 {filteredBuildings.map((building) => (
 <div key={building.building_id} className="space-y-3">
 {building.floors.map((floor) => {
 const remainingCount = floor.beds.filter((bed) => {
 const cur = bedStatuses[bed.bed_id]?.status || bed.status;
 return cur !== "present" && cur !== "day_pass" && cur !== "night_pass";
 }).length;

 return (
 <div key={floor.floor_id} className="space-y-2.5">
 {/* Floor Header Row: BLOCK A · FLOOR 1 + Mark Remaining Present (X) */}
 <div className="flex items-center justify-between gap-2 px-0.5">
 <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#64748B] truncate">
 {building.building_name} · {floor.floor_name}
 </h2>
 <button
 type="button"
 onClick={() => handleMarkFloorRemainingPresent(floor.beds)}
 className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF5] hover:bg-emerald-100 text-[#0D9F61] text-xs font-semibold transition active:scale-95 cursor-pointer shrink-0 tabular-nums"
 >
 <CheckCheck className="w-3.5 h-3.5" />
 <span>Mark Remaining Present ({remainingCount})</span>
 </button>
 </div>

 {floor.beds.length === 0 ? (
 <div className="bg-white border border-slate-200/80 rounded-2xl p-4 text-[13px] text-slate-500">
 No occupied beds on this floor.
 </div>
 ) : (
 <div className="space-y-2.5 md:space-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-3">
 {floor.beds.map((bed) => {
 const st = bedStatuses[bed.bed_id]?.status || bed.status;
 const hasPass = bed.active_pass_type != null;
 const initials = bed.tenant_name
 .split(" ")
 .map((n) => n[0])
 .join("")
 .slice(0, 2)
 .toUpperCase();

 return (
 <div
 key={bed.bed_id}
 className="bg-white border border-slate-200/80 rounded-2xl p-3.5 space-y-3"
 >
 <div className="flex items-center justify-between gap-2">
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-10 h-10 rounded-full bg-[#EEF4FF] text-[#1D5CE6] flex items-center justify-center font-bold text-sm shrink-0">
 {initials}
 </div>
 <div className="min-w-0">
 <div className="text-[15px] font-semibold text-[#0F172A] truncate flex items-center gap-1.5">
 <span>{bed.tenant_name}</span>
 {savingBedIds[bed.bed_id] && (
 <span className="text-[11px] font-semibold text-[#1D5CE6] animate-pulse">
 Syncing...
 </span>
 )}
 </div>
 <div className="text-[12.5px] text-[#64748B] tabular-nums">
 Room {bed.room_number} · {bed.bed_name}
 </div>
 </div>
 </div>

 {hasPass && (
 <span
 className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
 bed.active_pass_type === "day_pass"
 ? "bg-amber-50 text-[#B45309]"
 : "bg-[#EEF4FF] text-[#1D5CE6]"
 }`}
 >
 {bed.active_pass_type === "day_pass" ? "Day Pass" : "Night Pass"}
 </span>
 )}
 </div>

 {/* 4-Column Status Button Grid */}
 <div className="grid grid-cols-4 gap-1.5">
 <button
 type="button"
 onClick={() => handleStatusChange(bed, "present")}
 className={`py-2 rounded-xl text-[12px] font-semibold transition cursor-pointer ${
 st === "present"
 ? "bg-[#0D9F61] text-white"
 : "bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Present
 </button>

 <button
 type="button"
 onClick={() => handleStatusChange(bed, "absent")}
 className={`py-2 rounded-xl text-[12px] font-semibold transition cursor-pointer ${
 st === "absent"
 ? "bg-[#DC2626] text-white"
 : "bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Absent
 </button>

 <button
 type="button"
 onClick={() => handleStatusChange(bed, "day_pass")}
 className={`py-2 rounded-xl text-[12px] font-semibold transition cursor-pointer ${
 st === "day_pass"
 ? "bg-[#D97706] text-white"
 : "bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Day Pass
 </button>

 <button
 type="button"
 onClick={() => handleStatusChange(bed, "night_pass")}
 className={`py-2 rounded-xl text-[12px] font-semibold transition cursor-pointer ${
 st === "night_pass"
 ? "bg-[#1D5CE6] text-white"
 : "bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Night Pass
 </button>
 </div>
 </div>
 );
 })}
 </div>
 )}
 </div>
 );
 })}
 </div>
 ))}
 </div>

 {/* Error Toast */}
 {saveErrorMsg && (
 <div className="p-3 rounded-2xl bg-[#FEF2F2] border border-red-200 text-[#DC2626] text-xs font-semibold flex items-center gap-2">
 <AlertCircle className="w-4 h-4 shrink-0" />
 <span>{saveErrorMsg}</span>
 </div>
 )}

 {/* Save Success Toast */}
 {saveSuccessMsg && (
 <div className="p-3 rounded-2xl bg-[#0F172A] text-white text-xs font-semibold flex items-center gap-2 shadow-lg animate-in fade-in">
 <CheckCircle2 className="w-4 h-4 text-[#0D9F61] shrink-0" />
 <span>{saveSuccessMsg}</span>
 </div>
 )}

 {/* Sticky Bottom Action Bar fixed above bottom nav */}
 <div className="fixed bottom-[72px] inset-x-0 max-w-md mx-auto px-4 z-30 lg:static lg:max-w-none lg:px-0 lg:pt-2">
 <button
 type="button"
 onClick={handleSaveAndSync}
 disabled={isPending}
 className="w-full py-3 rounded-2xl bg-[#1D5CE6] hover:bg-[#1749B8] text-white text-[14px] font-semibold shadow-md flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
 >
 <CloudUpload className="w-4 h-4" />
 <span>{isPending ? "Syncing..." : "Saved · Sync again"}</span>
 </button>
 </div>
 </div>
 );
}
