"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { computeTenantCycleStatus } from "@/lib/utils/billing-cycle";
import {
 FileSpreadsheet,
 Layers,
 Plus,
 Lock,
 ChevronRight,
 UserPlus,
 Trash2,
 Clock,
 AlertTriangle,
 BedDouble,
 X,
 CheckCircle2,
 LayoutGrid,
 Pencil,
 Building2,
 Check,
} from "lucide-react";
import { BuildingItem, FloorItem, RoomItem, BedItem } from "@/lib/data/rooms";
import { BedProfileSheet } from "./BedProfileSheet";
import {
 WalkInSheet,
 AutoBuildingSheet,
 AddFloorSheet,
 AddRoomSheet,
 AddBedSheet,
} from "./RoomsSheets";
import { BulkSetupModal } from "./BulkSetupModal";
import {
 deleteBuildingAction,
 deleteFloorAction,
 deleteRoomAction,
 deleteBedAction,
} from "@/app/actions/rooms-and-ops";

interface RoomsExplorerProps {
 initialBuildings: BuildingItem[];
 userRole: "owner" | "admin" | "super_admin" | "tenant";
 activePasses?: { tenantId: string; passType: "day_pass" | "night_pass"; status: string }[];
 pgName?: string;
 pgUpiId?: string;
 welcomeTemplate?: string | null;
 customTemplate?: string | null;
}

