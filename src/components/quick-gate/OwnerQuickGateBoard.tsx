"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import {
  Camera,
  QrCode,
  Clock,
  Users,
  AlertTriangle,
  Phone,
  MapPin,
  LogIn,
  CheckCircle2,
  Settings,
  X,
  Image as ImageIcon,
} from "lucide-react";
import { QuickGateLog, QuickGatePgConfig, UserRole } from "@/types/schema.types";
import { QuickGateScannerModal } from "./QuickGateScannerModal";
import { GateKioskAndPosterModal } from "./GateKioskAndPosterModal";
import { submitQuickGateMoveAction } from "@/app/actions/quick-gate";

interface OwnerQuickGateBoardProps {
  config: QuickGatePgConfig | null;
  activeOut: QuickGateLog[];
  todayLogs: QuickGateLog[];
  viewerRole: UserRole;
}

function formatTime(iso: string | null | undefined): string {
  if (!iso) return "--:--";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "--:--";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

function formatDuration(outIso: string, inIso?: string | null): string {
  const start = new Date(outIso).getTime();
  const end = inIso ? new Date(inIso).getTime() : Date.now();
  const mins = Math.max(1, Math.round((end - start) / 60000));
  if (mins >= 60) return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  return `${mins}m`;
}

export function OwnerQuickGateBoard({
  config,
  activeOut,
  todayLogs,
  viewerRole,
}: OwnerQuickGateBoardProps) {
  const router = useRouter();
  useRealtimeSync(["quick_gate_logs", "pgs"]);

  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [kioskModalTab, setKioskModalTab] = useState<"kiosk" | "poster" | "settings" | null>(
    null
  );
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  if (!config || !config.enabled) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-black text-slate-800">
            Quick Gate Register (Short Outing In/Out) — Disabled
          </h3>
          <p className="text-[11px] text-slate-500">
            Contact Super Admin to activate the App-Locked Quick Gate Scanner &amp; Kiosk feature
            for this PG.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 text-[10px] font-black shrink-0">
          OFF
        </span>
      </div>
    );
  }

  const canEditSettings = viewerRole === "owner" || viewerRole === "super_admin";
  const overdueCount = activeOut.filter((l) => l.is_overdue).length;

  const handleManualMarkIn = async (log: QuickGateLog) => {
    setMarkingId(log.id);
    try {
      const fd = new FormData();
      fd.append("manualTenantId", log.tenant_id);
      fd.append("actionType", "in");
      const res = await submitQuickGateMoveAction(fd);
      if (res?.error) {
        showToast(`Error: ${res.error}`);
      } else {
        showToast(`${log.tenant_name} marked IN manually.`);
        router.refresh();
      }
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[110] bg-slate-950 text-white text-xs font-bold px-4 py-2 rounded-full shadow-xl">
          {toast}
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-black text-slate-900">
              Quick Gate Register (Short In/Out)
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
              LIVE SYNC
            </span>
            {overdueCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700 border border-rose-200 animate-pulse">
                {overdueCount} OVERDUE
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Mode: <strong className="text-slate-700 uppercase">{config.mode.replace("_", " ")}</strong> •{" "}
            Curfew:{" "}
            <strong className="text-slate-700">
              {config.curfewTime ? `${config.curfewTime} IST` : "No Curfew Set"}
            </strong>{" "}
            • Photo Verification: <strong>{config.requirePhoto ? "Mandatory" : "Optional"}</strong>
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsScannerOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md shadow-indigo-600/20 active:scale-95 transition"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Scan Resident ID</span>
          </button>

          <button
            type="button"
            onClick={() => setKioskModalTab("kiosk")}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-1.5 transition"
          >
            <QrCode className="w-3.5 h-3.5 text-emerald-400" />
            <span>Live Kiosk QR</span>
          </button>

          <button
            type="button"
            onClick={() => setKioskModalTab("settings")}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black flex items-center gap-1.5 transition"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Curfew &amp; Poster</span>
          </button>
        </div>
      </div>

      {/* Currently Outside Grid */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-amber-600" />
          Currently Outside ({activeOut.length})
        </h3>

        {activeOut.length === 0 ? (
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/70 text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>All residents are currently inside the PG! Zero active short outings.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeOut.map((log) => (
              <div
                key={log.id}
                className={`p-3.5 rounded-2xl border space-y-2.5 ${
                  log.is_overdue
                    ? "bg-rose-50/70 border-rose-300 ring-1 ring-rose-300/60"
                    : "bg-amber-50/50 border-amber-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {log.out_photo_url ? (
                      <button
                        type="button"
                        onClick={() => setPreviewPhotoUrl(log.out_photo_url!)}
                        className="relative group shrink-0"
                        title="View Live Exit Photo"
                      >
                        <img
                          src={log.out_photo_url}
                          alt={log.tenant_name || "Resident"}
                          className="w-11 h-11 rounded-xl object-cover border-2 border-white shadow-xs"
                        />
                        <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-slate-900 text-white flex items-center justify-center">
                          <ImageIcon className="w-2.5 h-2.5" />
                        </span>
                      </button>
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-amber-200 text-amber-900 font-black text-xs flex items-center justify-center shrink-0">
                        {(log.tenant_name || "R").slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-slate-900 truncate">
                        {log.tenant_name}
                      </h4>
                      <p className="text-[10.5px] text-slate-600 truncate">
                        Room {log.room_number} • {log.building_name}
                      </p>
                      <span className="inline-block text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 mt-0.5">
                        {log.reason_category}
                        {log.reason_note ? `: ${log.reason_note}` : ""}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-black shrink-0 ${
                      log.is_overdue
                        ? "bg-rose-600 text-white"
                        : "bg-amber-200/80 text-amber-950"
                    }`}
                  >
                    {formatDuration(log.out_at)}
                  </span>
                </div>

                {log.is_overdue && log.overdue_reason && (
                  <div className="text-[10px] font-black text-rose-700 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>{log.overdue_reason}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-[10.5px] text-slate-600 pt-1 border-t border-slate-200/60">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Out: <strong>{formatTime(log.out_at)}</strong>
                  </span>
                  {log.out_distance_m != null && (
                    <span className="flex items-center gap-0.5 text-sky-700 font-bold">
                      <MapPin className="w-3 h-3" /> {log.out_distance_m}m
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pt-0.5">
                  {log.tenant_phone && (
                    <a
                      href={`tel:${log.tenant_phone}`}
                      className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[10.5px] font-bold flex items-center gap-1 hover:bg-slate-50"
                    >
                      <Phone className="w-3 h-3" /> Call
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={markingId === log.id}
                    onClick={() => handleManualMarkIn(log)}
                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black flex items-center justify-center gap-1 transition disabled:opacity-50"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>{markingId === log.id ? "Marking..." : "Manual Mark IN"}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Today's Complete Register */}
      {todayLogs.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
            Today&apos;s Movement Register ({todayLogs.length})
          </h3>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {todayLogs.map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex -space-x-2 shrink-0">
                    {log.out_photo_url && (
                      <button
                        type="button"
                        onClick={() => setPreviewPhotoUrl(log.out_photo_url!)}
                        title="Exit Live Photo"
                      >
                        <img
                          src={log.out_photo_url}
                          alt="Exit"
                          className="w-7 h-7 rounded-lg object-cover border border-white shadow-2xs"
                        />
                      </button>
                    )}
                    {log.in_photo_url && (
                      <button
                        type="button"
                        onClick={() => setPreviewPhotoUrl(log.in_photo_url!)}
                        title="Return Live Photo"
                      >
                        <img
                          src={log.in_photo_url}
                          alt="Return"
                          className="w-7 h-7 rounded-lg object-cover border border-emerald-400 shadow-2xs"
                        />
                      </button>
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="font-black text-slate-900">{log.tenant_name}</span>{" "}
                    <span className="text-slate-500">
                      (Rm {log.room_number}) •{" "}
                      <span className="capitalize font-semibold">{log.reason_category}</span>
                    </span>
                    <div className="text-[10px] text-slate-500">
                      Out: <strong>{formatTime(log.out_at)}</strong> → In:{" "}
                      <strong>{log.in_at ? formatTime(log.in_at) : "Still Outside"}</strong>
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-black shrink-0 ${
                    log.status === "returned"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-amber-100 text-amber-900 border border-amber-200"
                  }`}
                >
                  {log.status === "returned"
                    ? `Returned (${formatDuration(log.out_at, log.in_at)})`
                    : "OUT"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <QuickGateScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        viewerRole={viewerRole}
        onSuccess={(m) => showToast(m)}
      />

      {kioskModalTab && (
        <GateKioskAndPosterModal
          isOpen={true}
          onClose={() => setKioskModalTab(null)}
          config={config}
          currentlyOutsideCount={activeOut.length}
          canEditSettings={canEditSettings}
          initialTab={kioskModalTab}
        />
      )}

      {previewPhotoUrl && (
        <div
          onClick={() => setPreviewPhotoUrl(null)}
          className="fixed inset-0 z-[120] bg-slate-950/85 flex items-center justify-center p-4"
        >
          <div className="relative max-w-sm w-full bg-white rounded-3xl overflow-hidden shadow-2xl">
            <img src={previewPhotoUrl} alt="Gate Proof" className="w-full h-auto object-cover" />
            <button
              type="button"
              onClick={() => setPreviewPhotoUrl(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-950/75 text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
