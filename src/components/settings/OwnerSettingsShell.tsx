"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Headphones,
  KeyRound,
  LayoutGrid,
  LogOut,
  Megaphone,
  MessageSquare,
  Palette,
  QrCode,
  ShieldCheck,
  Ticket,
  Users,
  Wifi,
  X,
} from "lucide-react";
import { BuildingItem } from "@/lib/data/rooms";
import { PlatformBroadcast, UserRole } from "@/types/schema.types";
import { BulkSetupModal } from "@/components/pg/BulkSetupModal";
import { PgWifiAndTemplatesCard } from "@/components/settings/PgWifiAndTemplatesCard";
import { AccountSecurityCard } from "@/components/settings/AccountSecurityCard";
import { ContactSupportFooter } from "@/components/settings/ContactSupportFooter";
import { BroadcastCreatorModal } from "@/components/broadcasts/BroadcastCreatorModal";
import { PassTemplateModal } from "@/components/passes/PassTemplateModal";
import { updateOwnerBrandColorAction } from "@/app/actions/branding";
import { signOutAction } from "@/app/actions/auth";

const BRAND_PRESETS = [
  { name: "Indigo", hex: "#4F46E5" },
  { name: "Emerald", hex: "#059669" },
  { name: "Sky Blue", hex: "#0284C7" },
  { name: "Violet", hex: "#7C3AED" },
  { name: "Rose", hex: "#E11D48" },
  { name: "Amber", hex: "#D97706" },
  { name: "Dark Slate", hex: "#1E293B" },
];

interface OwnerSettingsShellProps {
  role: UserRole;
  fullName: string;
  pgId: string;
  pgName: string;
  primaryColor?: string | null;
  email?: string | null;
  phone?: string | null;
  buildings: BuildingItem[];
  broadcasts?: PlatformBroadcast[];
  initialWelcomeTemplate?: string | null;
  initialCustomTemplate?: string | null;
  canEditTemplates: boolean;
}

type ActiveSheet =
  | null
  | "wifi"
  | "security"
  | "broadcasts"
  | "templates"
  | "branding"
  | "support";

