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
} from "lucide-react";
import { BuildingItem, FloorItem, RoomItem, BedItem } from "@/lib/data/rooms";
import { BedProfileSheet } from "./BedProfileSheet";
import { useUiTheme } from "@/components/theme/UiThemeProvider";
import { AeroKpi } from "@/components/ui/aeroglass";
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
 const { uiTheme } = useUiTheme();
 const isAeroGlass = uiTheme === "aeroglass";
 useRealtimeSync(["buildings", "floors", "rooms", "beds", "tenants", "rent_payments", "security_deposits", "gate_passes", "complaints", "pgs"]);

 const isOwner = userRole === "owner" || userRole === "super_admin";
 const [selectedBuildingId, setSelectedBuildingId] = useState<string>("all");
 const [selectedFloorByBuilding, setSelectedFloorByBuilding] = useState<Record<string, number>>({});
 const [deletingId, setDeletingId] = useState<string | null>(null);
 const [isEditLayout, setIsEditLayout] = useState(false);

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
 <div className={activeProfileBed ? "space-y-3.5 lg:col-span-8" : "space-y-3.5 lg:col-span-12"}>
 {/* 1. Multi-Column Responsive KPI Strip (2 cols mobile, 4 cols desktop) */}
 {isAeroGlass ? (
 <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
 <AeroKpi
 label="Live Occupancy"
 value={`${occupiedBeds}/${totalBeds}`}
 hint={`${totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0}% occupied`}
 icon={Layers}
 tone="default"
 active={activeDirectoryFilter === "none"}
 onClick={() => setActiveDirectoryFilter("none")}
 />
 <AeroKpi
 label="Vacant Beds"
 value={vacantBeds}
 hint={activeDirectoryFilter === "vacant" ? "Showing vacant list" : "View vacant →"}
 icon={BedDouble}
 tone="success"
 active={activeDirectoryFilter === "vacant"}
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "vacant" ? "none" : "vacant"))
 }
 />
 <AeroKpi
 label="Rent Collected"
 value={`₹${collectedRent.toLocaleString("en-IN")}`}
 hint="This month live"
 tone="primary"
 />
 <AeroKpi
 label="Expected Pipeline"
 value={`₹${expectedRent.toLocaleString("en-IN")}`}
 hint={`Pending ₹${(expectedRent - collectedRent).toLocaleString("en-IN")}`}
 tone="default"
 />
 </div>
 ) : (
 <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
 <button
 type="button"
 onClick={() => setActiveDirectoryFilter("none")}
 className={`text-left bg-white border rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition cursor-pointer ${
 activeDirectoryFilter === "none"
 ? "border-slate-300/80"
 : "border-slate-200/60 hover:border-slate-300/80"
 }`}
 >
 <div className="text-xs font-medium text-slate-500">
 Live Occupancy
 </div>
 <div className="text-xl font-semibold text-slate-800 tabular-nums mt-1.5">
 {occupiedBeds}/{totalBeds} <span className="text-xs font-normal text-slate-400">beds</span>
 </div>
 <div className="text-xs text-slate-400 mt-1">
 {totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0}% occupied
 </div>
 </button>

 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "vacant" ? "none" : "vacant"))
 }
 className={`text-left bg-white border rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition cursor-pointer ${
 activeDirectoryFilter === "vacant"
 ? "border-emerald-400 ring-2 ring-emerald-500/15 bg-emerald-50/30"
 : "border-slate-200/60 hover:border-emerald-300/80"
 }`}
 >
 <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
 <span>Vacant Beds</span>
 <BedDouble className="w-4 h-4 text-emerald-600/80" />
 </div>
 <div className="text-xl font-semibold text-emerald-700 tabular-nums mt-1.5">
 {vacantBeds} <span className="text-xs font-normal text-emerald-600/80">available</span>
 </div>
 <div className="text-xs font-medium text-emerald-600/90 mt-1">
 {activeDirectoryFilter === "vacant" ? "Showing vacant list" : "View vacant →"}
 </div>
 </button>

 <div className="bg-white border border-slate-200/60 rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
 <div className="text-xs font-medium text-slate-500">
 Rent Collected
 </div>
 <div className="text-xl font-semibold text-indigo-600 tabular-nums mt-1.5">
 ₹{collectedRent.toLocaleString("en-IN")}
 </div>
 <div className="text-xs text-slate-400 mt-1">
 This month live
 </div>
 </div>

 <div className="bg-white border border-slate-200/60 rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
 <div className="text-xs font-medium text-slate-500">
 Expected Pipeline
 </div>
 <div className="text-xl font-semibold text-slate-800 tabular-nums mt-1.5">
 ₹{expectedRent.toLocaleString("en-IN")}
 </div>
 <div className="text-xs text-slate-400 mt-1 tabular-nums">
 Pending ₹{(expectedRent - collectedRent).toLocaleString("en-IN")}
 </div>
 </div>
 </div>
 )}

 {/* Monthly Cycle Expiry Watch Bar (<= 3 Days, <= 7 Days, Expired, All) */}
 {tenantCycleList.length > 0 && (
 <div className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-sm space-y-2.5">
 <div className="flex items-center justify-between gap-2 flex-wrap">
 <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-900">
 <Clock className="w-3.5 h-3.5 text-indigo-600" />
 <span>Tenant Month-End &amp; Cycle Expiry Alerts</span>
 </div>
 {activeDirectoryFilter !== "none" && (
 <button
 type="button"
 onClick={() => setActiveDirectoryFilter("none")}
 className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-extrabold flex items-center gap-1 transition cursor-pointer"
 >
 <X className="w-3 h-3" />
 <span>Show All Rooms</span>
 </button>
 )}
 </div>

 <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "3days" ? "none" : "3days"))
 }
 className={`p-2 rounded-xl border text-left transition cursor-pointer ${
 activeDirectoryFilter === "3days"
 ? "bg-amber-50 border-amber-500 ring-2 ring-amber-400/25"
 : "bg-amber-50/50 border-amber-200 hover:bg-amber-50"
 }`}
 >
 <div className="text-[9.5px] font-extrabold text-amber-800 uppercase">
 ⚡ ≤ 3 Days Left
 </div>
 <div className="text-sm font-black text-amber-900 tabular-nums mt-0.5">
 {threeDayCycles.length} Tenants
 </div>
 </button>

 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "7days" ? "none" : "7days"))
 }
 className={`p-2 rounded-xl border text-left transition cursor-pointer ${
 activeDirectoryFilter === "7days"
 ? "bg-sky-50 border-sky-500 ring-2 ring-sky-400/25"
 : "bg-sky-50/50 border-sky-200 hover:bg-sky-50"
 }`}
 >
 <div className="text-[9.5px] font-extrabold text-sky-800 uppercase">
 📅 4–7 Days Left
 </div>
 <div className="text-sm font-black text-sky-900 tabular-nums mt-0.5">
 {sevenDayCycles.length} Tenants
 </div>
 </button>

 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) => (prev === "expired" ? "none" : "expired"))
 }
 className={`p-2 rounded-xl border text-left transition cursor-pointer ${
 activeDirectoryFilter === "expired"
 ? "bg-rose-50 border-rose-500 ring-2 ring-rose-400/25"
 : "bg-rose-50/50 border-rose-200 hover:bg-rose-50"
 }`}
 >
 <div className="text-[9.5px] font-extrabold text-rose-700 uppercase">
 🚨 Expired / Overdue
 </div>
 <div className="text-sm font-black text-rose-900 tabular-nums mt-0.5">
 {expiredCycles.length} Tenants
 </div>
 </button>

 <button
 type="button"
 onClick={() =>
 setActiveDirectoryFilter((prev) =>
 prev === "all_cycles" ? "none" : "all_cycles"
 )
 }
 className={`p-2 rounded-xl border text-left transition cursor-pointer ${
 activeDirectoryFilter === "all_cycles"
 ? "bg-indigo-50 border-indigo-500 ring-2 ring-indigo-400/25"
 : "bg-slate-50 border-slate-200 hover:bg-slate-100"
 }`}
 >
 <div className="text-[9.5px] font-extrabold text-slate-600 uppercase">
 📋 Active (&gt;7 Days)
 </div>
 <div className="text-sm font-black text-slate-900 tabular-nums mt-0.5">
 {activeSafeCycles.length} Tenants
 </div>
 </button>
 </div>
 </div>
 )}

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

 {/* Unified Property Block Bar (Filter Pills + Owner Actions) */}
 <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
 <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
 <button
 onClick={() => setSelectedBuildingId("all")}
 className={`px-3.5 py-2 rounded-xl text-xs font-medium shrink-0 border transition cursor-pointer ${
 selectedBuildingId === "all"
 ? "bg-indigo-600 text-white border-transparent shadow-2xs"
 : "bg-white text-slate-600 border-slate-200/70 hover:border-slate-300"
 }`}
 >
 All Blocks ({initialBuildings.length})
 </button>

 {initialBuildings.map((b) => {
 const selected = selectedBuildingId === b.id;
 return (
 <button
 key={b.id}
 onClick={() => setSelectedBuildingId(b.id)}
 className={`px-3.5 py-2 rounded-xl text-xs font-medium shrink-0 flex items-center gap-1.5 border transition cursor-pointer ${
 selected
 ? "bg-indigo-600 text-white border-transparent shadow-2xs"
 : "bg-white text-slate-600 border-slate-200/70 hover:border-slate-300"
 }`}
 >
 <span>{b.name}</span>
 </button>
 );
 })}
 </div>

 {isOwner && (
 <div className="flex flex-wrap items-center gap-2 shrink-0">
 <button
 type="button"
 onClick={() => setIsEditLayout((prev) => !prev)}
 className={`px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
 isEditLayout
 ? "bg-indigo-50 text-indigo-700 border-indigo-200"
 : "bg-white text-slate-600 border-slate-200/70 hover:bg-slate-50"
 }`}
 >
 {isEditLayout ? "Done Editing" : "Edit Layout"}
 </button>
 <button
 onClick={() => setIsAutoBuildingOpen(true)}
 className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 shadow-2xs active:scale-95 transition cursor-pointer"
 >
 <Plus className="w-3.5 h-3.5" />
 <span>Add Block</span>
 </button>
 <button
 onClick={() => setIsCsvImportOpen(true)}
 className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-600 border border-slate-200/70 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
 >
 <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
 <span>Bulk Setup</span>
 </button>
 </div>
 )}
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
 <section
 key={building.id}
 className="bg-white border border-slate-200/60 rounded-2xl shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden"
 >
 {/* Clean Light Building Header */}
 <div className="px-5 py-3.5 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between gap-3">
 <div className="flex items-center gap-2.5 min-w-0">
 <h3 className="text-sm font-semibold text-slate-800 truncate">{building.name}</h3>
 <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200/70 text-[11px] font-medium text-slate-500 capitalize shrink-0">
 {building.type}
 </span>
 <span className="text-xs text-slate-400 hidden sm:inline">
 · {building.floors.length} floors
 </span>
 </div>

 {isOwner && isEditLayout && (
 <div className="flex items-center gap-1.5 shrink-0">
 <button
 onClick={() => setAddFloorBuilding(building)}
 className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/80 text-xs font-medium flex items-center gap-1.5 active:scale-95 transition cursor-pointer"
 >
 <Layers className="w-3.5 h-3.5 text-indigo-600" />
 <span>Add Floor</span>
 </button>
 <button
 type="button"
 disabled={deletingId === building.id}
 onClick={() => handleDeleteBuilding(building.id, building.name)}
 className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
 title="Delete Building Block"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </div>
 )}
 </div>

 {/* Unified Floor Tabs + Active Floor Actions */}
 <div className="px-5 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2">
 <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
 {building.floors.map((fl, idx) => (
 <button
 key={fl.id}
 onClick={() =>
 setSelectedFloorByBuilding({
 ...selectedFloorByBuilding,
 [building.id]: idx,
 })
 }
 className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition cursor-pointer ${
 floorIdx === idx
 ? "bg-indigo-50 text-indigo-700"
 : "bg-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
 }`}
 >
 {fl.name} <span className="text-slate-400 ml-0.5">({fl.rooms.length})</span>
 </button>
 ))}
 </div>

 {activeFloor && isOwner && isEditLayout && (
 <div className="flex items-center gap-1.5 shrink-0">
 <button
 onClick={() =>
 setAddRoomTarget({
 building,
 floorIdx,
 })
 }
 className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-medium flex items-center gap-1 transition active:scale-95 cursor-pointer"
 >
 <Plus className="w-3.5 h-3.5" />
 <span>Add Room</span>
 </button>
 <button
 type="button"
 disabled={deletingId === activeFloor.id}
 onClick={() => handleDeleteFloor(activeFloor.id, activeFloor.name)}
 className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
 title="Delete Floor"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </div>
 )}
 </div>

 {/* Active Floor Rooms & Beds */}
 {activeFloor ? (
 <div className="p-4 sm:p-5">
 {/* Spacious Multi-Column Grid (1 col mobile, 2 col md, 3 col xl) */}
 <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
 {activeFloor.rooms.map((room) => (
 <div
 key={room.id}
 className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/60 space-y-3.5 flex flex-col justify-between hover:border-slate-300/80 transition"
 >
 <div className="flex items-start justify-between gap-2">
 <div>
 <div className="flex items-center gap-2">
 <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">
 Room {room.number}
 </span>
 <span className="text-xs text-slate-400 whitespace-nowrap">
 · {room.beds.length}-Seater
 </span>
 </div>
 <div className="text-xs font-medium text-indigo-600/90 tabular-nums mt-0.5">
 ₹{room.rent.toLocaleString("en-IN")}/mo
 </div>
 </div>
 {isOwner && isEditLayout && (
 <div className="flex items-center gap-1 shrink-0">
 <button
 onClick={() =>
 setAddBedTarget({
 building,
 floorIdx,
 roomId: room.id,
 })
 }
 className="px-2 py-1 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 text-[11px] font-medium border border-slate-200/80 transition active:scale-95 whitespace-nowrap cursor-pointer"
 >
 + Bed
 </button>
 <button
 type="button"
 disabled={deletingId === room.id}
 onClick={() => handleDeleteRoom(room.id, room.number)}
 className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
 title="Delete Room"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </div>
 )}
 </div>

 {/* Soft Color-Coded Bed Grid */}
 <div className="grid grid-cols-2 gap-2.5">
 {room.beds.map((bed, bIdx) => {
 if (bed.occupied && bed.tenant) {
 const activePass = getActivePassForTenant(bed.tenant.id);
 return (
 <button
 key={bed.id}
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
 className="p-3 rounded-xl bg-white hover:bg-rose-50/40 border border-rose-200/70 text-left transition flex items-center justify-between gap-1.5 active:scale-[0.98] cursor-pointer shadow-2xs"
 >
 <div className="min-w-0">
 <div className="flex items-center gap-1.5">
 <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />
 <span className="text-xs font-medium text-slate-500">
 {bed.label}
 </span>
 {activePass && (
 <span
 className={`px-1.5 py-0.5 rounded text-[9px] font-medium ${
 activePass.status === "approved"
 ? "bg-emerald-50 text-emerald-700"
 : "bg-amber-50 text-amber-700"
 }`}
 >
 {activePass.passType === "day_pass" ? "DAY" : "NIGHT"}
 </span>
 )}
 </div>
 <div className="flex items-center gap-1.5 mt-1">
 {bed.tenant.profilePhotoUrl && (
 <img
 src={bed.tenant.profilePhotoUrl}
 alt={bed.tenant.name}
 className="w-4 h-4 rounded-full object-cover border border-rose-200 shrink-0"
 />
 )}
 <div className="text-[13px] font-semibold text-slate-800 truncate">
 {bed.tenant.name}
 </div>
 </div>
 <div className="flex flex-wrap gap-1 mt-1">
 {!bed.tenant.rentPaid && (
 <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-medium">
 Rent Due
 </span>
 )}
 {bed.tenant.depositStatus === "pending" && (
 <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-medium">
 Dep Due
 </span>
 )}
 {bed.tenant.kycStatus === "Under Review" && (
 <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 text-[10px] font-medium">
 KYC Review
 </span>
 )}
 </div>
 </div>
 <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
 </button>
 );
 } else {
 return (
 <div
 key={bed.id}
 className="group/bed relative p-3 rounded-xl bg-white hover:bg-emerald-50/40 border border-emerald-200/70 text-left transition flex items-center justify-between gap-1 shadow-2xs"
 >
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
 className="min-w-0 flex-1 text-left cursor-pointer"
 >
 <div className="flex items-center gap-1.5">
 <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
 <span className="text-xs font-medium text-slate-500">
 {bed.label}
 </span>
 </div>
 <div className="text-[13px] font-medium text-emerald-700 mt-1 truncate">
 {isOwner ? "+ Assign" : "Vacant"}
 </div>
 </button>

 {isOwner && isEditLayout && (
 <button
 type="button"
 disabled={deletingId === bed.id}
 onClick={() => handleDeleteBed(bed.id, bed.label)}
 className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
 title="Delete Bed"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 )}
 </div>
 );
 }
 })}
 </div>
 </div>
 ))}
 </div>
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
