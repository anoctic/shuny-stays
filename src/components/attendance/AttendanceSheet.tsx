"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
 AlertCircle,
 CheckCircle2,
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

 return (
 <div className="space-y-3.5 pb-20">
 {/* 0. Attendance History Date Switcher Bar */}
 <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-2.5">
 <div className="flex items-center gap-2">
 <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
 <History className="w-4 h-4" />
 </div>
 <div>
 <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
 <span>{isViewingPastDate ? "Attendance History" : "Today's Roll Call"}</span>
 {isViewingPastDate && (
 <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[9.5px] font-black">
 {formatDeterministicDate(`${selectedDate}T12:00:00Z`)}
 </span>
 )}
 </div>
 <p className="text-[10px] text-slate-500">
 Select any date to inspect past resident attendance or mark roll call
 </p>
 </div>
 </div>

 <div className="flex items-center gap-1.5 flex-wrap">
 <button
 type="button"
 onClick={() => handleDateChange(fallbackToday)}
 className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black border transition ${
 selectedDate === fallbackToday
 ? "bg-indigo-600 text-white border-indigo-600"
 : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
 }`}
 >
 Today
 </button>
 <button
 type="button"
 onClick={() => handleDateChange(getYesterdayStr())}
 className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black border transition ${
 selectedDate === getYesterdayStr()
 ? "bg-indigo-600 text-white border-indigo-600"
 : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
 }`}
 >
 Yesterday
 </button>
 <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1">
 <Calendar className="w-3.5 h-3.5 text-indigo-600" />
 <input
 type="date"
 value={selectedDate}
 max={fallbackToday}
 onChange={(e) => handleDateChange(e.target.value)}
 className="text-[11px] font-black text-slate-900 bg-transparent focus:outline-hidden"
 aria-label="Select Attendance History Date"
 />
 </div>
 {loadingHistory && <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />}
 </div>
 </div>

 {/* 1. Daily Roll Call Summary Header Card */}
 <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm flex items-center justify-between gap-2">
 <div>
 <div className="text-xs font-extrabold text-slate-900">Daily Bed Roll Call</div>
 <div className="text-[10px] text-slate-400">Auto-detects active Day & Night passes</div>
 </div>
 <div className="flex items-center gap-1 text-[10px] font-extrabold tabular-nums">
 <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
 {presentCnt} Present
 </span>
 <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
 {passCnt} Pass
 </span>
 <span className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
 {absentCnt} Absent
 </span>
 </div>
 </div>

 {/* 2. Building Switcher Tabs */}
 <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
 {!isAdminScoped && (
 <button
 onClick={() => setSelectedBuildingId("all")}
 className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 border transition ${
 selectedBuildingId === "all"
 ? "bg-indigo-600 text-white border-transparent shadow-xs"
 : "bg-white text-slate-800 border-slate-200"
 }`}
 >
 All Buildings
 </button>
 )}

 {buildingsData.map((b) => {
 const locked = isAdminScoped && assignedBuildingIds.length > 0 && !assignedBuildingIds.includes(b.building_id);
 const selected = selectedBuildingId === b.building_id;

 return (
 <button
 key={b.building_id}
 onClick={() => {
 if (!locked) setSelectedBuildingId(b.building_id);
 }}
 className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 flex items-center gap-1 border transition ${
 selected
 ? "bg-indigo-600 text-white border-transparent shadow-xs"
 : locked
 ? "opacity-50 bg-slate-100 text-slate-400 border-slate-200"
 : "bg-white text-slate-800 border-slate-200"
 }`}
 >
 <span>{b.building_name}</span>
 {locked && <Lock className="w-3 h-3 text-slate-400" />}
 </button>
 );
 })}
 </div>

 {/* 3. Building Sections -> Floor Sections -> Occupied Bed Rows */}
 <div className="space-y-3.5">
 {filteredBuildings.map((building) => (
 <div
 key={building.building_id}
 className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden"
 >
 {/* Building Header */}
 <div className="px-3.5 py-2.5 bg-slate-900 text-white flex items-center justify-between">
 <span className="text-xs font-extrabold">{building.building_name}</span>
 <span className="text-[10px] text-slate-300">
 {building.floors.length} Floors • {building.gender_type}
 </span>
 </div>

 {/* Floors List */}
 <div className="p-3.5 space-y-3">
 {building.floors.map((floor) => {
 const flPresent = floor.beds.filter(
 (bed) => (bedStatuses[bed.bed_id]?.status || bed.status) === "present"
 ).length;

 return (
 <div key={floor.floor_id} className="space-y-2">
 {/* Floor Sub-header */}
 <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
 <span className="text-[11px] font-extrabold text-slate-900">
 {floor.floor_name}{" "}
 <span className="text-emerald-700">
 ({flPresent}/{floor.beds.length} Present)
 </span>
 </span>
 <button
 type="button"
 onClick={() => handleMarkFloorRemainingPresent(floor.beds)}
 className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[9.5px] font-extrabold border border-emerald-200 active:scale-95 transition"
 >
 Mark Remaining Present
 </button>
 </div>

 {/* Beds on Floor: 1 col mobile, 2 col md, 3 col lg, 4 col xl */}
 {floor.beds.length === 0 ? (
 <p className="text-[10.5px] text-slate-400 px-2">
 No occupied beds on this floor.
 </p>
 ) : (
 <div className="space-y-2 md:space-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 md:gap-3">
 {floor.beds.map((bed) => {
 const st = bedStatuses[bed.bed_id]?.status || bed.status;
 const hasPass = bed.active_pass_type != null;

 return (
 <div
 key={bed.bed_id}
 className="p-2.5 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-2 hover:border-slate-300 transition flex flex-col justify-between"
 >
 <div className="flex items-center justify-between">
 <div>
 <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
 <span>{bed.tenant_name}</span>
 {savingBedIds[bed.bed_id] && (
 <span className="text-[9px] font-bold text-indigo-600 animate-pulse">
 Syncing...
 </span>
 )}
 </div>
 <div className="text-[10px] text-slate-400">
 Room {bed.room_number} • {bed.bed_name}
 </div>
 </div>
 {hasPass && (
 <span
 className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
 bed.active_pass_type === "day_pass"
 ? "bg-amber-50 text-amber-700 border border-amber-200"
 : "bg-indigo-50 text-indigo-700 border border-indigo-200"
 }`}
 >
 Active {bed.active_pass_type === "day_pass" ? "Day Pass" : "Night Pass"}
 </span>
 )}
 </div>

 {/* 4 Quick-Tap Attendance Status Pills */}
 <div className="grid grid-cols-4 gap-1">
 <button
 type="button"
 onClick={() => handleStatusChange(bed, "present")}
 className={`py-1.5 rounded-lg text-[9.5px] font-extrabold border transition cursor-pointer ${
 st === "present"
 ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
 : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
 }`}
 >
 Present
 </button>

 <button
 type="button"
 onClick={() => handleStatusChange(bed, "absent")}
 className={`py-1.5 rounded-lg text-[9.5px] font-extrabold border transition cursor-pointer ${
 st === "absent"
 ? "bg-rose-600 text-white border-rose-600 shadow-xs"
 : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
 }`}
 >
 Absent
 </button>

 <button
 type="button"
 onClick={() => handleStatusChange(bed, "day_pass")}
 className={`py-1.5 rounded-lg text-[9.5px] font-extrabold border transition cursor-pointer ${
 st === "day_pass"
 ? "bg-amber-500 text-slate-950 border-amber-500 shadow-xs"
 : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
 }`}
 >
 Day Pass
 </button>

 <button
 type="button"
 onClick={() => handleStatusChange(bed, "night_pass")}
 className={`py-1.5 rounded-lg text-[9.5px] font-extrabold border transition cursor-pointer ${
 st === "night_pass"
 ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
 : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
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
 </div>
 ))}
 </div>

 {/* Error Toast */}
 {saveErrorMsg && (
 <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2 shadow-sm">
 <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
 <span>{saveErrorMsg}</span>
 </div>
 )}

 {/* Save Success Toast */}
 {saveSuccessMsg && (
 <div className="p-3 rounded-2xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-between gap-2 shadow-lg animate-in fade-in">
 <div className="flex items-center gap-2">
 <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
 <span>{saveSuccessMsg}</span>
 </div>
 </div>
 )}

 {/* Sticky Save & Sync Attendance Bottom Bar */}
 <div className="sticky bottom-20 z-20 pt-2">
 <button
 type="button"
 onClick={handleSaveAndSync}
 disabled={isPending}
 className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-1.5 transition active:scale-[0.99]"
 >
 <CheckCircle2 className="w-4 h-4" />
 <span>{isPending ? "Syncing to Student Apps..." : "Save & Sync Attendance to Tenant Apps"}</span>
 </button>
 </div>
 </div>
 );
}
