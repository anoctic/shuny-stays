export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import {
 ArrowLeft,
 KeyRound,
 MessageSquareWarning,
 IdCard,
 UtensilsCrossed,
 QrCode,
 PhoneCall,
 LogOut,
 ArrowRight,
} from "lucide-react";
import { getCurrentUserSession } from "@/lib/auth/session";
import { AccountSecurityCard } from "@/components/settings/AccountSecurityCard";
import { signOutAction } from "@/app/actions/auth";

export default async function TenantSettingsPage() {
 const session = await getCurrentUserSession();

 return (
 <div className="space-y-4 max-w-2xl mx-auto pb-8">
 {/* Header */}
 <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
 <div className="flex items-center gap-2.5">
 <Link
 href="/tenant"
 className="p-2 rounded-xl bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-600 transition"
 >
 <ArrowLeft className="w-4 h-4" />
 </Link>
 <div>
 <h1 className="text-[18px] font-bold text-[#0F172A] flex items-center gap-1.5">
 <KeyRound className="w-4 h-4 text-[#1D5CE6]" />
 <span>Resident Settings</span>
 </h1>
 <p className="text-[12px] text-[#64748B]">
 {session.full_name} · {session.pg_name || "My PG Stay"}
 </p>
 </div>
 </div>
 </div>

 {/* 1. Quick Stay Shortcuts */}
 <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2.5">
 <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#64748B]">
 Stay &amp; Portal Shortcuts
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

 {/* 2. Account & Login Security Card */}
 <AccountSecurityCard
 role="tenant"
 currentEmail={session.email}
 currentPhone={session.phone}
 />

 {/* 3. Emergency Helpdesk & Sign Out */}
 <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2.5">
 <a
 href="tel:+919876543210"
 className="w-full py-2.5 rounded-xl bg-[#EEF4FF] hover:bg-blue-100 text-[#1D5CE6] text-[13px] font-semibold flex items-center justify-center gap-2 transition"
 >
 <PhoneCall className="w-4 h-4" />
 <span>Call PG Emergency Helpdesk</span>
 </a>

 <form action={signOutAction}>
 <button
 type="submit"
 className="w-full py-2.5 rounded-xl bg-[#FEF2F2] hover:bg-red-100 text-[#DC2626] text-[13px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
 >
 <LogOut className="w-4 h-4" />
 <span>Sign Out</span>
 </button>
 </form>
 </div>
 </div>
 );
}