export function OwnerSettingsShell({
  role,
  fullName,
  pgId,
  pgName,
  primaryColor,
  email,
  phone,
  buildings,
  broadcasts = [],
  initialWelcomeTemplate,
  initialCustomTemplate,
  canEditTemplates,
}: OwnerSettingsShellProps) {
  const router = useRouter();
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [selectedColor, setSelectedColor] = useState(primaryColor || "#4F46E5");
  const [savingColor, setSavingColor] = useState(false);

  const initials = (fullName || pgName || "PG")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleSaveBrandColor = async (hex: string) => {
    setSelectedColor(hex);
    setSavingColor(true);
    try {
      await updateOwnerBrandColorAction(pgId, hex);
      router.refresh();
    } finally {
      setSavingColor(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Brand Profile Banner Card (Matching Screenshot) */}
      <div
        style={{ backgroundColor: selectedColor }}
        className="rounded-[20px] p-4 sm:p-5 text-white shadow-[0_2px_10px_rgba(15,23,42,0.06)] flex items-center gap-3.5"
      >
        <div className="w-12 h-12 rounded-full bg-[#131A2B] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
          {initials}
        </div>
        <div className="min-w-0">
          <div className="text-[16px] font-extrabold leading-tight truncate">
            {fullName}
          </div>
          <div className="text-[12.5px] text-white/90 font-medium truncate mt-0.5">
            {role === "admin" ? "Warden" : "Owner"} • {pgName}
          </div>
          <div className="text-[12px] text-white/80 font-mono tabular-nums truncate mt-0.5">
            {phone ? `+91 ${phone}` : email || "Account Active"}
          </div>
        </div>
      </div>

      {/* 2. Money */}
      <div className="space-y-2">
        <h2 className="text-[12.5px] font-semibold text-[#64748B] px-1">Money</h2>
        <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] divide-y divide-slate-100 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
          <Link
            href="/dashboard/ledger"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-emerald-500/15 text-[#059669] flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">
                  Payments &amp; Dues
                </div>
                <div className="text-[12px] text-[#64748B] truncate">
                  All collections, cash handovers &amp; receipts
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </Link>
        </div>
      </div>

      {/* 3. Operations */}
      <div className="space-y-2">
        <h2 className="text-[12.5px] font-semibold text-[#64748B] px-1">Operations</h2>
        <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] divide-y divide-slate-100 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
          <Link
            href="/dashboard/attendance"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">
                  Attendance Log
                </div>
                <div className="text-[12px] text-[#64748B] truncate">
                  Daily bed roll call &amp; past check-in history
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </Link>

          <Link
            href="/dashboard/passes"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-purple-500/15 text-purple-600 flex items-center justify-center shrink-0">
                <QrCode className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">
                  Entrance QR &amp; Quick Gate
                </div>
                <div className="text-[12px] text-[#64748B] truncate">
                  Live kiosk, A4 gate poster &amp; curfew register
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </Link>

          <Link
            href="/dashboard/ops"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-emerald-500/15 text-[#059669] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">
                  Staff &amp; Wardens
                </div>
                <div className="text-[12px] text-[#64748B] truncate">
                  Permissions, warden logins &amp; gate approvals
                </div>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-[#059669] text-[11px] font-bold shrink-0">
              Active
            </span>
          </Link>
        </div>
      </div>

      {/* 4. Setup & Communications */}
      <div className="space-y-2">
        <h2 className="text-[12.5px] font-semibold text-[#64748B] px-1">
          Setup &amp; Communications
        </h2>
        <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] divide-y divide-slate-100 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
          {canEditTemplates && (
            <button
              type="button"
              onClick={() => setIsBulkOpen(true)}
              className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[12px] bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[#0F172A]">
                    Bulk Setup (80+ Rooms &amp; Residents)
                  </div>
                  <div className="text-[12px] text-[#64748B] truncate">
                    Auto-create blocks, Excel paste &amp; CSV import ({buildings.length} blocks)
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSheet("broadcasts")}
            className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-amber-500/20 text-[#B45309] flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">
                  Create Targeted Broadcast
                </div>
                <div className="text-[12px] text-[#64748B] truncate">
                  Push notices to residents &amp; wardens ({broadcasts.length} sent)
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet("templates")}
            className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                <Ticket className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">
                  Outpass Rules &amp; Templates
                </div>
                <div className="text-[12px] text-[#64748B] truncate">
                  Day/Night pass rules &amp; curfew templates
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet("wifi")}
            className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-emerald-500/15 text-[#059669] flex items-center justify-center shrink-0">
                <Wifi className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">
                  Wi-Fi &amp; WhatsApp Templates
                </div>
                <div className="text-[12px] text-[#64748B] truncate">
                  Floor Wi-Fi passwords &amp; automated reminders
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </button>

          {canEditTemplates && (
            <button
              type="button"
              onClick={() => setActiveSheet("branding")}
              className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[12px] bg-purple-500/15 text-purple-600 flex items-center justify-center shrink-0">
                  <Palette className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[#0F172A]">
                    White-Label Brand Color
                  </div>
                  <div className="text-[12px] text-[#64748B] truncate">
                    Customize PG theme color across app
                  </div>
                </div>
              </div>
              <span
                style={{ backgroundColor: selectedColor }}
                className="w-5 h-5 rounded-full border border-white shadow-xs shrink-0"
              />
            </button>
          )}
        </div>
      </div>

      {/* 5. Account & Support */}
      <div className="space-y-2">
        <h2 className="text-[12.5px] font-semibold text-[#64748B] px-1">
          Account &amp; Support
        </h2>
        <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] divide-y divide-slate-100 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
          <button
            type="button"
            onClick={() => setActiveSheet("security")}
            className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-emerald-500/15 text-[#059669] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">
                  Credentials &amp; Password
                </div>
                <div className="text-[12px] text-[#64748B] truncate">
                  Change login phone, email &amp; password
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet("support")}
            className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">
                  Contact Support
                </div>
                <div className="text-[12px] text-[#64748B] truncate">
                  Direct WhatsApp &amp; Call founder helpline
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </button>

          <form action={signOutAction}>
            <button
              type="submit"
              className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-rose-50/60 transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[12px] bg-rose-500/15 text-[#E11D48] flex items-center justify-center shrink-0">
                  <LogOut className="w-4 h-4" />
                </div>
                <div className="text-[14px] font-semibold text-[#E11D48]">
                  Sign Out
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#E11D48] shrink-0" />
            </button>
          </form>
        </div>
      </div>

      {/* Bulk Setup Modal */}
      {canEditTemplates && (
        <BulkSetupModal
          isOpen={isBulkOpen}
          onClose={() => setIsBulkOpen(false)}
          buildings={buildings}
        />
      )}

      {/* Clean Bottom / Centered Sheets for Settings Items */}
      {activeSheet && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-[2px] flex flex-col justify-end md:justify-center md:items-center p-0 md:p-6 animate-fade-in"
          onClick={() => setActiveSheet(null)}
        >
          <div
            className="w-full max-w-md md:max-w-xl mx-auto rounded-t-[24px] md:rounded-[24px] p-5 pb-8 max-h-[90vh] overflow-y-auto shadow-2xl bg-[#F6F7FB] text-[#0F172A] animate-slide-up space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#0F172A]">
                {activeSheet === "wifi" && "Wi-Fi & WhatsApp Templates"}
                {activeSheet === "security" && "Account Credentials & Password"}
                {activeSheet === "broadcasts" && "Create Targeted Broadcast"}
                {activeSheet === "templates" && "Outpass Rules & Templates"}
                {activeSheet === "branding" && "White-Label Brand Color"}
                {activeSheet === "support" && "Contact Support"}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeSheet === "wifi" && (
              <PgWifiAndTemplatesCard
                pgId={pgId}
                pgName={pgName}
                buildings={buildings}
                initialWelcomeTemplate={initialWelcomeTemplate}
                initialCustomTemplate={initialCustomTemplate}
                canEdit={canEditTemplates}
              />
            )}

            {activeSheet === "security" && (
              <AccountSecurityCard
                role={role}
                currentEmail={email || undefined}
                currentPhone={phone || undefined}
              />
            )}

            {activeSheet === "broadcasts" && (
              <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] p-4 space-y-3">
                <p className="text-[12.5px] text-[#64748B]">
                  Send an instant announcement banner to residents or wardens in their app.
                </p>
                <BroadcastCreatorModal initialBroadcasts={broadcasts} />
              </div>
            )}

            {activeSheet === "templates" && (
              <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] p-4 space-y-3">
                <p className="text-[12.5px] text-[#64748B]">
                  Configure Day Pass &amp; Night Pass templates and rules for residents.
                </p>
                <PassTemplateModal pgId={pgId} />
              </div>
            )}

            {activeSheet === "branding" && (
              <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] p-4 space-y-3">
                <p className="text-[12.5px] text-[#64748B]">
                  Choose your PG&apos;s primary accent color ({savingColor ? "Saving..." : "Tap to apply"}):
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {BRAND_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      disabled={savingColor}
                      onClick={() => handleSaveBrandColor(preset.hex)}
                      className={`p-2.5 rounded-[14px] border flex items-center gap-2 text-xs font-semibold transition cursor-pointer ${
                        selectedColor === preset.hex
                          ? "border-[#4F46E5] bg-[#EEF2FF] text-[#4338CA]"
                          : "border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: preset.hex }}
                        className="w-4 h-4 rounded-full shrink-0"
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeSheet === "support" && (
              <ContactSupportFooter
                pgName={pgName}
                userName={fullName}
                role={role === "admin" ? "admin" : "owner"}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
