"use client";

import { useState } from "react";
import { Building2, KeyRound, LogOut, Wifi } from "lucide-react";
import { BuildingItem } from "@/lib/data/rooms";
import { UserRole } from "@/types/schema.types";
import { BulkSetupSettingsCard } from "@/components/settings/BulkSetupSettingsCard";
import { PgWifiAndTemplatesCard } from "@/components/settings/PgWifiAndTemplatesCard";
import { AccountSecurityCard } from "@/components/settings/AccountSecurityCard";
import { signOutAction } from "@/app/actions/auth";

interface OwnerSettingsShellProps {
  role: UserRole;
  fullName: string;
  pgId: string;
  pgName: string;
  email?: string | null;
  phone?: string | null;
  buildings: BuildingItem[];
  initialWelcomeTemplate?: string | null;
  initialCustomTemplate?: string | null;
  canEditTemplates: boolean;
}

export function OwnerSettingsShell({
  role,
  fullName,
  pgId,
  pgName,
  email,
  phone,
  buildings,
  initialWelcomeTemplate,
  initialCustomTemplate,
  canEditTemplates,
}: OwnerSettingsShellProps) {
  const [activeTab, setActiveTab] = useState<"property" | "wifi" | "security">("property");

  return (
    <div className="space-y-4">
      {/* Compact Profile Strip */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#1D5CE6] text-white flex items-center justify-center font-bold text-base shrink-0">
            {pgName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-[#0F172A] truncate">{pgName}</div>
            <div className="text-[12px] text-[#64748B] truncate tabular-nums">
              {fullName} · {phone || email || "Account Active"}
            </div>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#EEF4FF] text-[#1D5CE6] text-[11.5px] font-semibold shrink-0">
          {role === "admin" ? "Warden" : "PG Owner"}
        </span>
      </div>

      {/* Clean 3-Tab Segmented Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab("property")}
          className={`py-2 px-2 rounded-xl text-[12.5px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === "property"
              ? "bg-white text-[#0F172A] shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Property</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("wifi")}
          className={`py-2 px-2 rounded-xl text-[12.5px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === "wifi"
              ? "bg-white text-[#0F172A] shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <Wifi className="w-3.5 h-3.5" />
          <span>Wi-Fi &amp; Msg</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`py-2 px-2 rounded-xl text-[12.5px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === "security"
              ? "bg-white text-[#0F172A] shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Security</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "property" && (
        <div className="space-y-4">
          <BulkSetupSettingsCard buildings={buildings} isOwner={canEditTemplates} />

          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2.5">
            <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#64748B]">
              Property Summary
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70">
                <div className="text-[11px] text-[#64748B] font-medium">Blocks</div>
                <div className="text-[15px] font-bold text-[#0F172A] tabular-nums mt-0.5">
                  {buildings.length} Active
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70">
                <div className="text-[11px] text-[#64748B] font-medium">Role Access</div>
                <div className="text-[15px] font-bold text-[#1D5CE6] mt-0.5 capitalize">
                  {role === "admin" ? "Warden" : role}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "wifi" && (
        <PgWifiAndTemplatesCard
          pgId={pgId}
          pgName={pgName}
          buildings={buildings}
          initialWelcomeTemplate={initialWelcomeTemplate}
          initialCustomTemplate={initialCustomTemplate}
          canEdit={canEditTemplates}
        />
      )}

      {activeTab === "security" && (
        <AccountSecurityCard
          role={role}
          currentEmail={email || undefined}
          currentPhone={phone || undefined}
        />
      )}

      {/* Clean Sign Out Action */}
      <form action={signOutAction} className="pt-1">
        <button
          type="submit"
          className="w-full py-3 rounded-2xl bg-[#FEF2F2] hover:bg-red-100 border border-red-200/70 text-[#DC2626] text-[13.5px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </form>
    </div>
  );
}
