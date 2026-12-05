"use client";

import Link from "next/link";
import { LogOut, PhoneCall, KeyRound } from "lucide-react";
import { ShunyStaysEmblem } from "@/components/common/ShunyStaysLogo";
import { UserRole, Building, PlatformBroadcast } from "@/types/schema.types";
import { BuildingSwitcher } from "./BuildingSwitcher";
import { NotificationCenter } from "./NotificationCenter";
import { signOutAction } from "@/app/actions/auth";

interface MobileTopHeaderProps {
 fullName: string;
 role: UserRole;
 pgName?: string | null;
 primaryColor?: string | null;
 buildings?: Building[];
 activeBuildingId?: string | null;
 broadcasts?: PlatformBroadcast[];
}

export function MobileTopHeader({
 fullName,
 role,
 pgName,
 primaryColor,
 buildings = [],
 activeBuildingId,
 broadcasts = [],
}: MobileTopHeaderProps) {
 const brandHex = primaryColor || "#1D5CE6";

 const roleBadgeConfig = {
 super_admin: {
 label: "Super Admin",
 className: "bg-[#EEF4FF] text-[#1D5CE6]",
 },
 owner: {
 label: "PG Owner",
 className: "bg-[#EEF4FF] text-[#1D5CE6]",
 },
 admin: {
 label: "Warden",
 className: "bg-amber-50 text-[#B45309]",
 },
 tenant: {
 label: "Resident",
 className: "bg-[#EEF4FF] text-[#1D5CE6]",
 },
 };

 const badge = roleBadgeConfig[role] || roleBadgeConfig.tenant;

 // Initials for avatar
 const initials = fullName
 ? fullName
 .split(" ")
 .map((n) => n[0])
 .join("")
 .slice(0, 2)
 .toUpperCase()
 : "U";

 const settingsHref =
 role === "super_admin"
 ? "/super-admin?tab=settings"
 : role === "tenant"
 ? "/tenant/settings"
 : "/dashboard/settings";

 return (
 <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 px-3 sm:px-4 py-2.5 transition-colors lg:hidden select-none w-full">
 <div className="flex items-center justify-between gap-2 min-w-0">
 {/* Left: 40x40px rounded-xl brand monogram + PG Name & Building Switcher */}
 <div className="flex items-center gap-2 min-w-0 flex-1">
 {role === "super_admin" ? (
 <ShunyStaysEmblem className="w-9 h-9 shrink-0" />
 ) : (
 <div
 style={{ backgroundColor: brandHex }}
 className="w-9 h-9 rounded-xl text-white flex items-center justify-center font-bold text-sm shrink-0"
 >
 {role === "admin"
 ? initials.slice(0, 1)
 : pgName
 ? pgName.slice(0, 1).toUpperCase()
 : "S"}
 </div>
 )}

 <div className="min-w-0 flex-1">
 <div className="text-[15px] font-bold text-[#0F172A] leading-tight truncate">
 {role === "super_admin" ? (
 <span>
 Shuny<span style={{ color: brandHex }}>Stays</span> Admin
 </span>
 ) : role === "tenant" ? (
 pgName || "Sunrise PG"
 ) : role === "admin" ? (
 pgName || `Warden ${fullName}`
 ) : (
 pgName || "Sunrise PG"
 )}
 </div>
 {(role === "owner" || role === "admin") && buildings.length > 0 ? (
 <div className="mt-0.5 max-w-full">
 <BuildingSwitcher buildings={buildings} activeBuildingId={activeBuildingId} />
 </div>
 ) : (
 <div className="text-[11.5px] font-medium text-slate-500 truncate">
 {role === "super_admin"
 ? "SaaS Platform Control"
 : `${fullName} • Resident`}
 </div>
 )}
 </div>
 </div>

 {/* Right: Notification Bell / Key Access / Role Pill (Opens Settings) / Sign Out */}
 <div className="flex items-center gap-1 shrink-0">
 <NotificationCenter broadcasts={broadcasts} userRole={role} />

 <Link
 href={settingsHref}
 title="Account & Property Settings"
 className="p-1.5 text-slate-500 hover:text-[#1D5CE6] hover:bg-[#F1F5F9] rounded-xl transition-colors cursor-pointer flex items-center justify-center"
 >
 <KeyRound className="w-4 h-4" />
 </Link>

 <Link
 href={settingsHref}
 title={`Open ${badge.label} Settings`}
 className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11.5px] font-semibold whitespace-nowrap hover:opacity-90 transition cursor-pointer ${badge.className}`}
 >
 {badge.label}
 </Link>

 {role === "tenant" && (
 <a
 href="tel:+919876543210"
 title="Emergency Helpdesk"
 className="p-1.5 rounded-xl bg-[#FEF2F2] text-[#DC2626] hover:bg-red-100 transition-colors"
 >
 <PhoneCall className="w-4 h-4" />
 </a>
 )}

 <button
 type="button"
 onClick={() => signOutAction()}
 title="Sign Out"
 className="p-1.5 text-slate-400 hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-xl transition-colors cursor-pointer"
 >
 <LogOut className="w-4 h-4" />
 </button>
 </div>
 </div>
 </header>
 );
}