export function RoomsExplorer({
 initialBuildings,
 userRole,
 activePasses = [],
 pgName,
 pgUpiId,
 welcomeTemplate,
 customTemplate,
}: RoomsExplorerProps) {
 const router = useRouter();
 useRealtimeSync(["buildings", "floors", "rooms", "beds", "tenants", "rent_payments", "security_deposits", "gate_passes", "complaints", "pgs"]);

 const isOwner = userRole === "owner" || userRole === "super_admin";
 const [selectedBuildingId, setSelectedBuildingId] = useState<string>("all");
 const [selectedFloorByBuilding, setSelectedFloorByBuilding] = useState<Record<string, number>>({});
 const [deletingId, setDeletingId] = useState<string | null>(null);
 const [isEditLayout, setIsEditLayout] = useState<boolean>(false);

 // Active Bottom Sheet Targets
 const [activeProfileBed, setActiveProfileBed] = useState<{
 building: BuildingItem;
 floor: FloorItem;
 floorIdx: number;
 room: RoomItem;
 bed: BedItem;
 bedIdx: number;
 } | null>(null);

 const [activeWalkInBed, setActiveWalkInBed] = useState<{
 building: BuildingItem;
 floor: FloorItem;
 floorIdx: number;
 room: RoomItem;
 bedIdx: number;
 } | null>(null);

 const [isAutoBuildingOpen, setIsAutoBuildingOpen] = useState(false);
 const [addFloorBuilding, setAddFloorBuilding] = useState<BuildingItem | null>(null);
 const [addRoomTarget, setAddRoomTarget] = useState<{ building: BuildingItem; floorIdx: number } | null>(null);
 const [addBedTarget, setAddBedTarget] = useState<{ building: BuildingItem; floorIdx: number; roomId: string } | null>(null);
 const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);
 const [activeDirectoryFilter, setActiveDirectoryFilter] = useState<
 "none" | "vacant" | "3days" | "7days" | "expired" | "all_cycles"
 >("none");

 const resolvedProfileBed = activeProfileBed
 ? (() => {
 const lb = initialBuildings.find((b) => b.id === activeProfileBed.building.id);
 if (!lb) return null;
 const lf = lb.floors[activeProfileBed.floorIdx];
 const lr = lf?.rooms.find((r) => r.id === activeProfileBed.room.id);
 const lbed = lr?.beds[activeProfileBed.bedIdx];
 return lb && lf && lr && lbed && lbed.occupied && lbed.tenant
 ? {
 building: lb,
 floor: lf,
 floorIdx: activeProfileBed.floorIdx,
 room: lr,
 bed: lbed,
 bedIdx: activeProfileBed.bedIdx,
 }
 : null;
 })()
 : null;

 // Scoped buildings (Admins see their assigned buildings, Owners see all)
 const visibleBuildings =
 selectedBuildingId === "all"
 ? initialBuildings
 : initialBuildings.filter((b) => b.id === selectedBuildingId);

 // Stats, Vacant Beds list & Tenant Monthly Cycle Expiry calculation
 let totalBeds = 0;
 let occupiedBeds = 0;
 let expectedRent = 0;
 let collectedRent = 0;

 const vacantBedsList: {
 building: BuildingItem;
 floor: FloorItem;
 floorIdx: number;
 room: RoomItem;
 bed: BedItem;
 bedIdx: number;
 }[] = [];

 const tenantCycleList: {
 building: BuildingItem;
 floor: FloorItem;
 floorIdx: number;
 room: RoomItem;
 bed: BedItem;
 bedIdx: number;
 cycle: ReturnType<typeof computeTenantCycleStatus>;
 }[] = [];

 visibleBuildings.forEach((b) => {
 b.floors.forEach((f, fIdx) => {
 f.rooms.forEach((r) => {
 r.beds.forEach((bed, bIdx) => {
 totalBeds++;
 if (bed.occupied && bed.tenant) {
 occupiedBeds++;
 const monthlyRent = bed.tenant.rent || r.rent;
 expectedRent += monthlyRent;
 if (bed.tenant.rentPaid) {
 collectedRent += monthlyRent;
 }
 tenantCycleList.push({
 building: b,
 floor: f,
 floorIdx: fIdx,
 room: r,
 bed,
 bedIdx: bIdx,
 cycle: computeTenantCycleStatus({
 checkInDate: bed.tenant.joinDate,
 rentPaid: bed.tenant.rentPaid,
 lastPaidAt: bed.tenant.lastRentPaidAt,
 }),
 });
 } else {
 vacantBedsList.push({
 building: b,
 floor: f,
 floorIdx: fIdx,
 room: r,
 bed,
 bedIdx: bIdx,
 });
 }
 });
 });
 });
 });

 tenantCycleList.sort((a, b) => a.cycle.daysLeft - b.cycle.daysLeft);
 const expiredCycles = tenantCycleList.filter((item) => item.cycle.daysLeft < 0);
 const threeDayCycles = tenantCycleList.filter(
 (item) => item.cycle.daysLeft >= 0 && item.cycle.daysLeft <= 3
 );
 const sevenDayCycles = tenantCycleList.filter(
 (item) => item.cycle.daysLeft >= 4 && item.cycle.daysLeft <= 7
 );
 const activeSafeCycles = tenantCycleList.filter((item) => item.cycle.daysLeft > 7);
 const vacantBeds = totalBeds - occupiedBeds;
 const pendingRent = Math.max(0, expectedRent - collectedRent);
 const pendingResidentsCount = tenantCycleList.filter(
 (item) => !item.bed.tenant?.rentPaid || item.cycle.daysLeft < 0
 ).length;

 const getActivePassForTenant = (tenantId?: string) => {
 if (!tenantId) return null;
 return activePasses.find((p) => p.tenantId === tenantId) || null;
 };

 // --- DELETE HANDLERS (OWNER ONLY) ---
 const handleDeleteBuilding = async (buildingId: string, buildingName: string) => {
 if (
 !window.confirm(
 `Are you sure you want to delete building "${buildingName}"? All vacant floors, rooms, and beds inside it will be permanently deleted.`
 )
 ) {
 return;
 }
 setDeletingId(buildingId);
 try {
 const res = await deleteBuildingAction(buildingId);
 if ("error" in res && res.error) {
 alert(res.error);
 } else {
 router.refresh();
 }
 } finally {
 setDeletingId(null);
 }
 };

 const handleDeleteFloor = async (floorId: string, floorName: string) => {
 if (!window.confirm(`Are you sure you want to delete floor "${floorName}"?`)) {
 return;
 }
 setDeletingId(floorId);
 try {
 const res = await deleteFloorAction(floorId);
 if ("error" in res && res.error) {
 alert(res.error);
 } else {
 router.refresh();
 }
 } finally {
 setDeletingId(null);
 }
 };

 const handleDeleteRoom = async (roomId: string, roomNumber: string | number) => {
 if (!window.confirm(`Are you sure you want to delete Room ${roomNumber}?`)) {
 return;
 }
 setDeletingId(roomId);
 try {
 const res = await deleteRoomAction(roomId);
 if ("error" in res && res.error) {
 alert(res.error);
 } else {
 router.refresh();
 }
 } finally {
 setDeletingId(null);
 }
 };

 const handleDeleteBed = async (bedId: string, bedLabel: string) => {
 if (!window.confirm(`Are you sure you want to delete Bed ${bedLabel}?`)) {
 return;
 }
 setDeletingId(bedId);
 try {
 const res = await deleteBedAction(bedId);
 if ("error" in res && res.error) {
 alert(res.error);
 } else {
 router.refresh();
 }
 } finally {
 setDeletingId(null);
 }
 };

 return (
 <div className="space-y-3.5">
 <div className="lg:grid lg:grid-cols-12 lg:gap-6 items-start">
 {/* Left: Property Explorer & Room Grid */}
 <div className={activeProfileBed ? "space-y-4 lg:col-span-8" : "space-y-4 lg:col-span-12"}>
 {/* 0. Sunrise PG Header Row: Title + Edit Layout */}
 <div className="flex items-center justify-between gap-2">
 <h1 className="text-[20px] font-bold text-[#0F172A] tracking-tight">
 Rooms &amp; Beds
 </h1>
 {isOwner && (
 <div className="flex items-center gap-2 shrink-0">
 <button
 type="button"
 onClick={() => setIsEditLayout((prev) => !prev)}
 className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
 isEditLayout
 ? "bg-[#0F172A] text-white"
 : "bg-white border border-slate-200/80 hover:bg-slate-50 text-[#0F172A]"
 }`}
 >
 {isEditLayout ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5 text-slate-500" />}
 <span>{isEditLayout ? "Done" : "Edit Layout"}</span>
 </button>
 </div>
 )}
 </div>

 {/* 1. Light SaaS 2x2 KPI Grid (2 cols mobile, 4 cols desktop) */}
 <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
 <button
 type="button"
 onClick={() => setActiveDirectoryFilter("none")}
 className={`text-left bg-white border rounded-[20px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition cursor-pointer ${
 activeDirectoryFilter === "none"
 ? "border-[#4F46E5]/40 ring-1 ring-[#4F46E5]/20"
 : "border-[rgba(226,232,240,0.75)] hover:border-slate-300"
 }`}
 >
 <div className="text-[12px] font-medium text-[#64748B]">
 Filled Beds
 </div>
 <div className="text-[22px] font-bold text-[#4F46E5] tabular-nums mt-1 leading-tight">
 {occupiedBeds}/{totalBeds}
 </div>
 <div className="text-[12px] font-medium text-[#64748B] tabular-nums mt-1">
 {totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0}% occupied
 </div>
 </button>

 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "vacant" ? "none" : "vacant"))
 }
 className={`text-left bg-white border rounded-[20px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition cursor-pointer ${
 activeDirectoryFilter === "vacant"
 ? "border-[#059669] ring-2 ring-[#059669]/20 bg-emerald-50/40"
 : "border-[rgba(226,232,240,0.75)] hover:border-[#059669]/50"
 }`}
 >
 <div className="text-[12px] font-medium text-[#64748B] flex items-center justify-between">
 <span>Empty Beds</span>
 <BedDouble className="w-4 h-4 text-[#059669]" />
 </div>
 <div className="text-[22px] font-bold text-[#059669] tabular-nums mt-1 leading-tight">
 {vacantBeds}
 </div>
 <div className="text-[12px] font-medium text-[#059669] mt-1">
 {activeDirectoryFilter === "vacant" ? "Showing empty ✓" : "Tap to show"}
 </div>
 </button>

 <button
 type="button"
 onClick={() => router.push("/dashboard/ledger")}
 className="text-left bg-white border border-[rgba(226,232,240,0.75)] hover:border-[#059669]/50 rounded-[20px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition cursor-pointer"
 >
 <div className="text-[12px] font-medium text-[#64748B]">
 Rent Collected
 </div>
 <div className="text-[22px] font-bold text-[#059669] tabular-nums mt-1 leading-tight">
 ₹{collectedRent.toLocaleString("en-IN")}
 </div>
 <div className="text-[12px] font-medium text-[#64748B] mt-1">
 This month
 </div>
 </button>

 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "expired" ? "none" : "expired"))
 }
 className={`text-left bg-white border rounded-[20px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition cursor-pointer ${
 activeDirectoryFilter === "expired"
 ? "border-[#E11D48] ring-2 ring-[#E11D48]/20 bg-rose-50/40"
 : "border-[rgba(226,232,240,0.75)] hover:border-[#E11D48]/40"
 }`}
 >
 <div className="text-[12px] font-medium text-[#64748B]">
 Pending Rent
 </div>
 <div className="text-[22px] font-bold text-[#E11D48] tabular-nums mt-1 leading-tight">
 ₹{pendingRent.toLocaleString("en-IN")}
 </div>
 <div className="text-[12px] font-medium text-[#E11D48] tabular-nums mt-1">
 {pendingResidentsCount} residents
 </div>
 </button>
 </div>

 {/* 2. Rent Cycle Ends In — Horizontal Pill Row (Exact Screenshot Match) */}
 <div className="space-y-2">
 <div className="text-[13px] font-medium text-[#64748B]">
 Rent cycle ends in
 </div>
 <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
 <button
 type="button"
 onClick={() => setActiveDirectoryFilter("none")}
 className={`px-4 py-1.5 rounded-full text-[13.5px] font-semibold shrink-0 transition cursor-pointer ${
 activeDirectoryFilter === "none"
 ? "bg-[#0F172A] text-white"
 : "bg-white border border-slate-200/90 text-[#0F172A] hover:bg-slate-50"
 }`}
 >
 All
 </button>
 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "3days" ? "none" : "3days"))
 }
 className={`px-4 py-1.5 rounded-full text-[13.5px] font-semibold shrink-0 transition cursor-pointer tabular-nums ${
 activeDirectoryFilter === "3days"
 ? "bg-[#0F172A] text-white"
 : "bg-white border border-slate-200/90 text-[#0F172A] hover:bg-slate-50"
 }`}
 >
 &lt;= 3 Days{threeDayCycles.length > 0 ? ` (${threeDayCycles.length})` : ""}
 </button>
 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "7days" ? "none" : "7days"))
 }
 className={`px-4 py-1.5 rounded-full text-[13.5px] font-semibold shrink-0 transition cursor-pointer tabular-nums ${
 activeDirectoryFilter === "7days"
 ? "bg-[#0F172A] text-white"
 : "bg-white border border-slate-200/90 text-[#0F172A] hover:bg-slate-50"
 }`}
 >
 4-7 Days{sevenDayCycles.length > 0 ? ` (${sevenDayCycles.length})` : ""}
 </button>
 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "expired" ? "none" : "expired"))
 }
 className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[13.5px] font-semibold shrink-0 transition cursor-pointer tabular-nums ${
 activeDirectoryFilter === "expired"
 ? "bg-[#0F172A] text-white"
 : "bg-white border border-slate-200/90 text-[#0F172A] hover:bg-slate-50"
 }`}
 >
 <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0" />
 <span>Overdue{expiredCycles.length > 0 ? ` (${expiredCycles.length})` : ""}</span>
 </button>
 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "all_cycles" ? "none" : "all_cycles"))
 }
 className={`px-4 py-1.5 rounded-full text-[13.5px] font-semibold shrink-0 transition cursor-pointer tabular-nums ${
 activeDirectoryFilter === "all_cycles"
 ? "bg-[#0F172A] text-white"
 : "bg-white border border-slate-200/90 text-[#0F172A] hover:bg-slate-50"
 }`}
 >
 Active (&gt;7 Days){activeSafeCycles.length > 0 ? ` (${activeSafeCycles.length})` : ""}
 </button>
 </div>
 </div>

 {/* FILTERED VIEW 1: VACANT BEDS ONLY LIST */}
 {activeDirectoryFilter === "vacant" && (
 <div className="bg-white border border-emerald-200 rounded-2xl p-4 shadow-sm space-y-3">
 <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
 <div>
 <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
 <BedDouble className="w-4 h-4 text-emerald-600" />
 <span>Vacant Beds Available ({vacantBedsList.length})</span>
 </h3>
 <p className="text-[10.5px] text-slate-500">
 Only vacant beds ready for walk-in allotment are shown below.
 </p>
 </div>
 <button
 type="button"
 onClick={() => setActiveDirectoryFilter("none")}
 className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-extrabold transition"
 >
 ← All Rooms
 </button>
 </div>

 {vacantBedsList.length === 0 ? (
 <div className="p-6 text-center text-xs font-bold text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
 Abhi koi bed vacant nahi hai — 100% beds occupied hain!
 </div>
 ) : (
 <div className="space-y-2 md:space-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-2.5">
 {vacantBedsList.map((vb) => (
 <div
 key={vb.bed.id}
 className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between gap-2"
 >
 <div className="min-w-0">
 <div className="text-xs font-black text-slate-900 truncate">
 Room {vb.room.number} • {vb.bed.label}
 </div>
 <div className="text-[10px] font-semibold text-slate-600 truncate">
 {vb.building.name} • {vb.floor.name}
 </div>
 <div className="text-[10.5px] font-extrabold text-emerald-700 mt-0.5">
 ₹{vb.room.rent.toLocaleString("en-IN")}/mo • {vb.room.sharing}-Seater
 </div>
 </div>
 {isOwner ? (
 <button
 type="button"
 onClick={() =>
 setActiveWalkInBed({
 building: vb.building,
 floor: vb.floor,
 floorIdx: vb.floorIdx,
 room: vb.room,
 bedIdx: vb.bedIdx,
 })
 }
 className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-extrabold shrink-0 shadow-xs active:scale-95 transition cursor-pointer"
 >
 + Walk-In
 </button>
 ) : (
 <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
 Vacant
 </span>
 )}
 </div>
 ))}
 </div>
 )}
 </div>
 )}

 {/* FILTERED VIEW 2: EXPIRY WATCH LIST (<= 3 DAYS, 4-7 DAYS, EXPIRED, ACTIVE >7D) */}
 {(activeDirectoryFilter === "3days" ||
 activeDirectoryFilter === "7days" ||
 activeDirectoryFilter === "expired" ||
 activeDirectoryFilter === "all_cycles") && (() => {
 const activeList =
 activeDirectoryFilter === "3days"
 ? threeDayCycles
 : activeDirectoryFilter === "7days"
 ? sevenDayCycles
 : activeDirectoryFilter === "expired"
 ? expiredCycles
 : activeSafeCycles;
 const headingTitle =
 activeDirectoryFilter === "3days"
 ? `Expiring in ≤ 3 Days (${activeList.length})`
 : activeDirectoryFilter === "7days"
 ? `Expiring in 4–7 Days (${activeList.length})`
 : activeDirectoryFilter === "expired"
 ? `Expired / Overdue Month Cycles (${activeList.length})`
 : `All Active Cycles (>7 Days Left) (${activeList.length})`;

 return (
 <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
 <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
 <div>
 <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
 <AlertTriangle className="w-4 h-4 text-amber-600" />
 <span>{headingTitle}</span>
 </h3>
 <p className="text-[10.5px] text-slate-500">
 Kisi bhi tenant par tap karein uske bed, rent, deposit aur KYC details kholne ke liye.
 </p>
 </div>
 <button
 type="button"
 onClick={() => setActiveDirectoryFilter("none")}
 className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-extrabold transition"
 >
 ← All Rooms
 </button>
 </div>

 {activeList.length === 0 ? (
 <div className="p-6 text-center text-xs font-bold text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
 Is category me abhi koi tenant nahi hai.
 </div>
 ) : (
 <>
 {/* Mobile List */}
 <div className="space-y-2 md:hidden">
 {activeList.map((item) => {
 const isUrgent3d = item.cycle.daysLeft >= 0 && item.cycle.daysLeft <= 3;
 const isExp = item.cycle.daysLeft < 0;
 return (
 <button
 key={item.bed.id}
 type="button"
 onClick={() =>
 setActiveProfileBed({
 building: item.building,
 floor: item.floor,
 floorIdx: item.floorIdx,
 room: item.room,
 bed: item.bed,
 bedIdx: item.bedIdx,
 })
 }
 className="w-full text-left p-3 rounded-xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200 flex items-center justify-between gap-2 transition"
 >
 <div className="min-w-0">
 <div className="text-xs font-black text-slate-900 truncate">
 {item.bed.tenant?.name} • Room {item.room.number} ({item.bed.label})
 </div>
 <div className="text-[10px] text-slate-500 truncate">
 {item.building.name} • Ends {item.cycle.formattedEndDate}
 </div>
 <div className="flex items-center gap-1.5 mt-1 flex-wrap">
 {isUrgent3d && (
 <span className="px-1.5 py-0.5 rounded bg-amber-100 text-rose-700 border border-rose-200 text-[9px] font-black">
 ⚡ ≤ 3 Days Alert
 </span>
 )}
 <span
 className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${
 isExp
 ? "bg-rose-50 text-rose-700 border-rose-200"
 : isUrgent3d
 ? "bg-amber-50 text-amber-800 border-amber-200"
 : "bg-emerald-50 text-emerald-700 border-emerald-200"
 }`}
 >
 {item.cycle.badgeText}
 </span>
 </div>
 </div>
 <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
 </button>
 );
 })}
 </div>

 {/* Desktop Table with Extra 3-Day Column */}
 <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
 <table className="w-full text-left text-xs">
 <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-500">
 <tr>
 <th className="px-3.5 py-2.5">Tenant</th>
 <th className="px-3.5 py-2.5">Room &amp; Bed</th>
 <th className="px-3.5 py-2.5">Month End Date</th>
 <th className="px-3.5 py-2.5">3-Day Left Status</th>
 <th className="px-3.5 py-2.5">Remaining Days</th>
 <th className="px-3.5 py-2.5 text-right">Bed Details</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100">
 {activeList.map((item) => {
 const isUrgent3d = item.cycle.daysLeft >= 0 && item.cycle.daysLeft <= 3;
 const isExp = item.cycle.daysLeft < 0;
 return (
 <tr
 key={item.bed.id}
 onClick={() =>
 setActiveProfileBed({
 building: item.building,
 floor: item.floor,
 floorIdx: item.floorIdx,
 room: item.room,
 bed: item.bed,
 bedIdx: item.bedIdx,
 })
 }
 className="hover:bg-indigo-50/60 cursor-pointer transition"
 >
 <td className="px-3.5 py-2.5">
 <div className="font-extrabold text-slate-900">{item.bed.tenant?.name}</div>
 <div className="text-[10px] text-slate-400 font-mono">{item.bed.tenant?.phone}</div>
 </td>
 <td className="px-3.5 py-2.5">
 <div className="font-bold text-slate-800">
 Room {item.room.number} • {item.bed.label}
 </div>
 <div className="text-[10px] text-slate-400">{item.building.name}</div>
 </td>
 <td className="px-3.5 py-2.5 font-semibold text-slate-700">
 {item.cycle.formattedEndDate}
 </td>
 <td className="px-3.5 py-2.5">
 {isUrgent3d ? (
 <span className="px-2 py-0.5 rounded-full bg-amber-100 text-rose-700 border border-rose-200 text-[10px] font-black">
 ⚡ ≤ 3 Days Left
 </span>
 ) : isExp ? (
 <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-black">
 🚨 Expired
 </span>
 ) : item.cycle.daysLeft <= 7 ? (
 <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">
 ≤ 7 Days
 </span>
 ) : (
 <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
 On Track
 </span>
 )}
 </td>
 <td className="px-3.5 py-2.5">
 <span
 className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
 isExp
 ? "bg-rose-50 text-rose-700 border-rose-200"
 : isUrgent3d
 ? "bg-amber-50 text-amber-800 border-amber-200"
 : "bg-emerald-50 text-emerald-700 border-emerald-200"
 }`}
 >
 {item.cycle.badgeText}
 </span>
 </td>
 <td className="px-3.5 py-2.5 text-right">
 <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10.5px] font-extrabold">
 Open Bed →
 </span>
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 </>
 )}
 </div>
 );
 })()}

 {/* Edit Mode Banner (when Edit Layout is toggled ON by Owner) */}
 {isOwner && isEditLayout && (
 <div className="border-2 border-dashed border-[#60A5FA] bg-[#EFF6FF]/80 rounded-2xl p-3.5 space-y-2.5">
 <div className="flex items-center justify-between gap-2">
 <div className="text-[13px] font-semibold text-[#1E3A8A]">
 Layout Edit Mode Active — Add or remove blocks, floors, rooms &amp; beds
 </div>
 <button
 type="button"
 onClick={() => setIsEditLayout(false)}
 className="text-xs font-semibold text-[#1D5CE6] hover:underline shrink-0 cursor-pointer"
 >
 Done
 </button>
 </div>
 <div className="flex flex-wrap items-center gap-2">
 {visibleBuildings[0] && visibleBuildings[0].floors.length > 0 && (
 <button
 type="button"
 onClick={() => {
 const b = visibleBuildings[0];
 const fIdx = Math.min(selectedFloorByBuilding[b.id] || 0, Math.max(0, b.floors.length - 1));
 setAddRoomTarget({ building: b, floorIdx: fIdx });
 }}
 className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1D5CE6] hover:bg-[#1749B8] text-white text-xs font-semibold transition cursor-pointer"
 >
 <Plus className="w-3.5 h-3.5" />
 <span>+ Add Room</span>
 </button>
 )}
 {visibleBuildings[0] && (
 <button
 type="button"
 onClick={() => setAddFloorBuilding(visibleBuildings[0])}
 className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#60A5FA] text-[#1D5CE6] hover:bg-[#EEF4FF] text-xs font-semibold transition cursor-pointer"
 >
 <Layers className="w-3.5 h-3.5" />
 <span>Add Floor</span>
 </button>
 )}
 <button
 type="button"
 onClick={() => setIsAutoBuildingOpen(true)}
 className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#60A5FA] text-[#1D5CE6] hover:bg-[#EEF4FF] text-xs font-semibold transition cursor-pointer"
 >
 <Building2 className="w-3.5 h-3.5" />
 <span>Add Block</span>
 </button>
 </div>
 </div>
 )}

 {/* 2. Building Filter Pill Row (All, Block A, Block B...) */}
 <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
 <button
 type="button"
 onClick={() => setSelectedBuildingId("all")}
 className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13.5px] font-semibold shrink-0 transition cursor-pointer ${
 selectedBuildingId === "all"
 ? "bg-[#0F172A] text-white"
 : "bg-white text-[#0F172A] border border-slate-200/90 hover:bg-slate-50"
 }`}
 >
 <Building2 className="w-3.5 h-3.5" />
 <span>All</span>
 </button>

 {initialBuildings.map((b) => {
 const selected = selectedBuildingId === b.id;
 return (
 <button
 key={b.id}
 type="button"
 onClick={() => setSelectedBuildingId(b.id)}
 className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13.5px] font-semibold shrink-0 transition cursor-pointer ${
 selected
 ? "bg-[#0F172A] text-white"
 : "bg-white text-[#0F172A] border border-slate-200/90 hover:bg-slate-50"
 }`}
 >
 <Building2 className="w-3.5 h-3.5" />
 <span>{b.name}</span>
 </button>
 );
 })}
 </div>

 {/* 3. Buildings -> Floors -> Rooms -> Beds (Hidden when viewing dedicated Vacant/Expiry list) */}
 {activeDirectoryFilter === "none" && (
 <div className="space-y-3.5">
 {visibleBuildings.length === 0 ? (
 <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-3">
 <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
 <Layers className="w-6 h-6" />
 </div>
 <div className="space-y-1">
 <h3 className="text-sm font-extrabold text-slate-800">No Buildings Added Yet</h3>
 <p className="text-xs text-slate-500 max-w-sm mx-auto">
 Create your first building block with automated floors, rooms, and beds to start managing your PG.
 </p>
 </div>
 {isOwner && (
 <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
 <button
 onClick={() => setIsCsvImportOpen(true)}
 className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black shadow-md active:scale-95 transition cursor-pointer"
 >
 <FileSpreadsheet className="w-4 h-4" />
 <span>⚡ Bulk Setup (80+ Rooms & Tenants)</span>
 </button>
 <button
 onClick={() => setIsAutoBuildingOpen(true)}
 className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shadow-sm active:scale-95 transition cursor-pointer"
 >
 <Plus className="w-4 h-4" />
 <span>Add Single Block</span>
 </button>
 </div>
 )}
 </div>
 ) : (
 visibleBuildings.map((building) => {
 const floorIdx = Math.min(
 selectedFloorByBuilding[building.id] || 0,
 Math.max(0, building.floors.length - 1)
 );
 const activeFloor = building.floors[floorIdx];

 return (
 <section key={building.id} className="space-y-2.5">
 {/* Sunrise PG Section Header: BLOCK A · FLOOR 1 + Floor Pills + Edit Actions */}
 <div className="flex items-center justify-between gap-2 flex-wrap px-0.5">
 <div className="flex items-center gap-2 min-w-0">
 <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#64748B] truncate">
 {building.name} · {activeFloor ? activeFloor.name : "No Floors"}
 </h2>
 {isOwner && isEditLayout && (
 <button
 type="button"
 disabled={deletingId === building.id}
 onClick={() => handleDeleteBuilding(building.id, building.name)}
 className="p-1 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-[#FEF2F2] transition cursor-pointer"
 title="Delete Building Block"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 )}
 </div>

 {/* Floor Pill Selector */}
 <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
 {building.floors.map((fl, idx) => (
 <button
 key={fl.id}
 type="button"
 onClick={() =>
 setSelectedFloorByBuilding({
 ...selectedFloorByBuilding,
 [building.id]: idx,
 })
 }
 className={`px-2.5 py-1 rounded-full text-[12px] font-semibold shrink-0 transition cursor-pointer ${
 floorIdx === idx
 ? "bg-[#EEF4FF] text-[#1D5CE6]"
 : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
 }`}
 >
 {fl.name} ({fl.rooms.length})
 </button>
 ))}
 {isOwner && isEditLayout && (
 <button
 type="button"
 onClick={() => setAddFloorBuilding(building)}
 className="px-2.5 py-1 rounded-full border border-dashed border-[#60A5FA] text-[#1D5CE6] text-[12px] font-semibold shrink-0 hover:bg-[#EEF4FF] transition cursor-pointer"
 >
 + Floor
 </button>
 )}
 </div>
 </div>

 {/* Active Floor Individual Room Cards (Clearly Differentiated Per Room on Same Floor) */}
 {activeFloor ? (
 <div className="space-y-2.5">
 {isOwner && isEditLayout && (
 <div className="px-4 py-2.5 rounded-[16px] bg-white border border-[rgba(226,232,240,0.75)] flex items-center justify-between gap-2">
 <span className="text-[12px] font-semibold text-slate-600">
 {activeFloor.name} ({activeFloor.rooms.length} Rooms)
 </span>
 <div className="flex items-center gap-2">
 <button
 type="button"
 onClick={() => setAddRoomTarget({ building, floorIdx })}
 className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[12px] bg-[#EEF2FF] text-[#4F46E5] text-xs font-semibold hover:bg-indigo-100 transition cursor-pointer"
 >
 <Plus className="w-3.5 h-3.5" />
 <span>Add Room</span>
 </button>
 <button
 type="button"
 disabled={deletingId === activeFloor.id}
 onClick={() => handleDeleteFloor(activeFloor.id, activeFloor.name)}
 className="p-1.5 rounded-[12px] text-slate-400 hover:text-[#E11D48] hover:bg-rose-50 transition cursor-pointer"
 title="Delete Floor"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>
 )}

 {activeFloor.rooms.length === 0 ? (
 <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] p-6 text-center text-[13px] text-slate-500">
 No rooms on this floor yet.{isOwner ? " Click Edit Layout → Add Room to create rooms." : ""}
 </div>
 ) : (
 <div className="space-y-2.5">
 {activeFloor.rooms.map((room) => {
 const hasOccupiedBed = room.beds.some((b) => b.occupied);
 return (
 <div
 key={room.id}
 className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
 >
 <div className="flex items-center justify-between gap-2">
 <div className="flex items-center gap-2.5 flex-wrap">
 <span className="px-2.5 py-1 rounded-[10px] bg-[#EEF2FF] text-[#4338CA] text-[13px] font-bold">
 Room {room.number}
 </span>
 <span className="text-[13px] font-medium text-[#64748B] tabular-nums">
 {room.beds.length} Sharing · ₹{room.rent.toLocaleString("en-IN")}/bed
 </span>
 </div>

 {isOwner && isEditLayout && (
 <div className="flex items-center gap-1.5 shrink-0">
 <button
 type="button"
 onClick={() =>
 setAddBedTarget({
 building,
 floorIdx,
 roomId: room.id,
 })
 }
 className="px-2.5 py-1 rounded-full border border-dashed border-[#60A5FA] text-[#1D5CE6] text-xs font-semibold hover:bg-[#EEF4FF] transition cursor-pointer"
 >
 + Add Bed
 </button>
 {!hasOccupiedBed && (
 <button
 type="button"
 disabled={deletingId === room.id}
 onClick={() => handleDeleteRoom(room.id, room.number)}
 className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-[#FEF2F2] transition cursor-pointer"
 title="Delete Empty Room"
 >
 <Trash2 className="w-4 h-4" />
 </button>
 )}
 </div>
 )}
 </div>

 {/* Sunrise PG Bed Pills */}
 <div className="flex flex-wrap gap-2 mt-3">
 {room.beds.map((bed, bIdx) => {
 if (bed.occupied && bed.tenant) {
 const activePass = getActivePassForTenant(bed.tenant.id);
 const cycle = computeTenantCycleStatus({
 checkInDate: bed.tenant.joinDate,
 rentPaid: bed.tenant.rentPaid,
 lastPaidAt: bed.tenant.lastRentPaidAt,
 });
 const dotColor = !bed.tenant.rentPaid || cycle.daysLeft < 0
 ? "bg-[#DC2626]"
 : cycle.daysLeft <= 7
 ? "bg-[#D97706]"
 : "bg-[#0D9F61]";

 return (
 <button
 key={bed.id}
 type="button"
 onClick={() =>
 setActiveProfileBed({
 building,
 floor: activeFloor,
 floorIdx,
 room,
 bed,
 bedIdx: bIdx,
 })
 }
 className="inline-flex items-center gap-2 bg-[#F1F5F9] hover:bg-slate-200/80 text-[#0F172A] rounded-full px-3.5 py-2 text-[13.5px] font-semibold transition active:scale-[0.98] cursor-pointer"
 >
 <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
 <span>{bed.label} • {bed.tenant.name}</span>
 {activePass && (
 <span
 className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
 activePass.status === "approved"
 ? "bg-[#ECFDF5] text-[#0D9F61]"
 : "bg-amber-50 text-[#B45309]"
 }`}
 >
 {activePass.passType === "day_pass" ? "DAY" : "NIGHT"}
 </span>
 )}
 </button>
 );
 }

 return (
 <div key={bed.id} className="inline-flex items-center gap-1">
 <button
 type="button"
 onClick={() => {
 if (isOwner) {
 setActiveWalkInBed({
 building,
 floor: activeFloor,
 floorIdx,
 room,
 bedIdx: bIdx,
 });
 }
 }}
 className="inline-flex items-center gap-2 bg-[#ECFDF5] hover:bg-emerald-100/80 text-[#0D9F61] rounded-full px-3.5 py-2 text-[13.5px] font-semibold transition active:scale-[0.98] cursor-pointer"
 >
 <span className="w-2 h-2 rounded-full bg-[#0D9F61] shrink-0" />
 <span>{bed.label} • {isOwner ? "+ Walk-In" : "Vacant"}</span>
 </button>
 {isOwner && isEditLayout && (
 <button
 type="button"
 disabled={deletingId === bed.id}
 onClick={() => handleDeleteBed(bed.id, bed.label)}
 className="p-1.5 rounded-full text-slate-400 hover:text-[#DC2626] hover:bg-[#FEF2F2] transition cursor-pointer"
 title="Delete Bed"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 )}
 </div>
 );
 })}
 </div>
 </div>
 );
 })}
 </div>
 )}
 </div>
 ) : null}
 </section>
 );
 })
 )}
 </div>
 )}
 </div>

 {/* Right: Sticky Docked Bed Profile Side Inspector (Desktop >= 1024px) */}
 {resolvedProfileBed && (
 <div className="hidden lg:block lg:col-span-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto phone-scroll">
 <BedProfileSheet
 key={`${resolvedProfileBed.bed.id}-${resolvedProfileBed.bed.tenant?.id || ""}`}
 isOpen={true}
 onClose={() => setActiveProfileBed(null)}
 building={resolvedProfileBed.building}
 floor={resolvedProfileBed.floor}
 floorIdx={resolvedProfileBed.floorIdx}
 room={resolvedProfileBed.room}
 bed={resolvedProfileBed.bed}
 bedIdx={resolvedProfileBed.bedIdx}
 userRole={userRole}
 allBuildings={initialBuildings}
 pgName={pgName}
 pgUpiId={pgUpiId}
 welcomeTemplate={welcomeTemplate}
 customTemplate={customTemplate}
 isDocked={true}
 />
 </div>
 )}
 </div>

 {/* 360 Occupied Bed Profile Bottom Sheet (< 1024px) */}
 {resolvedProfileBed && (
 <BedProfileSheet
 key={`sheet-${resolvedProfileBed.bed.id}-${resolvedProfileBed.bed.tenant?.id || ""}`}
 isOpen={true}
 onClose={() => setActiveProfileBed(null)}
 building={resolvedProfileBed.building}
 floor={resolvedProfileBed.floor}
 floorIdx={resolvedProfileBed.floorIdx}
 room={resolvedProfileBed.room}
 bed={resolvedProfileBed.bed}
 bedIdx={resolvedProfileBed.bedIdx}
 userRole={userRole}
 allBuildings={initialBuildings}
 pgName={pgName}
 pgUpiId={pgUpiId}
 welcomeTemplate={welcomeTemplate}
 customTemplate={customTemplate}
 isDocked={false}
 />
 )}

 {/* Walk-In Sheet */}
 {activeWalkInBed && (
 <WalkInSheet
 isOpen={true}
 onClose={() => setActiveWalkInBed(null)}
 building={activeWalkInBed.building}
 floor={activeWalkInBed.floor}
 floorIdx={activeWalkInBed.floorIdx}
 room={activeWalkInBed.room}
 bedIdx={activeWalkInBed.bedIdx}
 />
 )}

 {/* Auto-Building Sheet */}
 <AutoBuildingSheet
 isOpen={isAutoBuildingOpen}
 onClose={() => setIsAutoBuildingOpen(false)}
 existingBuildings={initialBuildings}
 />

 {/* Add Floor Sheet */}
 {addFloorBuilding && (
 <AddFloorSheet
 isOpen={true}
 onClose={() => setAddFloorBuilding(null)}
 building={addFloorBuilding}
 />
 )}

 {/* Add Room Sheet */}
 {addRoomTarget && (
 <AddRoomSheet
 isOpen={true}
 onClose={() => setAddRoomTarget(null)}
 building={addRoomTarget.building}
 floorIdx={addRoomTarget.floorIdx}
 />
 )}

 {/* Add Bed Sheet */}
 {addBedTarget && (
 <AddBedSheet
 isOpen={true}
 onClose={() => setAddBedTarget(null)}
 building={addBedTarget.building}
 floorIdx={addBedTarget.floorIdx}
 roomId={addBedTarget.roomId}
 />
 )}

 {/* CSV Import Modal */}
 <BulkSetupModal
 isOpen={isCsvImportOpen}
 onClose={() => setIsCsvImportOpen(false)}
 buildings={initialBuildings}
 />
 </div>
 );
}
