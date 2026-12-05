"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Headphones,
  IdCard,
  LogOut,
  MessageSquareWarning,
  PhoneCall,
  QrCode,
  ShieldCheck,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { AccountSecurityCard } from "@/components/settings/AccountSecurityCard";
import { ContactSupportFooter } from "@/components/settings/ContactSupportFooter";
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
  const [activeSheet, setActiveSheet] = useState<null | "security" | "support">(null);

  const initials = (fullName || "R")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-5">
      {/* 1. Resident Profile Banner Card */}
      <div className="rounded-[20px] p-4 sm:p-5 bg-[#4F46E5] text-white shadow-[0_2px_10px_rgba(15,23,42,0.06)] flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-full bg-[#131A2B] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
          {initials}
        </div>
        <div className="min-w-0">
          <div className="text-[16px] font-extrabold leading-tight truncate">{fullName}</div>
          <div className="text-[12.5px] text-white/90 font-medium truncate mt-0.5">
            Resident • {pgName}
          </div>
          <div className="text-[12px] text-white/80 font-mono tabular-nums truncate mt-0.5">
            {phone ? `+91 ${phone}` : email || "Verified Resident"}
          </div>
        </div>
      </div>

      {/* 2. Stay & Portal */}
      <div className="space-y-2">
        <h2 className="text-[12.5px] font-semibold text-[#64748B] px-1">Stay &amp; Portal</h2>
        <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] divide-y divide-slate-100 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
          <Link
            href="/tenant/dues"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                <QrCode className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">Pay Rent &amp; Invoices</div>
                <div className="text-[12px] text-[#64748B] truncate">UPI payment, UTR &amp; PDF receipts</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </Link>

          <Link
            href="/tenant/mess"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-emerald-500/15 text-[#059669] flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">Weekly Mess &amp; Meal Poll</div>
                <div className="text-[12px] text-[#64748B] truncate">Vote Lunch/Dinner &amp; view 7-day menu</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </Link>

          <Link
            href="/tenant/passes"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-purple-500/15 text-purple-600 flex items-center justify-center shrink-0">
                <IdCard className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">ID, Gate Passes &amp; Notice</div>
                <div className="text-[12px] text-[#64748B] truncate">Digital ID QR, gate pass &amp; vacate notice</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </Link>

          <Link
            href="/tenant/complaints"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-amber-500/20 text-[#B45309] flex items-center justify-center shrink-0">
                <MessageSquareWarning className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">Complaints &amp; Tickets</div>
                <div className="text-[12px] text-[#64748B] truncate">Raise maintenance &amp; room issues</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </Link>
        </div>
      </div>

      {/* 3. Account & Support */}
      <div className="space-y-2">
        <h2 className="text-[12.5px] font-semibold text-[#64748B] px-1">Account &amp; Support</h2>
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
                <div className="text-[14px] font-semibold text-[#0F172A]">Credentials &amp; Password</div>
                <div className="text-[12px] text-[#64748B] truncate">Update sign-in mobile, email &amp; password</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </button>

          <a
            href="tel:+919876543210"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                <PhoneCall className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#0F172A]">Call PG Helpdesk</div>
                <div className="text-[12px] text-[#64748B] truncate">24/7 emergency warden &amp; desk call</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
          </a>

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
                <div className="text-[14px] font-semibold text-[#0F172A]">Contact App Support</div>
                <div className="text-[12px] text-[#64748B] truncate">ShunyStays support helpline</div>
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
                <div className="text-[14px] font-semibold text-[#E11D48]">Sign Out</div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#E11D48] shrink-0" />
            </button>
          </form>
        </div>
      </div>

      {/* Bottom / Centered Sheet */}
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
                {activeSheet === "security" ? "Account Credentials & Password" : "Contact Support"}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeSheet === "security" && (
              <AccountSecurityCard
                role="tenant"
                currentEmail={email || undefined}
                currentPhone={phone || undefined}
              />
            )}

            {activeSheet === "support" && (
              <ContactSupportFooter pgName={pgName} userName={fullName} role="owner" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
