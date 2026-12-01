"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import {
  Camera,
  X,
  ShieldCheck,
  Clock,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  LogOut,
  LogIn,
  RotateCcw,
  Sparkles,
  RefreshCw,
  UserCheck,
  History,
} from "lucide-react";
import {
  submitQuickGateMoveAction,
  verifyAppGateQrAction,
} from "@/app/actions/quick-gate";
import { QuickGateLog, QuickGatePgConfig, UserRole } from "@/types/schema.types";

interface VerifiedScanState {
  verifiedTicket: string;
  method: "kiosk_qr" | "poster_qr" | "warden_id_scan";
  distanceM: number | null;
  tenant: {
    id: string;
    pgId: string;
    buildingId: string | null;
    fullName: string;
    phone: string | null;
    photoUrl: string | null;
    roomNumber: string;
    bedLabel: string;
    buildingName: string;
  };
  pgConfig: QuickGatePgConfig;
  activeOutLog: QuickGateLog | null;
  todayHistory: QuickGateLog[];
}

interface QuickGateScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  viewerRole: UserRole;
  onSuccess?: (message: string) => void;
}

const REASON_OPTIONS = [
  { id: "market", label: "Market / Groceries" },
  { id: "food", label: "Food / Chai" },
  { id: "medical", label: "Medical / Pharmacy" },
  { id: "library", label: "Library / Study" },
  { id: "gym", label: "Gym / Walk" },
  { id: "other", label: "Other Quick Work" },
];

const DURATION_OPTIONS = [
  { mins: 30, label: "30 mins" },
  { mins: 60, label: "1 hr" },
  { mins: 120, label: "2 hrs" },
  { mins: 180, label: "3 hrs" },
];

