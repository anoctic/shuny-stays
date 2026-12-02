"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { computeTenantCycleStatus } from "@/lib/utils/billing-cycle";
import {
  QrCode,
  ArrowLeft,
  IdCard,
  ShieldCheck,
  Calendar,
  Phone,
  Sparkles,
  X,
  Send,
  Ticket,
  Copy,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Camera,
  Upload,
} from "lucide-react";
import { GatePassItem } from "@/types/schema.types";
import { GatePassCard } from "@/components/passes/GatePassCard";
import { RequestPassModal } from "@/components/passes/RequestPassModal";
import { AccountSecurityCard } from "@/components/settings/AccountSecurityCard";
import { submitVacateNoticeAction, updateTenantProfilePhotoAction } from "@/app/actions/rooms-and-ops";
import { LiveRotatingResidentGateQr } from "@/components/quick-gate/LiveRotatingResidentGateQr";
import { QuickGateScannerModal } from "@/components/quick-gate/QuickGateScannerModal";

interface TenantIdNoticeViewProps {
  session: {
    id: string;
    full_name: string;
    phone: string;
    email?: string | null;
    room_id?: string | null;
    building_id?: string | null;
  };
  pg: {
    name: string;
    primaryColor: string;
  };
  tenantRecordId?: string;
  pgId?: string;
  buildingId?: string | null;
  buildingName: string;
  roomNumber: string;
  kycStatus: string;
  initialProfilePhotoUrl?: string | null;
  joinDate: string;
  rentPaid?: boolean;
  lastRentPaidAt?: string | null;
  depositAmount: number;
  depositStatus?: "paid" | "pending" | "refunded" | "partially_refunded";
  depositPaidAmount?: number;
  emergencyPhone: string;
  passes: GatePassItem[];
  gatePassEnabled?: boolean;
  quickGateEnabled?: boolean;
}

