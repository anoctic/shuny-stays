"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  IdCard,
  KeyRound,
  LayoutGrid,
  LogOut,
  MessageSquareWarning,
  PhoneCall,
  QrCode,
  UtensilsCrossed,
} from "lucide-react";
import { AccountSecurityCard } from "@/components/settings/AccountSecurityCard";
import { signOutAction } from "@/app/actions/auth";

export function TenantSettingsShell({
  fullName,
  pgName,
  email,
  phone,
}: {
  fullName: string;
  pgName: string;
  email?: string | null;
  phone?: string | null;
}) {
  const [activeTab, setActiveTab] = useState<"portal" | "security">("portal");

  return (
    <div className="space-y-4">
      {/* Compact Profile Strip */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#1D5CE6] text-white flex items-center justify-center font-bold text-base shrink-0">
            {fullName.slice(0, 1).toUpperCase() || "R"}
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-[#0F172A] truncate">{fullName}</div>
            <div className="text-[12px] text-[#64748B] truncate tabular-nums">
              {pgName} · {phone || email || "Resident"}
            </div>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#EEF4FF] text-[#1D5CE6] text-[11.5px] font-semibold shrink-0">
          Resident
        </span>
      </div>

      {/* Clean 2-Tab Segmented Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab("portal")}
          className={`py-2 px-3 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === "portal"
              ? "bg-white text-[#0F172A] shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Quick Access</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`py-2 px-3 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === "security"
              ? "bg-white text-[#0F172A] shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Account &amp; Password</span>
        </button>
      </div>

      {activeTab === "portal" && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2.5">
            <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#64748B]">
              Stay Shortcuts
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Link
                href="/tenant/complaints"
                className="p-3 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200/70 flex items-center justify-between text-[13px] font-semibold text-[#0F172A] transition"
              >
                <span className="flex items-center gap-2">
                  <MessageSquareWarning className="w-4 h-4 text-[#D97706]" />
                  <span>Complaints &amp; Tickets</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
              </Link>

              <Link
                href="/tenant/passes"
                className="p-3 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200/70 flex items-center justify-between text-[13px] font-semibold text-[#0F172A] transition"
              >
                <span className="flex items-center gap-2">
                  <IdCard className="w-4 h-4 text-[#1D5CE6]" />
                  <span>ID, Gate Passes &amp; Notice</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
              </Link>

              <Link
                href="/tenant/mess"
                className="p-3 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200/70 flex items-center justify-between text-[13px] font-semibold text-[#0F172A] transition"
              >
                <span className="flex items-center gap-2">
                  <UtensilsCrossed className="w-4 h-4 text-[#0D9F61]" />
                  <span>Weekly Mess &amp; Meal Poll</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
              </Link>

              <Link
                href="/tenant/dues"
                className="p-3 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200/70 flex items-center justify-between text-[13px] font-semibold text-[#0F172A] transition"
              >
                <span className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-[#1D5CE6]" />
                  <span>Pay Rent &amp; Invoices</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
              </Link>
            </div>
          </div>

          <a
            href="tel:+919876543210"
            className="w-full py-3 rounded-2xl bg-[#EEF4FF] hover:bg-blue-100 text-[#1D5CE6] text-[13.5px] font-semibold flex items-center justify-center gap-2 transition"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Call PG Emergency Helpdesk</span>
          </a>
        </div>
      )}

      {activeTab === "security" && (
        <AccountSecurityCard
          role="tenant"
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