function formatTimeWithSeconds(date: Date): string {
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

function formatShortTime(iso: string | null | undefined): string {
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

function formatDurationLabel(outIso: string, inIso?: string | null): string {
  const start = new Date(outIso).getTime();
  const end = inIso ? new Date(inIso).getTime() : Date.now();
  const mins = Math.max(1, Math.round((end - start) / 60000));
  if (mins >= 60) {
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }
  return `${mins}m`;
}

export function QuickGateScannerModal({
  isOpen,
  onClose,
  viewerRole,
  onSuccess,
}: QuickGateScannerModalProps) {
  const router = useRouter();
  const isTenant = viewerRole === "tenant";

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const handlingScanRef = useRef(false);

  const [step, setStep] = useState<"scanning" | "verifying" | "action" | "done">("scanning");
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [verifiedState, setVerifiedState] = useState<VerifiedScanState | null>(null);

  // Action form state
  const [reasonCategory, setReasonCategory] = useState("market");
  const [reasonNote, setReasonNote] = useState("");
  const [durationMins, setDurationMins] = useState(60);

  // Live Photo Capture state (Mandatory for BOTH Tenant and Warden)
  const [photoFacingMode, setPhotoFacingMode] = useState<"user" | "environment">(
    isTenant ? "user" : "environment"
  );
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);
  const [photoCameraError, setPhotoCameraError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string>("");

  // Live ticking seconds clock
  useEffect(() => {
    if (!isOpen) return;
    const id = setInterval(() => setLiveNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [isOpen]);

  const stopScanStream = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const stopPhotoStream = useCallback(() => {
    if (photoStreamRef.current) {
      photoStreamRef.current.getTracks().forEach((t) => t.stop());
      photoStreamRef.current = null;
    }
  }, []);

  const resetAll = useCallback(() => {
    stopScanStream();
    stopPhotoStream();
    handlingScanRef.current = false;
    setStep("scanning");
    setCameraError(null);
    setScanError(null);
    setVerifiedState(null);
    setReasonCategory("market");
    setReasonNote("");
    setDurationMins(60);
    setCapturedBlob(null);
    setCapturedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPhotoCameraError(null);
    setSubmitting(false);
    setSubmitError(null);
    setDoneMessage("");
  }, [stopPhotoStream, stopScanStream]);

  useEffect(() => {
    if (!isOpen) {
      resetAll();
    }
  }, [isOpen, resetAll]);

  const getGpsSnapshot = (): Promise<{
    lat: number | null;
    lng: number | null;
    accuracy: number | null;
  }> => {
    return new Promise((resolve) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        resolve({ lat: null, lng: null, accuracy: null });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          }),
        () => resolve({ lat: null, lng: null, accuracy: null }),
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 10000 }
      );
    });
  };

  const handleDecodedQr = useCallback(
    async (rawQr: string) => {
      if (handlingScanRef.current) return;
      handlingScanRef.current = true;
      stopScanStream();
      setStep("verifying");
      setScanError(null);

      try {
        const gps = isTenant
          ? await getGpsSnapshot()
          : { lat: null, lng: null, accuracy: null };

        const res = await verifyAppGateQrAction({
          rawQr,
          lat: gps.lat,
          lng: gps.lng,
          accuracy: gps.accuracy,
        });

        if (res?.error || !res?.success || !res.verifiedTicket || !res.tenant || !res.pgConfig) {
          setScanError(res?.error || "QR verification failed.");
          setStep("scanning");
          handlingScanRef.current = false;
          return;
        }

        setVerifiedState({
          verifiedTicket: res.verifiedTicket,
          method: res.method,
          distanceM: res.distanceM ?? null,
          tenant: res.tenant,
          pgConfig: res.pgConfig,
          activeOutLog: res.activeOutLog || null,
          todayHistory: res.todayHistory || [],
        });
        setPhotoFacingMode(isTenant ? "user" : "environment");
        setStep("action");
      } catch (err: any) {
        setScanError(err?.message || "Failed to verify QR code.");
        setStep("scanning");
        handlingScanRef.current = false;
      }
    },
    [isTenant, stopScanStream]
  );

  // Start Rear Camera for QR Scanning when step === "scanning"
  useEffect(() => {
    if (!isOpen || step !== "scanning" || scanError) return;

    let cancelled = false;
    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError(
            "Camera API unavailable on this browser/connection. Use HTTPS or localhost with camera permissions."
          );
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const scanLoop = () => {
          if (cancelled || handlingScanRef.current) return;
          const video = videoRef.current;
          const canvas = scanCanvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: "dontInvert",
              });
              if (decoded?.data) {
                handleDecodedQr(decoded.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };
        rafRef.current = requestAnimationFrame(scanLoop);
      } catch (err: any) {
        if (!cancelled) {
          setCameraError(
            err?.name === "NotAllowedError"
              ? "Camera permission denied. Please allow camera access in browser settings to scan Gate QR."
              : "Could not access device camera. Ensure camera is connected and allowed."
          );
        }
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      stopScanStream();
    };
  }, [isOpen, step, scanError, handleDecodedQr, stopScanStream]);

  // Start Live Photo Camera inside Action Window (Selfie for Tenant, Resident Snap for Warden)
  useEffect(() => {
    if (!isOpen || step !== "action" || capturedBlob) {
      stopPhotoStream();
      return;
    }

    let cancelled = false;
    const startPhotoCam = async () => {
      setPhotoCameraError(null);
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setPhotoCameraError("Camera unavailable for live photo proof.");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: photoFacingMode },
            width: { ideal: 960 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        photoStreamRef.current = stream;
        if (photoVideoRef.current) {
          photoVideoRef.current.srcObject = stream;
          await photoVideoRef.current.play().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setPhotoCameraError(
            "Unable to open camera for live photo proof. Check camera permission."
          );
        }
      }
    };

    startPhotoCam();
    return () => {
      cancelled = true;
      stopPhotoStream();
    };
  }, [isOpen, step, capturedBlob, photoFacingMode, stopPhotoStream]);

  const handleCapturePhoto = () => {
    const video = photoVideoRef.current;
    if (!video || video.readyState < 2) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (photoFacingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopPhotoStream();
        setCapturedBlob(blob);
        setCapturedPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        setSubmitError(null);
      },
      "image/jpeg",
      0.8
    );
  };

  const handleRetakePhoto = () => {
    setCapturedBlob(null);
    setCapturedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const handleSubmitMove = async () => {
    if (!verifiedState) return;
    setSubmitError(null);

    if (verifiedState.pgConfig.requirePhoto && !capturedBlob) {
      setSubmitError(
        isTenant
          ? "Please capture your live gate selfie first!"
          : "Please capture the resident's live photo at the gate first!"
      );
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("verifiedTicket", verifiedState.verifiedTicket);
      fd.append("actionType", verifiedState.activeOutLog ? "in" : "out");
      fd.append("reasonCategory", reasonCategory);
      fd.append("reasonNote", reasonNote);
      fd.append("durationMins", String(durationMins));
      if (capturedBlob) {
        fd.append("gatePhoto", new File([capturedBlob], `gate-${Date.now()}.jpg`, { type: "image/jpeg" }));
      }

      const res = await submitQuickGateMoveAction(fd);
      if (res?.error) {
        setSubmitError(res.error);
        setSubmitting(false);
        return;
      }

      const msg = res?.message || "Gate movement recorded!";
      setDoneMessage(msg);
      setStep("done");
      router.refresh();
      if (onSuccess) onSuccess(msg);
    } catch (err: any) {
      setSubmitError(err?.message || "Failed to save gate entry.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const isCurrentlyOut = Boolean(verifiedState?.activeOutLog);

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[94vh] flex flex-col border border-slate-200">
        {/* Top Live Header with Live Clock + Seconds */}
        <div className="bg-slate-950 text-white px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-black tracking-wide uppercase text-emerald-300">
                  App Gate Scanner
                </span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 font-bold text-slate-200">
                  {isTenant ? "Resident Mode" : "Warden / Owner Mode"}
                </span>
              </div>
              <div className="text-xs font-mono font-black text-white flex items-center gap-1 mt-0.5">
                <Clock className="w-3 h-3 text-indigo-300" />
                <span>{formatTimeWithSeconds(liveNow)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
            aria-label="Close Gate Scanner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-3.5 flex-1">
          {/* STEP 1: QR CAMERA SCANNER */}
          {step === "scanning" && (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200/80 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-[11px] text-indigo-950 leading-relaxed">
                  <strong className="font-black block">
                    {isTenant
                      ? "Scan Gate Kiosk QR or PG Gate Poster"
                      : "Scan Resident's Live Gate ID QR"}
                  </strong>
                  <span className="text-indigo-700 font-medium">
                    {isTenant
                      ? "External cameras/browsers blocked. Point at the live gate QR inside this app."
                      : "Point camera at resident's rotating Digital ID QR to log Mark OUT or Mark IN."}
                  </span>
                </div>
              </div>

              {scanError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs font-bold">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{scanError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setScanError(null);
                      handlingScanRef.current = false;
                    }}
                    className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center justify-center gap-1.5 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Scan Again</span>
                  </button>
                </div>
              )}

              {!scanError && (
                <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3] border-2 border-slate-800 flex items-center justify-center">
                  {cameraError ? (
                    <div className="p-5 text-center space-y-2 text-white">
                      <Camera className="w-8 h-8 mx-auto text-rose-400" />
                      <p className="text-xs font-bold text-rose-200">{cameraError}</p>
                    </div>
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        className="w-full h-full object-cover"
                      />
                      <canvas ref={scanCanvasRef} className="hidden" />
                      {/* Scan Target Reticle */}
                      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                        <div className="w-48 h-48 rounded-2xl border-2 border-emerald-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] relative">
                          <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-slate-950/80 text-[10px] font-black text-emerald-300 border border-emerald-400/40">
                            Align QR inside frame
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 2: VERIFYING */}
          {step === "verifying" && (
            <div className="py-12 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
              <p className="text-sm font-black text-slate-900">
                Verifying App QR & Location...
              </p>
              <p className="text-xs text-slate-500">
                Checking signature, role permission & PG gate geofence
              </p>
            </div>
          )}

          {/* STEP 3: DIRECT ACTION WINDOW */}
          {step === "action" && verifiedState && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              {/* Resident Identity Card */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {verifiedState.tenant.photoUrl ? (
                    <img
                      src={verifiedState.tenant.photoUrl}
                      alt={verifiedState.tenant.fullName}
                      className="w-12 h-12 rounded-2xl object-cover border border-slate-300 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 font-black text-sm flex items-center justify-center shrink-0">
                      {verifiedState.tenant.fullName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-slate-900 truncate">
                      {verifiedState.tenant.fullName}
                    </h3>
                    <p className="text-[11px] font-semibold text-slate-500 truncate">
                      {verifiedState.tenant.buildingName} • Room {verifiedState.tenant.roomNumber} ({verifiedState.tenant.bedLabel})
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span
                        className={`text-[9.5px] font-black px-2 py-0.5 rounded-full border ${
                          isCurrentlyOut
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        {isCurrentlyOut
                          ? `OUT since ${formatShortTime(verifiedState.activeOutLog?.out_at)}`
                          : "Currently IN PG"}
                      </span>
                      {verifiedState.distanceM !== null && (
                        <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 inline-flex items-center gap-0.5">
                          <MapPin className="w-2.5 h-2.5" />
                          {verifiedState.distanceM}m from Gate
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Today's Mini History ("Aaj Kab-Kab Bahar Gaya") */}
              <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <History className="w-3.5 h-3.5 text-indigo-600" />
                    Today&apos;s Gate Log ({verifiedState.todayHistory.length})
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {verifiedState.pgConfig.curfewTime
                      ? `Curfew: ${verifiedState.pgConfig.curfewTime}`
                      : "No curfew limit"}
                  </span>
                </div>

                {verifiedState.todayHistory.length === 0 ? (
                  <p className="text-[11px] text-slate-400 font-medium">
                    No short outings recorded today yet.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-24 overflow-y-auto pr-1">
                    {verifiedState.todayHistory.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between text-[11px] py-1 px-2 rounded-lg bg-slate-50 border border-slate-100"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              log.status === "out" ? "bg-amber-500" : "bg-emerald-500"
                            }`}
                          />
                          <span className="font-bold text-slate-800 capitalize truncate">
                            {log.reason_category}
                          </span>
                          <span className="text-slate-500">
                            • {formatShortTime(log.out_at)} →{" "}
                            {log.in_at ? formatShortTime(log.in_at) : "Outside"}
                          </span>
                        </div>
                        <span className="font-black text-[10px] text-slate-600 shrink-0 ml-2">
                          {formatDurationLabel(log.out_at, log.in_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* MARK OUT CONTROLS (when Resident is IN) */}
              {!isCurrentlyOut ? (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1.5">
                      Reason for Going Out
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {REASON_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setReasonCategory(opt.id)}
                          className={`py-1.5 px-2 rounded-xl text-[10.5px] font-bold border transition ${
                            reasonCategory === opt.id
                              ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Expected Back In
                      </label>
                      <div className="grid grid-cols-2 gap-1">
                        {DURATION_OPTIONS.map((d) => (
                          <button
                            key={d.mins}
                            type="button"
                            onClick={() => setDurationMins(d.mins)}
                            className={`py-1.5 rounded-lg text-[10px] font-bold border ${
                              durationMins === d.mins
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-slate-50 text-slate-600 border-slate-200"
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Quick Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={reasonNote}
                        onChange={(e) => setReasonNote(e.target.value)}
                        placeholder="e.g. Chemist shop"
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between">
                  <div>
                    <span className="font-black block">Returning from Short Outing</span>
                    <span className="text-[11px] text-emerald-700">
                      Went out at {formatShortTime(verifiedState.activeOutLog?.out_at)} (
                      {verifiedState.activeOutLog?.reason_category})
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-white text-emerald-700 font-black text-xs border border-emerald-200">
                    {verifiedState.activeOutLog
                      ? formatDurationLabel(verifiedState.activeOutLog.out_at)
                      : "--"}
                  </span>
                </div>
              )}

              {/* MANDATORY LIVE PHOTO CAPTURE (Both Tenant Selfie & Warden Snap!) */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-indigo-600" />
                    {isTenant
                      ? "Live Gate Selfie (Required)"
                      : `Click ${verifiedState.tenant.fullName.split(" ")[0]}'s Live Photo (Required)`}
                  </span>
                  {!capturedBlob && (
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoFacingMode((m) => (m === "user" ? "environment" : "user"))
                      }
                      className="text-[10px] font-bold text-indigo-600 hover:underline"
                    >
                      Flip Camera
                    </button>
                  )}
                </div>

                {capturedPreviewUrl ? (
                  <div className="relative rounded-xl overflow-hidden aspect-[16/10] bg-slate-900 border border-emerald-400">
                    <img
                      src={capturedPreviewUrl}
                      alt="Captured Live Proof"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2 inset-x-2 flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Live Photo Ready
                      </span>
                      <button
                        type="button"
                        onClick={handleRetakePhoto}
                        className="px-2.5 py-1 rounded-lg bg-slate-950/80 text-white text-[10px] font-bold flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Retake
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="relative rounded-xl overflow-hidden aspect-[16/10] bg-slate-900 flex items-center justify-center">
                    {photoCameraError ? (
                      <p className="text-[11px] text-rose-300 font-bold text-center px-4">
                        {photoCameraError}
                      </p>
                    ) : (
                      <>
                        <video
                          ref={photoVideoRef}
                          playsInline
                          muted
                          className={`w-full h-full object-cover ${
                            photoFacingMode === "user" ? "-scale-x-100" : ""
                          }`}
                        />
                        <button
                          type="button"
                          onClick={handleCapturePhoto}
                          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-white text-slate-950 font-black text-xs shadow-lg flex items-center gap-1.5 hover:bg-slate-100 active:scale-95 transition"
                        >
                          <Camera className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Capture Live Photo</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {submitError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Primary Mark OUT / Mark IN Button */}
              <button
                type="button"
                disabled={submitting || (verifiedState.pgConfig.requirePhoto && !capturedBlob)}
                onClick={handleSubmitMove}
                className={`w-full py-3.5 rounded-2xl font-black text-xs text-white shadow-lg flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 ${
                  isCurrentlyOut
                    ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20"
                    : "bg-rose-600 hover:bg-rose-700 shadow-rose-600/20"
                }`}
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving Live Entry...</span>
                  </>
                ) : isCurrentlyOut ? (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>MARK IN (RETURNED TO PG)</span>
                  </>
                ) : (
                  <>
                    <LogOut className="w-4 h-4" />
                    <span>MARK OUT NOW</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* STEP 4: SUCCESS */}
          {step === "done" && (
            <div className="py-10 text-center space-y-3 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <UserCheck className="w-8 h-8" />
              </div>
              <h3 className="text-base font-black text-slate-900">{doneMessage}</h3>
              <p className="text-xs text-slate-500">
                Live synced with PG Owner & Warden Register at {formatTimeWithSeconds(liveNow)}.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black hover:bg-slate-800 transition"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
