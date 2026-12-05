"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import {
 Utensils,
 Clock,
 CheckCircle2,
 XCircle,
 AlertCircle,
 Users,
 Power,
 RefreshCw,
 Sparkles,
 Phone,
 DoorOpen,
 ChevronRight,
 Flame,
 ShieldAlert,
 History,
 Calendar,
 ChevronDown,
 ChevronUp,
 ChefHat,
 HelpCircle,
 BellRing,
} from "lucide-react";
import {
 MealPollSummary,
 MealPollHistoryItem,
 TenantHeadcountItem,
} from "@/types/meal-poll.types";
import {
 toggleMealPollAction,
 updateMealScheduleAction,
 sendMealPollInAppReminderAction,
} from "@/app/actions/meal-polls";

interface AdminMealPollCardProps {
  summary: MealPollSummary;
  dinnerSummary?: MealPollSummary | null;
  history?: MealPollHistoryItem[];
  pgId: string;
}

export function AdminMealPollCard({
  summary: initialLunchSummary,
  dinnerSummary = null,
  history = [],
  pgId,
}: AdminMealPollCardProps) {
  const router = useRouter();
  useRealtimeSync(["meal_polls", "meal_poll_responses", "tenants"]);
  const [selectedMeal, setSelectedMeal] = useState<"lunch" | "dinner">("lunch");

  useEffect(() => {
    if (new Date().getHours() >= 12 && dinnerSummary) {
      setSelectedMeal("dinner");
    }
  }, [dinnerSummary]);
  const [mainView, setMainView] = useState<"live" | "history">("live");
  const [activeTab, setActiveTab] = useState<"yes" | "no" | "not_answered">("yes");
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [historySubTab, setHistorySubTab] = useState<"yes" | "no" | "not_answered">("yes");
  const [isUpdating, setIsUpdating] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isReminding, setIsReminding] = useState(false);
  const [customStart, setCustomStart] = useState("");
  const [customCutoff, setCustomCutoff] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const summary = selectedMeal === "dinner" ? (dinnerSummary || initialLunchSummary) : initialLunchSummary;
  const isDinner = selectedMeal === "dinner";

  const poll = summary.poll;
  const isPollActive = poll?.is_active ?? true;
  const isExpired = summary.isCutoffPassed;
  const startTime = poll?.start_time || summary.startTime || (isDinner ? "16:00" : "06:00");
  const cutoffTime = poll?.cutoff_time || summary.cutoffTime || (isDinner ? "19:00" : "10:00");
  const scheduleStatus = summary.scheduleStatus || (isExpired ? "closed" : "open");

  const formatDisplayTime = (timeStr: string) => {
    const [h, m] = (timeStr || "10:00").split(":").map(Number);
    const suffix = h >= 12 ? "PM" : "AM";
    const displayH = h % 12 === 0 ? 12 : h % 12;
    return `${displayH}:${m < 10 ? "0" + m : m} ${suffix}`;
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleTogglePoll = async () => {
    setIsUpdating(true);
    const nextActive = !isPollActive;

    try {
      const res = await toggleMealPollAction(pgId, nextActive, startTime, cutoffTime, selectedMeal);
      if (res.error) {
        showToast(`Failed: ${res.error}`);
      } else {
        showToast(
          nextActive
            ? `${isDinner ? "Dinner" : "Lunch"} Poll Active! (${formatDisplayTime(startTime)} - ${formatDisplayTime(cutoffTime)})`
            : `${isDinner ? "Dinner" : "Lunch"} Poll Paused for today`
        );
        router.refresh();
      }
    } catch (err: any) {
      showToast(`Error: ${err?.message || "Failed to toggle poll"}`);
    } finally {
      setIsUpdating(false);
    }
  };

 const handleChangeStartTime = async (newStart: string) => {
 setIsUpdating(true);
 try {
 const res = await updateMealScheduleAction(pgId, newStart, cutoffTime);
 if (res.error) {
 showToast(`Failed: ${res.error}`);
 } else {
 showToast(`Start time updated to ${newStart} AM!`);
 router.refresh();
 }
 } catch (err: any) {
 showToast(`Error: ${err?.message || "Failed to update start time"}`);
 } finally {
 setIsUpdating(false);
 }
 };

 const handleChangeCutoff = async (newCutoff: string) => {
 setIsUpdating(true);
 try {
 const res = await updateMealScheduleAction(pgId, startTime, newCutoff);
 if (res.error) {
 showToast(`Failed: ${res.error}`);
 } else {
 showToast(`Cut-off deadline updated to ${newCutoff} AM!`);
 router.refresh();
 }
 } catch (err: any) {
 showToast(`Error: ${err?.message || "Failed to update cut-off"}`);
 } finally {
 setIsUpdating(false);
 }
 };

 // If Super Admin disabled the facility for this PG
 if (summary.isFacilityEnabled === false) {
 return (
 <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
 <div className="flex items-center gap-3">
 <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-black shrink-0 border border-amber-200/50">
 <ShieldAlert className="w-5 h-5" />
 </div>
 <div>
 <h2 className="text-sm font-black text-slate-900">
 Meal Poll & Food Wastage Prevention
 </h2>
 <p className="text-xs text-amber-700 font-bold">
 Facility Disabled by Super Admin
 </p>
 </div>
 </div>
 <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-900 leading-relaxed">
 Ye facility Super Admin dwara is PG ke liye deactivate ki gayi hai. Rozana automatic lunch headcount poll aur zero-wastage system chalu karne ke liye Super Admin se activate karwayein.
 </div>
 </div>
 );
 }

 const currentTabList: TenantHeadcountItem[] =
 activeTab === "yes"
 ? summary.yesList
 : activeTab === "no"
 ? summary.noList
 : summary.notAnsweredList;

 return (
 <div className="space-y-4">
 {/* 0. Sunrise PG Header Row: Mess + Poll closes + Live/History + Pause */}
 <div className="flex items-center justify-between gap-2 flex-wrap">
 <h1 className="text-[20px] font-bold text-[#0F172A] tracking-tight">
 Mess
 </h1>
 <div className="flex items-center gap-2">
 <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200/80 text-xs font-semibold text-[#64748B] tabular-nums">
 <Clock className="w-3.5 h-3.5 text-[#1D5CE6]" />
 <span>Poll closes {formatDisplayTime(cutoffTime)}</span>
 </span>
 <button
 type="button"
 onClick={handleTogglePoll}
 disabled={isUpdating}
 className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
 isPollActive
 ? "bg-white border border-slate-200/80 text-[#0F172A] hover:bg-slate-50"
 : "bg-[#0D9F61] text-white"
 }`}
 >
 <Power className="w-3.5 h-3.5" />
 <span>{isUpdating ? "..." : isPollActive ? "Pause" : "Resume"}</span>
 </button>
 </div>
 </div>

 {/* 1. Segmented Toggle: Lunch vs Dinner */}
 <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-2xl">
 <button
 type="button"
 onClick={() => setSelectedMeal("lunch")}
 className={`py-2 rounded-xl text-[13px] font-semibold transition cursor-pointer ${
 selectedMeal === "lunch"
 ? "bg-white text-[#0F172A] shadow-xs"
 : "text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Lunch
 </button>
 <button
 type="button"
 onClick={() => setSelectedMeal("dinner")}
 className={`py-2 rounded-xl text-[13px] font-semibold transition cursor-pointer ${
 selectedMeal === "dinner"
 ? "bg-white text-[#0F172A] shadow-xs"
 : "text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Dinner
 </button>
 </div>

 {/* Secondary View Switcher: Today's Live vs History */}
 <div className="flex items-center justify-between gap-2">
 <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-xl">
 <button
 type="button"
 onClick={() => setMainView("live")}
 className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
 mainView === "live"
 ? "bg-white text-[#0F172A] shadow-xs"
 : "text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 Live Poll
 </button>
 <button
 type="button"
 onClick={() => setMainView("history")}
 className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
 mainView === "history"
 ? "bg-white text-[#0F172A] shadow-xs"
 : "text-[#64748B] hover:text-[#0F172A]"
 }`}
 >
 History {history.length > 0 ? `(${history.length})` : ""}
 </button>
 </div>

 {mainView === "live" && (
 <span
 className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
 !isPollActive
 ? "bg-slate-100 text-slate-600"
 : scheduleStatus === "open"
 ? "bg-[#ECFDF5] text-[#0D9F61]"
 : scheduleStatus === "upcoming"
 ? "bg-[#EEF4FF] text-[#1D5CE6]"
 : "bg-slate-100 text-slate-600"
 }`}
 >
 {!isPollActive
 ? "Paused"
 : scheduleStatus === "upcoming"
 ? `Opens ${formatDisplayTime(startTime)}`
 : scheduleStatus === "open"
 ? "Live Voting"
 : "Closed"}
 </span>
 )}
 </div>

 {toastMessage && (
 <div className="p-3 rounded-2xl bg-[#EEF4FF] border border-[#1D5CE6]/20 text-[#1D5CE6] text-xs font-semibold animate-in fade-in flex items-center gap-2">
 <Sparkles className="w-4 h-4 shrink-0" />
 <span>{toastMessage}</span>
 </div>
 )}

 {/* ===================== VIEW 1: TODAY'S LIVE POLL ===================== */}
 {mainView === "live" ? (
 <div className="space-y-3">
 {/* Hero KPI Card: Plates to Cook (YES) */}
 <button
 type="button"
 onClick={() => setActiveTab("yes")}
 className="w-full text-left bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-[#0D9F61]/40 transition cursor-pointer"
 >
 <div>
 <div className="text-[12px] font-semibold text-[#64748B]">
 Plates to Cook (YES)
 </div>
 <div className="text-[28px] font-bold text-[#0D9F61] tabular-nums leading-tight mt-1">
 {summary.totalYes}{" "}
 <span className="text-[14px] font-medium text-[#64748B]">
 of {summary.totalTenants} residents
 </span>
 </div>
 </div>
 <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#0D9F61] flex items-center justify-center shrink-0">
 <ChefHat className="w-6 h-6" />
 </div>
 </button>

 {/* 2-Column Secondary KPIs: Skipped (NO) & Not Answered */}
 <div className="grid grid-cols-2 gap-3">
 <button
 type="button"
 onClick={() => setActiveTab("no")}
 className={`text-left bg-white border rounded-2xl p-4 transition cursor-pointer ${
 activeTab === "no" ? "border-[#DC2626] ring-1 ring-[#DC2626]/20" : "border-slate-200/80"
 }`}
 >
 <div className="flex items-center justify-between">
 <span className="text-[12px] font-semibold text-[#64748B]">Skipped (NO)</span>
 <XCircle className="w-4 h-4 text-[#DC2626]" />
 </div>
 <div className="text-[22px] font-bold text-[#0F172A] tabular-nums mt-1">
 {summary.totalNo}
 </div>
 </button>

 <button
 type="button"
 onClick={() => setActiveTab("not_answered")}
 className={`text-left bg-white border rounded-2xl p-4 transition cursor-pointer ${
 activeTab === "not_answered" ? "border-[#D97706] ring-1 ring-[#D97706]/20" : "border-slate-200/80"
 }`}
 >
 <div className="flex items-center justify-between">
 <span className="text-[12px] font-semibold text-[#64748B]">Not Answered</span>
 <HelpCircle className="w-4 h-4 text-[#D97706]" />
 </div>
 <div className="text-[22px] font-bold text-[#0F172A] tabular-nums mt-1">
 {summary.totalNotAnswered}
 </div>
 </button>
 </div>

 {/* Unanswered Row: Pending names + Remind button */}
 {summary.notAnsweredList.length > 0 && (
 <div className="bg-white border border-slate-200/80 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
 <div className="min-w-0">
 <div className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
 Pending Response ({summary.notAnsweredList.length})
 </div>
 <div className="text-[13px] font-medium text-[#0F172A] truncate mt-0.5">
 {summary.notAnsweredList.map((t) => t.fullName).join(", ")}
 </div>
 </div>
 <button
 type="button"
 disabled={isReminding}
 onClick={async () => {
 setIsReminding(true);
 try {
 const res = await sendMealPollInAppReminderAction(
 selectedMeal,
 formatDisplayTime(cutoffTime),
 summary.notAnsweredList.length
 );
 if (res && "error" in res && res.error) {
 showToast(`Failed: ${res.error}`);
 } else {
 showToast(
 `In-app reminder sent to ${summary.notAnsweredList.length} resident(s) in their ShunyStays app!`
 );
 router.refresh();
 }
 } finally {
 setIsReminding(false);
 }
 }}
 className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[14px] bg-[#EEF2FF] hover:bg-indigo-100 text-[#4F46E5] text-xs font-semibold shrink-0 transition cursor-pointer disabled:opacity-50"
 >
 <BellRing className="w-3.5 h-3.5" />
 <span>{isReminding ? "Sending..." : "Remind in App"}</span>
 </button>
 </div>
 )}

 {/* Expandable Auto-Start & Cut-off Time Accordion */}
 <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
 <button
 type="button"
 onClick={() => setIsScheduleOpen((prev) => !prev)}
 className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition cursor-pointer"
 >
 <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0F172A]">
 <Clock className="w-4 h-4 text-[#1D5CE6]" />
 <span>Auto-Start &amp; Cut-off Time</span>
 <span className="text-[12px] font-medium text-[#64748B] tabular-nums">
 ({formatDisplayTime(startTime)} – {formatDisplayTime(cutoffTime)})
 </span>
 </div>
 {isScheduleOpen ? (
 <ChevronUp className="w-4 h-4 text-slate-400" />
 ) : (
 <ChevronDown className="w-4 h-4 text-slate-400" />
 )}
 </button>

 {isScheduleOpen && (
 <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-3">
 {/* Manual Custom Time Picker (Owner can set ANY exact timing) */}
 <div className="p-3 rounded-[16px] bg-[#F6F7FB] border border-[rgba(226,232,240,0.75)] space-y-2.5">
 <div className="text-[11.5px] font-bold text-[#0F172A]">
 Custom {isDinner ? "Dinner" : "Lunch"} Poll Timing
 </div>
 <div className="grid grid-cols-2 gap-2.5">
 <div>
 <label className="text-[10.5px] font-semibold text-[#64748B] block mb-1">
 Start Time
 </label>
 <input
 type="time"
 value={customStart || startTime}
 onChange={(e) => setCustomStart(e.target.value)}
 className="w-full px-2.5 py-1.5 rounded-[12px] bg-white border border-slate-200 text-xs font-bold text-[#0F172A] tabular-nums"
 />
 </div>
 <div>
 <label className="text-[10.5px] font-semibold text-[#64748B] block mb-1">
 Cut-off Time
 </label>
 <input
 type="time"
 value={customCutoff || cutoffTime}
 onChange={(e) => setCustomCutoff(e.target.value)}
 className="w-full px-2.5 py-1.5 rounded-[12px] bg-white border border-slate-200 text-xs font-bold text-[#0F172A] tabular-nums"
 />
 </div>
 </div>
 <button
 type="button"
 disabled={isUpdating}
 onClick={async () => {
 const nextS = customStart || startTime;
 const nextC = customCutoff || cutoffTime;
 setIsUpdating(true);
 try {
 const res = await updateMealScheduleAction(pgId, nextS, nextC);
 if (res && "error" in res && res.error) {
 showToast(`Failed: ${res.error}`);
 } else {
 showToast(`Saved custom ${isDinner ? "Dinner" : "Lunch"} timing: ${formatDisplayTime(nextS)} – ${formatDisplayTime(nextC)}`);
 router.refresh();
 }
 } finally {
 setIsUpdating(false);
 }
 }}
 className="w-full py-2 rounded-[12px] bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
 >
 {isUpdating ? "Saving..." : "Save Custom Poll Timing"}
 </button>
 </div>

 <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
 <div className="space-y-1.5">
 <span className="text-[11px] font-semibold text-[#64748B]">Quick Start Presets</span>
 <div className="flex items-center gap-1.5 flex-wrap">
 {(isDinner ? ["15:00", "16:00", "16:30", "17:00"] : ["06:00", "06:30", "07:00", "07:30", "08:00"]).map((timeStr) => (
 <button
 key={timeStr}
 type="button"
 onClick={() => handleChangeStartTime(timeStr)}
 disabled={isUpdating || startTime === timeStr}
 className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition cursor-pointer tabular-nums ${
 startTime === timeStr
 ? "bg-[#4F46E5] text-white"
 : "bg-[#F1F4F9] text-slate-700 hover:bg-slate-200"
 }`}
 >
 {timeStr}
 </button>
 ))}
 </div>
 </div>

 <div className="space-y-1.5">
 <span className="text-[11px] font-semibold text-[#64748B]">Quick Cut-off Presets</span>
 <div className="flex items-center gap-1.5 flex-wrap">
 {(isDinner ? ["18:30", "19:00", "19:30", "20:00"] : ["09:30", "10:00", "10:30", "11:00"]).map((timeStr) => (
 <button
 key={timeStr}
 type="button"
 onClick={() => handleChangeCutoff(timeStr)}
 disabled={isUpdating || cutoffTime === timeStr}
 className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition cursor-pointer tabular-nums ${
 cutoffTime === timeStr
 ? "bg-[#B45309] text-white"
 : "bg-[#F1F4F9] text-slate-700 hover:bg-slate-200"
 }`}
 >
 {timeStr}
 </button>
 ))}
 </div>
 </div>
 </div>
 </div>
 )}
 </div>

 {/* 3 HEADCOUNT SECTIONS / TABS */}
 <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
 <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl border border-slate-200/80">
 <button
 type="button"
 onClick={() => setActiveTab("yes")}
 className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
 activeTab === "yes"
 ? "bg-white text-emerald-700 shadow-xs"
 : "text-slate-500 hover:text-slate-900"
 }`}
 >
 <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
 <span>YES ({summary.totalYes})</span>
 </button>

 <button
 type="button"
 onClick={() => setActiveTab("no")}
 className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
 activeTab === "no"
 ? "bg-white text-rose-700 shadow-xs"
 : "text-slate-500 hover:text-slate-900"
 }`}
 >
 <XCircle className="w-3.5 h-3.5 text-rose-600" />
 <span>NO ({summary.totalNo})</span>
 </button>

 <button
 type="button"
 onClick={() => setActiveTab("not_answered")}
 className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
 activeTab === "not_answered"
 ? "bg-white text-amber-700 shadow-xs"
 : "text-slate-500 hover:text-slate-900"
 }`}
 >
 <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
 <span>NOT ANSWERED ({summary.totalNotAnswered})</span>
 </button>
 </div>

 {/* TENANT LIST CARDS */}
 <div className="space-y-1.5 max-h-[320px] overflow-y-auto phone-scroll pr-0.5">
 {currentTabList.length === 0 ? (
 <div className="text-center py-6 text-slate-400 text-xs">
 Koi bhi tenant is category me nahi hai.
 </div>
 ) : (
 currentTabList.map((tenant) => (
 <div
 key={tenant.tenantId}
 className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
 >
 <div className="min-w-0 flex-1">
 <div className="flex items-center gap-1.5">
 <span className="font-extrabold text-xs text-slate-900 truncate">
 {tenant.fullName}
 </span>
 <span className="text-[10px] text-slate-500 font-bold">
 {tenant.roomNumber} {tenant.bedName}
 </span>
 </div>
 {tenant.phone && (
 <div className="text-[10.5px] text-slate-400 mt-0.5 flex items-center gap-1 font-mono">
 <Phone className="w-3 h-3 text-slate-400" />
 <span>{tenant.phone}</span>
 </div>
 )}
 </div>

 <div className="shrink-0 text-right">
 <span
 className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-extrabold ${
 tenant.vote === "yes"
 ? "bg-emerald-100 text-emerald-800"
 : tenant.vote === "no"
 ? "bg-rose-100 text-rose-800"
 : "bg-amber-100 text-amber-800"
 }`}
 >
 {tenant.vote === "yes" ? (
 <>
 <CheckCircle2 className="w-3 h-3 text-emerald-600" />
 <span>Eating Lunch</span>
 </>
 ) : tenant.vote === "no" ? (
 <>
 <XCircle className="w-3 h-3 text-rose-600" />
 <span>Not Eating</span>
 </>
 ) : (
 <>
 <AlertCircle className="w-3 h-3 text-amber-600" />
 <span>No Response (Default NO)</span>
 </>
 )}
 </span>
 </div>
 </div>
 ))
 )}
 </div>
 </div>
 </div>
 ) : (
 /* ===================== VIEW 2: DATE-WISE MEAL POLL HISTORY ===================== */
 <div className="space-y-3">
 <div className="flex items-center justify-between">
 <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
 <Calendar className="w-4 h-4 text-indigo-600" />
 <span>Past Daily Poll Records (Tap any date to inspect)</span>
 </h3>
 <span className="text-[10px] text-slate-400 font-bold">
 Total {history.length} Days Recorded
 </span>
 </div>

 {history.length === 0 ? (
 <div className="p-8 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-slate-100">
 Abhi tak koi purana poll history record nahi mila.
 </div>
 ) : (
 <div className="space-y-2.5">
 {history.map((record) => {
 const isExpanded = expandedHistoryId === record.id;
 const formattedDate = new Date(record.pollDate + "T12:00:00Z").toLocaleDateString(
 "en-IN",
 {
 weekday: "short",
 day: "2-digit",
 month: "short",
 year: "numeric",
 }
 );

 const listToDisplay =
 historySubTab === "yes"
 ? record.yesList
 : historySubTab === "no"
 ? record.noList
 : record.notAnsweredList;

 return (
 <div
 key={record.id}
 className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs transition"
 >
 {/* ACCORDION HEADER (COMPACT PREVIEW) */}
 <div
 onClick={() =>
 setExpandedHistoryId(isExpanded ? null : record.id)
 }
 className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 transition"
 >
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-xs shrink-0">
 <Calendar className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <div className="text-xs sm:text-sm font-black text-slate-900 truncate">
 {formattedDate}
 </div>
 <div className="text-[10.5px] text-slate-400 flex items-center gap-1.5 flex-wrap">
 <span>Schedule: {record.startTime} AM - {record.cutoffTime} AM</span>
 <span>•</span>
 <span>{record.totalTenants} Residents</span>
 </div>
 </div>
 </div>

 {/* QUICK METRICS CHIPS */}
 <div className="flex items-center gap-1.5 shrink-0">
 <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 font-extrabold text-[10.5px] border border-emerald-200">
 🍽️ {record.totalYes} Plates
 </span>
 <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-lg bg-rose-50 text-rose-700 font-bold text-[10px]">
 ❌ {record.totalNo} No
 </span>
 <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
 {isExpanded ? (
 <ChevronUp className="w-3.5 h-3.5" />
 ) : (
 <ChevronDown className="w-3.5 h-3.5" />
 )}
 </div>
 </div>
 </div>

 {/* EXPANDED FULL BREAKDOWN */}
 {isExpanded && (
 <div className="p-3.5 border-t border-slate-100 bg-slate-50/50 space-y-3 animate-in fade-in">
 {/* 3 TABS FOR THIS HISTORICAL DATE */}
 <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
 <button
 type="button"
 onClick={() => setHistorySubTab("yes")}
 className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-black transition flex items-center justify-center gap-1 ${
 historySubTab === "yes"
 ? "bg-white text-emerald-700 shadow-2xs"
 : "text-slate-500"
 }`}
 >
 <CheckCircle2 className="w-3 h-3 text-emerald-600" />
 <span>YES ({record.totalYes})</span>
 </button>

 <button
 type="button"
 onClick={() => setHistorySubTab("no")}
 className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-black transition flex items-center justify-center gap-1 ${
 historySubTab === "no"
 ? "bg-white text-rose-700 shadow-2xs"
 : "text-slate-500"
 }`}
 >
 <XCircle className="w-3 h-3 text-rose-600" />
 <span>NO ({record.totalNo})</span>
 </button>

 <button
 type="button"
 onClick={() => setHistorySubTab("not_answered")}
 className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-black transition flex items-center justify-center gap-1 ${
 historySubTab === "not_answered"
 ? "bg-white text-amber-700 shadow-2xs"
 : "text-slate-500"
 }`}
 >
 <AlertCircle className="w-3 h-3 text-amber-600" />
 <span>Unanswered ({record.totalNotAnswered})</span>
 </button>
 </div>

 {/* LIST OF TENANTS FOR THIS TAB */}
 <div className="space-y-1.5 max-h-[240px] overflow-y-auto phone-scroll pr-0.5">
 {listToDisplay.length === 0 ? (
 <div className="text-center py-4 text-slate-400 text-xs">
 Koi bhi tenant is category me nahi tha.
 </div>
 ) : (
 listToDisplay.map((t) => (
 <div
 key={t.tenantId}
 className="p-2.5 rounded-xl bg-white border border-slate-200/80 flex items-center justify-between gap-2"
 >
 <div className="min-w-0">
 <div className="flex items-center gap-1.5">
 <span className="font-extrabold text-xs text-slate-900 truncate">
 {t.fullName}
 </span>
 <span className="text-[10px] text-slate-400 font-bold">
 {t.roomNumber} {t.bedName}
 </span>
 </div>
 {t.phone && (
 <div className="text-[10px] text-slate-400 font-mono mt-0.5">
 {t.phone}
 </div>
 )}
 </div>

 <div className="shrink-0 text-right">
 <span
 className={`inline-block px-2 py-0.5 rounded-md text-[9.5px] font-extrabold ${
 t.vote === "yes"
 ? "bg-emerald-50 text-emerald-700"
 : t.vote === "no"
 ? "bg-rose-50 text-rose-700"
 : "bg-amber-50 text-amber-700"
 }`}
 >
 {t.vote === "yes"
 ? "Confirmed Eating"
 : t.vote === "no"
 ? "Skipped"
 : "Defaulted to NO"}
 </span>
 </div>
 </div>
 ))
 )}
 </div>
 </div>
 )}
 </div>
 );
 })}
 </div>
 )}
 </div>
 )}
 </div>
 );
}