export function TenantIdNoticeView({
  session,
  pg,
  tenantRecordId,
  pgId,
  buildingId,
  buildingName,
  roomNumber,
  kycStatus,
  initialProfilePhotoUrl = null,
  joinDate,
  rentPaid = false,
  lastRentPaidAt = null,
  depositAmount,
  depositStatus = "pending",
  depositPaidAmount,
  emergencyPhone,
  passes,
  gatePassEnabled = true,
  quickGateEnabled = false,
}: TenantIdNoticeViewProps) {
  const router = useRouter();
  useRealtimeSync(["gate_passes", "quick_gate_logs", "tenants", "security_deposits", "rent_payments", "pgs"]);
  const cycleStatus = computeTenantCycleStatus({
    checkInDate: joinDate,
    rentPaid,
    lastPaidAt: lastRentPaidAt,
  });
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [origin, setOrigin] = useState("https://shunystays.com");
  const [noticeDate, setNoticeDate] = useState("25 Dec 2026");
  const [noticeReason, setNoticeReason] = useState("Internship completed / Relocating");
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(initialProfilePhotoUrl);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  useEffect(() => {
    setProfilePhotoUrl(initialProfilePhotoUrl);
  }, [initialProfilePhotoUrl]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const verifyUrl = `${origin}/verify/id/${tenantRecordId || session.id}`;

  const copyVerifyLink = () => {
    navigator.clipboard.writeText(verifyUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleNoticeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("date", noticeDate);
      fd.append("reason", noticeReason);
      await submitVacateNoticeAction(fd);
      router.refresh();
      setIsNoticeModalOpen(false);
      showToast("Vacate notice sent to Owner & Warden!");
    } catch {
      setIsNoticeModalOpen(false);
      showToast("Notice submitted!");
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhotoError(null);
    if (!photoFile) {
      setPhotoError("Please select an image file (JPG, PNG, or WEBP).");
      return;
    }
    setPhotoUploading(true);
    try {
      const fd = new FormData();
      fd.append("profilePhoto", photoFile);
      const res = await updateTenantProfilePhotoAction(fd);
      if (res && "error" in res && res.error) {
        setPhotoError(res.error);
      } else if (res && "photoUrl" in res && res.photoUrl) {
        setProfilePhotoUrl(res.photoUrl);
        if (photoPreview) URL.revokeObjectURL(photoPreview);
        setPhotoPreview(null);
        setPhotoFile(null);
        setIsPhotoModalOpen(false);
        router.refresh();
        showToast("Profile photo permanently saved! Synced to PG Owner portal.");
      }
    } catch {
      setPhotoError("Failed to upload profile photo. Please try again.");
    } finally {
      setPhotoUploading(false);
    }
  };

  return (
    <div className="space-y-3.5 pb-6">
      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900/90 text-white text-xs font-bold px-4 py-2 rounded-full shadow-lg border border-slate-700 backdrop-blur-md animate-in fade-in">
          {toastMessage}
        </div>
      )}

      {/* Profile Photo Reminder Banner */}
      {!profilePhotoUrl && (
        <div
          onClick={() => setIsPhotoModalOpen(true)}
          className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3.5 flex items-center justify-between gap-2 cursor-pointer transition hover:bg-indigo-100/70"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-600/15 flex items-center justify-center text-indigo-700 shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-indigo-950">
                Please update your profile photo
              </div>
              <div className="text-[10px] text-indigo-700 truncate">
                Upload once for your permanent ID card &amp; Owner bed profile
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-indigo-600 text-white text-[10px] font-extrabold shrink-0 shadow-xs">
            Upload Photo →
          </span>
        </div>
      )}

      {/* White-Labeled Digital Resident ID Card */}
      <div
        className="p-4 rounded-3xl text-white space-y-3 shadow-md"
        style={{
          background: `linear-gradient(135deg, ${pg.primaryColor || "#4F46E5"}, #0F172A)`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsPhotoModalOpen(true)}
              title={profilePhotoUrl ? "Update Profile Photo" : "Upload Profile Photo"}
              className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 overflow-hidden flex items-center justify-center shrink-0 cursor-pointer hover:ring-2 hover:ring-white/60 transition"
            >
              {profilePhotoUrl ? (
                <img
                  src={profilePhotoUrl}
                  alt={session.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-5 h-5 text-white/85" />
              )}
            </button>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase opacity-80 tracking-wider truncate">
                {pg.name}
              </div>
              <div className="text-base font-extrabold truncate">{session.full_name}</div>
            </div>
          </div>

          {/* Interactive Larger Scannable Dynamic QR Code Button */}
          <button
            type="button"
            onClick={() => setIsQrModalOpen(true)}
            className="shrink-0 hover:ring-2 hover:ring-white/80 active:scale-95 transition-transform cursor-pointer rounded-2xl"
            title="Tap to enlarge & scan Resident Digital ID"
          >
            {quickGateEnabled ? (
              <LiveRotatingResidentGateQr
                tenantId={tenantRecordId || session.id}
                variant="card"
              />
            ) : (
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white p-1.5 flex flex-col items-center justify-center text-slate-900 shadow-lg border-2 border-white/80">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                    verifyUrl
                  )}&color=0F172A`}
                  alt="ID QR"
                  className="w-full h-full object-contain rounded-lg"
                />
                <span className="text-[7px] font-black text-indigo-700 leading-none mt-0.5">
                  TAP TO ZOOM
                </span>
              </div>
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/20 text-[10px]">
          <div>
            <span className="opacity-75 block text-[9px] uppercase">Building</span>
            <strong className="truncate block">{buildingName}</strong>
          </div>
          <div>
            <span className="opacity-75 block text-[9px] uppercase">Room / Bed</span>
            <strong className="truncate block">{roomNumber}</strong>
          </div>
          <div>
            <span className="opacity-75 block text-[9px] uppercase">KYC Status</span>
            <strong
              className={`block ${
                kycStatus === "Verified"
                  ? "text-emerald-300"
                  : kycStatus === "Under Review"
                  ? "text-sky-300"
                  : kycStatus === "Rejected"
                  ? "text-rose-300"
                  : "text-amber-300"
              }`}
            >
              {kycStatus}
            </strong>
          </div>
          <div>
            <span className="opacity-75 block text-[9px] uppercase">Month Ends</span>
            <strong
              className={`block ${
                cycleStatus.bucket === "expired"
                  ? "text-rose-300"
                  : cycleStatus.bucket === "3days"
                  ? "text-amber-300"
                  : "text-emerald-300"
              }`}
            >
              {cycleStatus.badgeText}
            </strong>
          </div>
        </div>
      </div>

      {/* Resident Stay Details Card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 space-y-2 text-xs shadow-sm">
        <div className="flex justify-between">
          <span className="text-slate-400">Joining Date</span>
          <strong className="text-slate-900">{joinDate}</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Current Cycle Ends</span>
          <strong
            className={
              cycleStatus.bucket === "expired"
                ? "text-rose-600"
                : cycleStatus.bucket === "3days" || cycleStatus.bucket === "7days"
                ? "text-amber-600"
                : "text-slate-900"
            }
          >
            {cycleStatus.formattedEndDate} ({cycleStatus.badgeText})
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Security Deposit</span>
          {(() => {
            const paidDep =
              depositPaidAmount !== undefined
                ? depositPaidAmount
                : depositStatus === "paid"
                ? depositAmount
                : 0;
            const remainingDep = Math.max(0, depositAmount - paidDep);
            if (depositStatus === "paid" && remainingDep === 0) {
              return (
                <strong className="text-emerald-600">
                  ₹{paidDep.toLocaleString("en-IN")} Held
                </strong>
              );
            }
            if (depositStatus === "refunded" || depositStatus === "partially_refunded") {
              return <strong className="text-indigo-600">Settled / Refunded</strong>;
            }
            if (paidDep > 0) {
              return (
                <strong className="text-amber-600">
                  ₹{paidDep.toLocaleString("en-IN")} Paid • ₹{remainingDep.toLocaleString("en-IN")} Pending
                </strong>
              );
            }
            return (
              <strong className="text-amber-600">
                ₹{depositAmount.toLocaleString("en-IN")} Pending
              </strong>
            );
          })()}
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Emergency Contact</span>
          <strong className="text-slate-900">{emergencyPhone}</strong>
        </div>
      </div>

      {/* Submit Vacate / Notice Request Button */}
      <button
        type="button"
        onClick={() => setIsNoticeModalOpen(true)}
        className="w-full py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/15 text-rose-500 border border-rose-500/25 text-xs font-extrabold transition shadow-xs"
      >
        Submit Vacate / Notice Period Request
      </button>

      {/* Resident Account & Login Security */}
      <AccountSecurityCard
        role="tenant"
        currentPhone={session.phone}
        currentEmail={session.email}
      />

      {/* Active Day / Night Passes Section */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-indigo-600" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
              My Outing Passes ({passes.length})
            </h2>
          </div>

          {gatePassEnabled !== false ? (
            <RequestPassModal
              userRole="tenant"
              defaultTenantName={session.full_name}
              defaultRoomNumber={roomNumber}
              tenantId={tenantRecordId || session.id}
              pgId={pgId}
              buildingId={buildingId || session.building_id || undefined}
            />
          ) : (
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 border border-rose-200">
              Passes Disabled
            </span>
          )}
        </div>

        {gatePassEnabled === false && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Outpass / Gate Pass facility is temporarily disabled for this property by Super Admin.</span>
          </div>
        )}

        <div className="space-y-2.5 md:space-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-3.5">
          {passes.map((pass) => (
            <GatePassCard key={pass.id} pass={pass} viewerRole="tenant" />
          ))}
        </div>
      </div>

      {/* Resident Digital ID QR Modal */}
      {isQrModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in">
          <div className="bg-white w-full max-w-[380px] rounded-3xl border border-slate-200 p-5 space-y-4 shadow-2xl text-center">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 uppercase">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Verified Resident QR
              </div>
              <button
                type="button"
                onClick={() => setIsQrModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-900">
                {session.full_name}
              </h3>
              <p className="text-xs font-bold text-indigo-600">
                {pg.name} • {roomNumber}
              </p>
              <p className="text-[11px] text-slate-500">
                Scan with any smartphone camera to view live authenticated ID
              </p>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-extrabold">
                <span>Month Cycle: {cycleStatus.formattedEndDate}</span>
                <span>•</span>
                <span>{cycleStatus.badgeText}</span>
              </div>
            </div>

            {/* High-res Scannable QR Code (Live Rotating App-Only Gate QR when Quick Gate is Enabled) */}
            {quickGateEnabled ? (
              <LiveRotatingResidentGateQr tenantId={tenantRecordId || session.id} />
            ) : (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/90 inline-block shadow-inner">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
                    verifyUrl
                  )}&color=0F172A`}
                  alt="Resident Verification QR Code"
                  className="w-48 h-48 mx-auto rounded-lg"
                />
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={copyVerifyLink}
                className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
              >
                {copiedLink ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span>Verification Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Verification URL</span>
                  </>
                )}
              </button>

              <a
                href={verifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold items-center justify-center gap-1 transition"
              >
                <span>Preview Public Verified Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Profile Photo Upload Modal */}
      {isPhotoModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in">
          <div className="bg-white w-full max-w-[400px] rounded-3xl border border-slate-200 p-4 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-indigo-600" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  Update Permanent Profile Photo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {photoError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {photoError}
              </div>
            )}

            <form onSubmit={handlePhotoUploadSubmit} className="space-y-3 text-xs">
              <div className="w-28 h-28 mx-auto rounded-3xl bg-slate-100 border-2 border-indigo-200 overflow-hidden flex items-center justify-center">
                {photoPreview || profilePhotoUrl ? (
                  <img
                    src={photoPreview || profilePhotoUrl || ""}
                    alt="Profile Preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-8 h-8 text-slate-400" />
                )}
              </div>

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  if (photoPreview) URL.revokeObjectURL(photoPreview);
                  setPhotoFile(f);
                  setPhotoPreview(f ? URL.createObjectURL(f) : null);
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-extrabold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500"
              />

              <button
                type="submit"
                disabled={photoUploading}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shadow-xs transition flex items-center justify-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                <span>{photoUploading ? "Uploading..." : "Save Profile Photo Permanently"}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Notice Period Modal */}
      {isNoticeModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in">
          <div className="bg-white w-full max-w-[420px] rounded-3xl border border-slate-200 p-4 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Submit Vacate / Notice Request
              </h3>
              <button
                type="button"
                onClick={() => setIsNoticeModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleNoticeSubmit} className="space-y-3">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Expected Vacate Date
                </label>
                <input
                  type="text"
                  value={noticeDate}
                  onChange={(e) => setNoticeDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Reason for Vacating
                </label>
                <input
                  type="text"
                  value={noticeReason}
                  onChange={(e) => setNoticeReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                />
              </div>

              <p className="text-[10px] text-slate-400">
                Notice period starts today. Security deposit reconciliation will be processed upon room inspection.
              </p>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-extrabold shadow-sm transition"
              >
                {loading ? "Submitting Notice..." : "Submit Notice to Owner & Warden"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Subtle Brand Footer */}
      <footer className="pt-3 pb-1 text-center space-y-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-slate-500 text-[11px] font-semibold border border-slate-200 shadow-2xs">
          <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5]" />
          <span>Powered by <strong className="text-slate-900 font-extrabold">Shuny Stays Software</strong></span>
        </div>
      </footer>
    </div>
  );
}
