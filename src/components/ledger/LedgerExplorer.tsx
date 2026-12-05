"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import {
 IndianRupee,
 CheckCircle2,
 Receipt,
 Check,
 ShieldCheck,
 AlertTriangle,
 ArrowRight,
 ArrowDownLeft,
 FileText,
 Clock,
 Banknote,
 Sparkles,
 Lock,
 Layers,
 ChevronRight,
 MessageCircle,
} from "lucide-react";
import {
 BuildingItem,
 ExpenseItem,
 UpiApprovalItem,
 SecurityDepositItem,
 RentPaymentRecord,
} from "@/lib/data/rooms";
import { settleRentPaymentAction } from "@/app/actions/rooms-and-ops";
import { RentReceiptModal } from "@/components/tenant/RentReceiptModal";
import { DepositReceiptModal } from "@/components/tenant/DepositReceiptModal";

interface LedgerExplorerProps {
 buildings: BuildingItem[];
 expenses: ExpenseItem[];
 upiApprovals: UpiApprovalItem[];
 initialDeposits?: SecurityDepositItem[];
 initialRentPayments?: RentPaymentRecord[];
 userRole: "owner" | "admin" | "super_admin" | "tenant";
 currentUserName?: string;
}

export function LedgerExplorer({
 buildings,
 expenses,
 upiApprovals,
 initialDeposits = [],
 initialRentPayments = [],
 userRole,
 currentUserName = "Manoj Kumar",
}: LedgerExplorerProps) {
 const router = useRouter();
 useRealtimeSync(["rent_payments", "security_deposits", "tenants"]);
 const isOwner = userRole === "owner";
 const isAdmin = userRole === "admin";

 const [activeTab, setActiveTab] = useState<"rent" | "deposits">("rent");
 const [rentPayments, setRentPayments] = useState<RentPaymentRecord[]>(initialRentPayments);
 const [deposits, setDeposits] = useState<SecurityDepositItem[]>(initialDeposits);

 useEffect(() => {
 setRentPayments(initialRentPayments);
 }, [initialRentPayments]);

 useEffect(() => {
 setDeposits(initialDeposits);
 }, [initialDeposits]);
 const [toastMsg, setToastMsg] = useState<string | null>(null);
 const [isProcessingId, setIsProcessingId] = useState<string | null>(null);

 const showToast = (msg: string) => {
 setToastMsg(msg);
 setTimeout(() => setToastMsg(null), 3000);
 };

 // 1-Tap Confirm Cash Received (Owner Reconciliation)
 const handleConfirmHandover = async (record: RentPaymentRecord) => {
 setIsProcessingId(record.id);
 await settleRentPaymentAction(record.id);
 router.refresh();

 setRentPayments((prev) =>
 prev.map((r) =>
 r.id === record.id
 ? {
 ...r,
 status: "settled_with_owner",
 settledAt: "Just now",
 settledByName: currentUserName,
 }
 : r
 )
 );
 setIsProcessingId(null);
 showToast(`Confirmed ₹${record.amount.toLocaleString("en-IN")} Cash from ${record.collectedByName}! Settled to Ledger.`);
 };

 // Calculations
 const pendingHandovers = rentPayments.filter((r) => r.status === "collected_by_admin");
 const settledPayments = rentPayments.filter((r) => r.status === "settled_with_owner");

 const pendingHandoverTotal = pendingHandovers.reduce((acc, r) => acc + r.amount, 0);
 const rentCollectedTotal = settledPayments.reduce((acc, r) => acc + r.amount, 0);
 const expectedTotal = rentCollectedTotal + pendingHandoverTotal;
 const collectedPct = expectedTotal > 0 ? Math.round((rentCollectedTotal / expectedTotal) * 100) : 0;

 // Security deposits sum (actual collected held amounts, including partial advances)
 const totalSecurityDeposits = deposits.reduce((acc, d) => {
 if (d.status === "refunded") return acc;
 if (d.status === "partially_refunded") return acc + Math.max(0, (d.paidAmount || 0) - (d.refundedAmount || 0));
 return acc + (d.paidAmount || 0);
 }, 0);

 // Admin Collections
 const myAdminCollections = rentPayments.filter(
 (r) => r.collectedByRole === "admin" || (r.collectedByName && r.collectedByName.includes("Suresh"))
 );
 const myAdminTotal = myAdminCollections.reduce((acc, r) => acc + r.amount, 0);
 const myAdminPending = myAdminCollections
 .filter((r) => r.status === "collected_by_admin")
 .reduce((acc, r) => acc + r.amount, 0);

 return (
 <div className="space-y-4 pb-6">
 {/* Toast Alert */}
 {toastMsg && (
 <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-[#0F172A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xl flex items-center gap-1.5">
 <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9F61]" />
 <span>{toastMsg}</span>
 </div>
 )}

 {/* ========================================================================= */}
 {/* OWNER VIEW: SUNRISE PG LEDGER */}
 {/* ========================================================================= */}
 {isOwner ? (
 <>
 <div className="flex items-center justify-between gap-2">
 <h1 className="text-[20px] font-bold text-[#0F172A] tracking-tight">
 Ledger
 </h1>
 </div>

 {/* 1. 2x2 Sunrise PG KPI Grid */}
 <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
 <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
 <div className="text-[12px] font-medium text-[#64748B]">Rent Collected</div>
 <div className="text-[22px] font-bold text-[#059669] tabular-nums mt-1 leading-tight">
 ₹{rentCollectedTotal.toLocaleString("en-IN")}
 </div>
 <div className="text-[12px] font-medium text-[#64748B] mt-1 tabular-nums">
 {settledPayments.length} settled
 </div>
 </div>

 <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
 <div className="text-[12px] font-medium text-[#64748B]">Staff Cash Handover</div>
 <div className="text-[22px] font-bold text-[#B45309] tabular-nums mt-1 leading-tight">
 ₹{pendingHandoverTotal.toLocaleString("en-IN")}
 </div>
 <div className="text-[12px] font-medium text-[#B45309] mt-1 tabular-nums">
 {pendingHandovers.length} to confirm
 </div>
 </div>

 <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
 <div className="text-[12px] font-medium text-[#64748B]">Deposits Held</div>
 <div className="text-[22px] font-bold text-[#4F46E5] tabular-nums mt-1 leading-tight">
 ₹{totalSecurityDeposits.toLocaleString("en-IN")}
 </div>
 <div className="text-[12px] font-medium text-[#64748B] mt-1">
 Refundable trust
 </div>
 </div>

 <div className="bg-white border border-[rgba(226,232,240,0.75)] rounded-[20px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
 <div className="text-[12px] font-medium text-[#64748B]">Expected Total</div>
 <div className="text-[22px] font-bold text-[#0F172A] tabular-nums mt-1 leading-tight">
 ₹{expectedTotal.toLocaleString("en-IN")}
 </div>
 <div className="text-[12px] font-medium text-[#64748B] mt-1 tabular-nums">
 {collectedPct}% collected
 </div>
 </div>
 </div>

 {/* Segmented Sub-tabs: Rent & Handovers vs Security Deposits */}
 <div className="grid grid-cols-2 gap-1 p-1 rounded-[16px] bg-[#F1F4F9]">
 <button
 type="button"
 onClick={() => setActiveTab("rent")}
 className={`py-2 rounded-xl text-[13px] font-semibold transition cursor-pointer ${
 activeTab === "rent"
 ? "bg-white text-[#0F172A] shadow-xs"
 : "text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Rent &amp; Handovers
 </button>
 <button
 type="button"
 onClick={() => setActiveTab("deposits")}
 className={`py-2 rounded-xl text-[13px] font-semibold transition cursor-pointer ${
 activeTab === "deposits"
 ? "bg-white text-[#0F172A] shadow-xs"
 : "text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Security Deposits ({deposits.length})
 </button>
 </div>

 {/* TAB 1: RENT & HANDOVERS */}
 {activeTab === "rent" && (
 <div className="space-y-4">
 {/* CASH FROM STAFF Section */}
 <div className="space-y-2.5">
 <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#64748B] px-0.5">
 CASH FROM STAFF ({pendingHandovers.length})
 </h2>

 {pendingHandovers.length === 0 ? (
 <div className="bg-white border border-slate-200/80 rounded-2xl p-4 text-center text-[13px] text-[#64748B]">
 All cash collections from staff desk have been confirmed.
 </div>
 ) : (
 <div className="space-y-2.5 md:space-y-0 md:grid md:grid-cols-2 md:gap-3">
 {pendingHandovers.map((item) => (
 <div
 key={item.id}
 className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3"
 >
 <div className="flex items-start justify-between gap-2">
 <div className="min-w-0">
 <div className="text-[15px] font-semibold text-[#0F172A] truncate">
 {item.collectedByName || "Warden"}
 </div>
 <div className="text-[12.5px] text-[#64748B] mt-0.5">
 {item.tenantName} · {item.room} · {item.collectedAt}
 </div>
 </div>
 <div className="text-[17px] font-bold text-[#D97706] tabular-nums shrink-0">
 ₹{item.amount.toLocaleString("en-IN")}
 </div>
 </div>

 <button
 type="button"
 disabled={isProcessingId === item.id}
 onClick={() => handleConfirmHandover(item)}
 className="w-full py-2.5 rounded-xl bg-[#0D9F61] hover:bg-emerald-700 text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 transition active:scale-[0.99] cursor-pointer"
 >
 <CheckCircle2 className="w-4 h-4" />
 <span>{isProcessingId === item.id ? "Confirming..." : "Confirm Cash Received"}</span>
 </button>
 </div>
 ))}
 </div>
 )}
 </div>

 {/* PAYMENTS Section */}
 <div className="space-y-2.5">
 <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#64748B] px-0.5">
 PAYMENTS ({settledPayments.length})
 </h2>

 {settledPayments.length === 0 ? (
 <div className="bg-white border border-slate-200/80 rounded-2xl p-4 text-center text-[13px] text-[#64748B]">
 No settled payments yet.
 </div>
 ) : (
 <div className="bg-white border border-slate-200/80 rounded-2xl divide-y divide-slate-100 overflow-hidden">
 {settledPayments.map((inv) => (
 <div
 key={inv.id}
 className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
 >
 <div className="flex items-center gap-3 min-w-0">
 <div className="w-9 h-9 rounded-full bg-[#ECFDF5] text-[#0D9F61] flex items-center justify-center shrink-0">
 <ArrowDownLeft className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <div className="text-[14.5px] font-semibold text-[#0F172A] truncate">
 {inv.tenantName}
 </div>
 <div className="text-[12px] text-[#64748B] truncate tabular-nums">
 Rent · {inv.paymentMode.toUpperCase()} · {inv.collectedAt} · {inv.collectedByName || "Owner"}
 </div>
 </div>
 </div>

 <div className="flex items-center gap-1.5 shrink-0">
 <span className="text-[15px] font-bold text-[#0F172A] tabular-nums mr-1">
 ₹{inv.amount.toLocaleString("en-IN")}
 </span>

 <a
 href={`https://wa.me/?text=${encodeURIComponent(
 `🧾 *Rent Receipt*\nHi ${inv.tenantName},\nRoom: ${inv.room}\nAmount Paid: ₹${inv.amount.toLocaleString("en-IN")}\nInvoice: ${inv.id}\nDate: ${inv.collectedAt}\nThank you!`
 )}`}
 target="_blank"
 rel="noopener noreferrer"
 title="Send Invoice directly on WhatsApp"
 className="p-2 rounded-[14px] bg-emerald-500/15 hover:bg-emerald-500/25 text-[#059669] transition cursor-pointer"
 >
 <MessageCircle className="w-4 h-4" />
 </a>

 <RentReceiptModal
 pgName="ShunyStays PG"
 primaryColor="#4F46E5"
 tenantName={inv.tenantName}
 roomNumber={inv.room}
 invoiceNumber={inv.id}
 amount={`₹${inv.amount.toLocaleString("en-IN")}`}
 dueDate={inv.collectedAt}
 triggerButton={
 <button
 type="button"
 title="View Payment Receipt"
 className="p-2 rounded-[14px] bg-[#EEF2FF] hover:bg-indigo-100 text-[#4F46E5] transition cursor-pointer"
 >
 <FileText className="w-4 h-4" />
 </button>
 }
 />
 </div>
 </div>
 ))}
 </div>
 )}
 </div>
 </div>
 )}

 {/* TAB 2: SECURITY DEPOSITS (REFUNDABLE LEDGER) */}
 {activeTab === "deposits" && (
 <div className="space-y-2.5">
 <div className="flex items-center justify-between px-0.5">
 <h3 className="text-xs font-extrabold text-slate-900">
 Security Deposits Ledger ({deposits.length})
 </h3>
 <span className="text-[10px] text-indigo-600 font-bold">100% Refundable</span>
 </div>

 {/* Mobile View (< lg) */}
 <div className="space-y-2.5 md:space-y-0 md:grid md:grid-cols-2 md:gap-3.5 lg:hidden">
 {deposits.map((dep) => {
 const remaining = Math.max(0, (dep.expectedAmount || 0) - (dep.paidAmount || 0));
 const isPaidFull = dep.status === "paid" && remaining === 0;
 const isPending = dep.status === "pending" || (dep.status !== "refunded" && dep.status !== "partially_refunded" && remaining > 0);
 return (
 <div
 key={dep.id}
 className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-2.5 shadow-sm hover:border-slate-300 transition"
 >
 <div className="flex items-center justify-between">
 <div>
 <div className="flex items-center gap-1.5">
 <span className="text-xs font-extrabold text-slate-900">
 {dep.tenantName}
 </span>
 <span
 className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
 isPaidFull
 ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
 : isPending
 ? "bg-amber-50 text-amber-700 border border-amber-200"
 : "bg-purple-50 text-purple-700 border border-purple-200"
 }`}
 >
 {isPaidFull
 ? "Paid • Held Safely"
 : isPending
 ? dep.paidAmount > 0
 ? `Partial • ₹${remaining.toLocaleString("en-IN")} Pending`
 : "Pending • To be collected"
 : "Refunded"}
 </span>
 </div>
 <span className="text-[10px] text-slate-400">
 {dep.buildingName} • Room {dep.roomNumber} ({dep.bedLabel})
 </span>
 </div>

 <div className="text-right">
 <span className="text-sm font-black text-slate-900 tabular-nums">
 ₹{(dep.paidAmount || 0).toLocaleString("en-IN")}
 {isPending && dep.expectedAmount > 0 && (
 <span className="text-[10px] font-bold text-slate-400"> / ₹{dep.expectedAmount.toLocaleString("en-IN")}</span>
 )}
 </span>
 <span className="text-[10px] text-slate-400 block font-mono">
 #{dep.id}
 </span>
 </div>
 </div>

 <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
 <span>
 Mode: <strong className="text-slate-800">{(dep.paymentMode || "cash").toUpperCase()}</strong> • {dep.paidAmount > 0 ? "Collected by " : "Balance Due: "}
 <strong className="text-slate-800">{dep.paidAmount > 0 ? dep.collectedByName || "Owner" : `₹${remaining.toLocaleString("en-IN")}`}</strong>
 </span>

 <DepositReceiptModal
 pgName="PG Security Receipt"
 primaryColor="#4F46E5"
 tenantName={dep.tenantName}
 roomNumber={`Room ${dep.roomNumber}`}
 bedLabel={dep.bedLabel}
 receiptNumber={dep.id}
 amount={dep.paidAmount > 0 ? dep.paidAmount : dep.expectedAmount}
 paymentMode={dep.paidAmount > 0 ? dep.paymentMode : "Pending"}
 collectedByName={dep.paidAmount > 0 ? dep.collectedByName || "Owner" : "Pending Collection"}
 status={
 isPaidFull
 ? "Paid • Held Safely"
 : isPending
 ? dep.paidAmount > 0
 ? `Partial (₹${dep.paidAmount.toLocaleString("en-IN")} Paid • ₹${remaining.toLocaleString("en-IN")} Due)`
 : "Pending • To be collected"
 : "Refunded"
 }
 deductionAmount={dep.deductionAmount}
 deductionReason={dep.deductionReason}
 refundedAmount={dep.refundedAmount}
 triggerButton={
 <button
 type="button"
 className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#4F46E5] text-[10px] font-extrabold border border-indigo-200 transition cursor-pointer"
 >
 Deposit Receipt
 </button>
 }
 />
 </div>
 </div>
 );
 })}
 </div>

 {/* Widescreen Desktop Table (>= lg) */}
 <div className="hidden lg:block overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
 <div className="overflow-x-auto">
 <table className="w-full text-left text-xs">
 <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-extrabold tracking-wider">
 <tr>
 <th scope="col" className="px-4 py-3.5">Resident</th>
 <th scope="col" className="px-4 py-3.5">Property & Bed</th>
 <th scope="col" className="px-4 py-3.5">Status</th>
 <th scope="col" className="px-4 py-3.5">Payment Mode & Collector</th>
 <th scope="col" className="px-4 py-3.5 text-right">Paid / Expected</th>
 <th scope="col" className="px-4 py-3.5 text-right">Receipt</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100">
 {deposits.map((dep) => {
 const remaining = Math.max(0, (dep.expectedAmount || 0) - (dep.paidAmount || 0));
 const isPaidFull = dep.status === "paid" && remaining === 0;
 const isPending = dep.status === "pending" || (dep.status !== "refunded" && dep.status !== "partially_refunded" && remaining > 0);
 return (
 <tr key={dep.id} className="hover:bg-slate-50 transition">
 <td className="px-4 py-3.5">
 <span className="font-extrabold text-slate-900 block">{dep.tenantName}</span>
 <span className="text-[10px] text-slate-400 font-mono">#{dep.id}</span>
 </td>
 <td className="px-4 py-3.5">
 <span className="font-bold text-slate-800">{dep.buildingName}</span>
 <span className="text-[10px] text-slate-400 block">Room {dep.roomNumber} ({dep.bedLabel})</span>
 </td>
 <td className="px-4 py-3.5">
 <span
 className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${
 isPaidFull
 ? "bg-emerald-50 text-emerald-700 border-emerald-200"
 : isPending
 ? "bg-amber-50 text-amber-700 border-amber-200"
 : "bg-purple-50 text-purple-700 border border-purple-200"
 }`}
 >
 {isPaidFull
 ? "Paid • Held Safely"
 : isPending
 ? dep.paidAmount > 0
 ? `Partial • ₹${remaining.toLocaleString("en-IN")} Due`
 : "Pending • To be collected"
 : "Refunded"}
 </span>
 </td>
 <td className="px-4 py-3.5">
 <span className="font-semibold text-slate-800 uppercase">{dep.paidAmount > 0 ? dep.paymentMode : "Pending"}</span>
 <span className="text-[10px] text-slate-500 block">
 {dep.paidAmount > 0 ? `By ${dep.collectedByName || "Owner"}` : `Due: ₹${remaining.toLocaleString("en-IN")}`}
 </span>
 </td>
 <td className="px-4 py-3.5 text-right font-black text-slate-900 tabular-nums text-xs">
 ₹{(dep.paidAmount || 0).toLocaleString("en-IN")}
 {isPending && dep.expectedAmount > 0 && (
 <span className="text-[10px] font-bold text-slate-400 block">of ₹{dep.expectedAmount.toLocaleString("en-IN")}</span>
 )}
 </td>
 <td className="px-4 py-3.5 text-right">
 <DepositReceiptModal
 pgName="PG Security Receipt"
 primaryColor="#4F46E5"
 tenantName={dep.tenantName}
 roomNumber={`Room ${dep.roomNumber}`}
 bedLabel={dep.bedLabel}
 receiptNumber={dep.id}
 amount={dep.paidAmount > 0 ? dep.paidAmount : dep.expectedAmount}
 paymentMode={dep.paidAmount > 0 ? dep.paymentMode : "Pending"}
 collectedByName={dep.paidAmount > 0 ? dep.collectedByName || "Owner" : "Pending Collection"}
 status={
 isPaidFull
 ? "Paid • Held Safely"
 : isPending
 ? dep.paidAmount > 0
 ? `Partial (₹${dep.paidAmount.toLocaleString("en-IN")} Paid • ₹${remaining.toLocaleString("en-IN")} Due)`
 : "Pending • To be collected"
 : "Refunded"
 }
 deductionAmount={dep.deductionAmount}
 deductionReason={dep.deductionReason}
 refundedAmount={dep.refundedAmount}
 triggerButton={
 <button
 type="button"
 className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#4F46E5] text-[10.5px] font-extrabold border border-indigo-200 transition cursor-pointer"
 >
 Deposit Receipt
 </button>
 }
 />
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 </div>
 </div>
 )}
 </>
 ) : (
 /* ========================================================================= */
 /* ADMIN VIEW: MY COLLECTIONS & CASH HANDOVER DESK */
 /* ========================================================================= */
 <div className="space-y-3.5">
 {/* Admin Collections KPI Cards */}
 <div className="grid grid-cols-2 gap-2.5">
 <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm">
 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
 My Total Collections
 </div>
 <div className="text-xl font-black text-emerald-600 tabular-nums mt-0.5">
 ₹{myAdminTotal.toLocaleString("en-IN")}
 </div>
 <div className="text-[10px] text-slate-400 mt-0.5">All modes combined</div>
 </div>

 <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm">
 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
 Pending Handover
 </div>
 <div className="text-xl font-black text-amber-600 tabular-nums mt-0.5">
 ₹{myAdminPending.toLocaleString("en-IN")}
 </div>
 <div className="text-[10px] text-amber-700 font-bold mt-0.5">Physical Cash in Hand</div>
 </div>
 </div>

 {/* Admin Collections History */}
 <div className="space-y-2">
 <div className="flex items-center justify-between px-0.5">
 <h3 className="text-xs font-extrabold text-slate-900">
 My Collections History ({myAdminCollections.length})
 </h3>
 <span className="text-[10px] text-slate-400">Warden Cash Register</span>
 </div>

 <div className="space-y-2 md:space-y-0 md:grid md:grid-cols-2 md:gap-3.5">
 {myAdminCollections.map((col) => {
 const isSettled = col.status === "settled_with_owner";

 return (
 <div
 key={col.id}
 className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-2 shadow-sm hover:border-slate-300 transition"
 >
 <div className="flex items-center justify-between">
 <div>
 <div className="flex items-center gap-1.5">
 <span className="text-xs font-extrabold text-slate-900">
 {col.tenantName}
 </span>
 <span
 className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${
 isSettled
 ? "bg-emerald-50 text-emerald-700 border-emerald-200"
 : "bg-amber-50 text-amber-700 border-amber-200"
 }`}
 >
 {isSettled ? "Handed Over to Owner ✅" : "Pending Handover to Owner"}
 </span>
 </div>
 <span className="text-[10px] text-slate-400">
 {col.room} • Mode: <strong className="text-slate-700">{col.paymentMode.toUpperCase()}</strong>
 </span>
 </div>

 <div className="text-right">
 <span className="text-sm font-black text-slate-900 tabular-nums">
 ₹{col.amount.toLocaleString("en-IN")}
 </span>
 <span className="text-[9.5px] font-mono text-slate-400 block">
 #{col.id}
 </span>
 </div>
 </div>

 <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
 <span className="flex items-center gap-1">
 <Clock className="w-3 h-3 text-slate-400" />
 {col.collectedAt}
 </span>

 <RentReceiptModal
 pgName="Royal Stay PG"
 primaryColor="#4F46E5"
 tenantName={col.tenantName}
 roomNumber={col.room}
 invoiceNumber={col.id}
 amount={`₹${col.amount.toLocaleString("en-IN")}`}
 dueDate={col.collectedAt}
 triggerButton={
 <button
 type="button"
 className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
 >
 View Receipt
 </button>
 }
 />
 </div>
 </div>
 );
 })}
 </div>
 </div>
 </div>
 )}
 </div>
 );
}
