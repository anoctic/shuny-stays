"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  X,
  QrCode,
  Printer,
  Settings,
  Clock,
  MapPin,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  Camera,
  AlertCircle,
  Users,
} from "lucide-react";
import { QuickGateMode, QuickGatePgConfig } from "@/types/schema.types";
import {
  generateDynamicKioskQrAction,
  generatePosterQrAction,
  updatePgQuickGateSettingsAction,
} from "@/app/actions/quick-gate";

interface GateKioskAndPosterModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: QuickGatePgConfig;
  currentlyOutsideCount: number;
  canEditSettings: boolean;
  initialTab?: "kiosk" | "poster" | "settings";
}

export function GateKioskAndPosterModal({
  isOpen,
  onClose,
  config,
  currentlyOutsideCount,
  canEditSettings,
  initialTab = "kiosk",
}: GateKioskAndPosterModalProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"kiosk" | "poster" | "settings">(initialTab);
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());

  // Kiosk Dynamic QR state
  const [kioskQrDataUrl, setKioskQrDataUrl] = useState<string>("");
  const [kioskCountdown, setKioskCountdown] = useState<number>(15);
  const [kioskError, setKioskError] = useState<string | null>(null);

  // Poster QR state
  const [posterQrDataUrl, setPosterQrDataUrl] = useState<string>("");

  // Settings state (NO hardcoded curfew preset!)
  const [curfewEnabled, setCurfewEnabled] = useState<boolean>(Boolean(config.curfewTime));
  const [curfewTime, setCurfewTime] = useState<string>(config.curfewTime || "22:30");
  const [mode, setMode] = useState<QuickGateMode>(config.mode);
  const [gateLat, setGateLat] = useState<number | null>(config.gateLat);
  const [gateLng, setGateLng] = useState<number | null>(config.gateLng);
  const [radiusMeters, setRadiusMeters] = useState<number>(config.radiusMeters || 100);
  const [requirePhoto, setRequirePhoto] = useState<boolean>(config.requirePhoto);
  const [locating, setLocating] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const t = setInterval(() => setLiveNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [isOpen]);

  const refreshKioskQr = useCallback(async () => {
    setKioskError(null);
    const res = await generateDynamicKioskQrAction(config.pgId);
    if (res?.error || !res?.qrString) {
      setKioskError(res?.error || "Unable to generate rotating Kiosk QR.");
      return;
    }
    const url = await QRCode.toDataURL(res.qrString, {
      width: 280,
      margin: 2,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    });
    setKioskQrDataUrl(url);
    setKioskCountdown(15);
  }, [config.pgId]);

  // Rotate Kiosk QR every 15 seconds while Kiosk tab is open
  useEffect(() => {
    if (!isOpen || activeTab !== "kiosk") return;
    refreshKioskQr();
    const rotTimer = setInterval(refreshKioskQr, 15000);
    const tickTimer = setInterval(() => {
      setKioskCountdown((c) => (c > 1 ? c - 1 : 1));
    }, 1000);
    return () => {
      clearInterval(rotTimer);
      clearInterval(tickTimer);
    };
  }, [isOpen, activeTab, refreshKioskQr]);

  // Load Poster QR when Poster tab opens
  useEffect(() => {
    if (!isOpen || activeTab !== "poster" || posterQrDataUrl) return;
    generatePosterQrAction(config.pgId).then(async (res) => {
      if (res?.qrString) {
        const url = await QRCode.toDataURL(res.qrString, {
          width: 300,
          margin: 2,
          color: { dark: "#0F172A", light: "#FFFFFF" },
        });
        setPosterQrDataUrl(url);
      }
    });
  }, [isOpen, activeTab, config.pgId, posterQrDataUrl]);

  const handlePinCurrentLocation = () => {
    if (!navigator.geolocation) {
      setSettingsMsg("Error: Geolocation unavailable on this browser.");
      return;
    }
    setLocating(true);
    setSettingsMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGateLat(Number(pos.coords.latitude.toFixed(6)));
        setGateLng(Number(pos.coords.longitude.toFixed(6)));
        setLocating(false);
        setSettingsMsg("PG Gate coordinates captured! Click Save Gate Rules below.");
      },
      (err) => {
        setLocating(false);
        setSettingsMsg(`Location error: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const res = await updatePgQuickGateSettingsAction({
        pgId: config.pgId,
        curfewTime: curfewEnabled ? curfewTime : null,
        mode,
        gateLat,
        gateLng,
        radiusMeters,
        requirePhoto,
      });
      if (res?.error) {
        setSettingsMsg(`Error: ${res.error}`);
      } else {
        setSettingsMsg(res?.message || "Settings saved!");
        router.refresh();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150 print:bg-white print:p-0">
      <div className="bg-white w-full max-w-[500px] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[94vh] flex flex-col border border-slate-200 print:border-none print:shadow-none print:max-h-none">
        {/* Header */}
        <div className="px-4 py-3.5 bg-slate-950 text-white flex items-center justify-between shrink-0 print:hidden">
          <div>
            <h2 className="text-sm font-black flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-emerald-400" />
              <span>Gate Kiosk, Poster & Rules</span>
            </h2>
            <p className="text-[10.5px] text-slate-400 font-medium">
              {config.pgName} • App-Locked Anti-Proxy System
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-100 grid grid-cols-3 gap-1.5 bg-slate-50 print:hidden">
          <button
            type="button"
            onClick={() => setActiveTab("kiosk")}
            className={`py-2 rounded-xl text-[11px] font-black transition ${
              activeTab === "kiosk"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            Live Kiosk QR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("poster")}
            className={`py-2 rounded-xl text-[11px] font-black transition ${
              activeTab === "poster"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            Gate Poster
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`py-2 rounded-xl text-[11px] font-black transition ${
              activeTab === "settings"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            Curfew & Rules
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {/* TAB 1: LIVE DYNAMIC KIOSK QR */}
          {activeTab === "kiosk" && (
            <div className="text-center space-y-3">
              <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-slate-900 text-white text-xs">
                <span className="font-mono font-black flex items-center gap-1.5 text-emerald-300">
                  <Clock className="w-3.5 h-3.5" />
                  {liveNow.toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                    hour12: true,
                    timeZone: "Asia/Kolkata",
                  })}
                </span>
                <span className="text-[10.5px] font-bold flex items-center gap-1 text-amber-300">
                  <Users className="w-3.5 h-3.5" /> {currentlyOutsideCount} Outside
                </span>
              </div>

              {kioskError ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {kioskError}
                </div>
              ) : (
                <div className="p-5 rounded-3xl bg-slate-50 border-2 border-indigo-100 inline-flex flex-col items-center space-y-3">
                  {kioskQrDataUrl ? (
                    <img
                      src={kioskQrDataUrl}
                      alt="Dynamic Rotating Kiosk QR"
                      className="w-56 h-56 rounded-2xl bg-white p-2 shadow-md border border-slate-200"
                    />
                  ) : (
                    <div className="w-56 h-56 rounded-2xl bg-white flex items-center justify-center">
                      <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-xs font-black text-indigo-700">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Auto-rotating in {kioskCountdown}s (Screenshot-Proof)</span>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-600 font-medium leading-relaxed px-2">
                Display this screen on a Warden phone or spare reception phone. Residents scan it
                using the <strong className="text-indigo-700">Center Camera Button</strong> in
                their Shuny Stays app. External cameras cannot read or trigger this QR.
              </p>
            </div>
          )}

          {/* TAB 2: PRINTABLE GEO-LOCKED GATE POSTER (For No-Warden-Phone PGs) */}
          {activeTab === "poster" && (
            <div className="space-y-3.5 text-center">
              <div className="p-6 rounded-3xl border-2 border-slate-900 bg-white space-y-3 shadow-xs">
                <div className="text-xs font-black uppercase tracking-widest text-indigo-600">
                  {config.pgName}
                </div>
                <h3 className="text-lg font-black text-slate-900 leading-tight">
                  Digital Quick Gate Register (Short Outing)
                </h3>
                <p className="text-[11px] text-slate-500 font-medium">
                  Going out for Market / Chai / Library? Scan before stepping out &amp; on return.
                </p>

                <div className="flex justify-center py-2">
                  {posterQrDataUrl ? (
                    <img
                      src={posterQrDataUrl}
                      alt="Geo-Locked Gate Poster QR"
                      className="w-52 h-52 rounded-2xl border border-slate-200 p-2 bg-white"
                    />
                  ) : (
                    <div className="w-52 h-52 flex items-center justify-center bg-slate-50 rounded-2xl">
                      <RefreshCw className="w-6 h-6 animate-spin text-slate-400" />
                    </div>
                  )}
                </div>

                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[10.5px] font-bold text-amber-900">
                  Works ONLY inside Shuny Stays App Camera Button • Verified via GPS Radius (
                  {config.radiusMeters}m) + Live Selfie
                </div>
              </div>

              {config.gateLat == null && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold flex items-center gap-2 text-left print:hidden">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>
                    Tip: Pin your PG&apos;s GPS location in &quot;Curfew &amp; Rules&quot; so this
                    printed poster blocks scans outside {config.radiusMeters}m!
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-center gap-2 hover:bg-slate-800 transition print:hidden"
              >
                <Printer className="w-4 h-4" />
                <span>Print A4 Gate Poster</span>
              </button>
            </div>
          )}

          {/* TAB 3: CUSTOM CURFEW & ANTI-PROXY RULES */}
          {activeTab === "settings" && (
            <form onSubmit={handleSaveSettings} className="space-y-3.5">
              {/* Custom Curfew Time (NO hardcoded 10 PM requirement!) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-black text-slate-900">Night Curfew Alert Time</h4>
                    <p className="text-[10.5px] text-slate-500">
                      Choose your PG&apos;s own curfew time (or turn OFF for 24x7 entry)
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={curfewEnabled}
                    disabled={!canEditSettings}
                    onChange={(e) => setCurfewEnabled(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600"
                  />
                </div>

                {curfewEnabled && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-indigo-600" />
                    <input
                      type="time"
                      value={curfewTime}
                      disabled={!canEditSettings}
                      onChange={(e) => setCurfewTime(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-900"
                    />
                    <span className="text-[10.5px] text-slate-500 font-semibold">
                      IST (Flags residents still outside after this time)
                    </span>
                  </div>
                )}
              </div>

              {/* Gate Mode Selector */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <label className="text-xs font-black text-slate-900 block">
                  Gate Verification Mode
                </label>
                <select
                  value={mode}
                  disabled={!canEditSettings}
                  onChange={(e) => setMode(e.target.value as QuickGateMode)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                >
                  <option value="hybrid">
                    Hybrid (Kiosk QR + Geo Poster + Warden ID Scan)
                  </option>
                  <option value="kiosk_only">
                    Dynamic Kiosk QR Only (Rotating Screen QR)
                  </option>
                  <option value="poster_selfie">
                    Geo-Locked Poster + Selfie (No Warden Phone Needed)
                  </option>
                  <option value="warden_scan">
                    Warden / Owner Scans Resident Digital ID Only
                  </option>
                </select>
              </div>

              {/* GPS Geofence Pin */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-black text-slate-900 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-indigo-600" /> PG Gate GPS Geofence
                    </h4>
                    <p className="text-[10.5px] text-slate-500">
                      {gateLat != null && gateLng != null
                        ? `Pinned: ${gateLat}, ${gateLng}`
                        : "Not pinned yet (required for radius check)"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canEditSettings || locating}
                    onClick={handlePinCurrentLocation}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[10.5px] font-black hover:bg-indigo-700 disabled:opacity-50 shrink-0"
                  >
                    {locating ? "Pinning..." : "Pin Gate GPS"}
                  </button>
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                    Allowed Radius: <strong className="text-indigo-700">{radiusMeters}m</strong>
                  </label>
                  <input
                    type="range"
                    min={30}
                    max={300}
                    step={10}
                    value={radiusMeters}
                    disabled={!canEditSettings}
                    onChange={(e) => setRadiusMeters(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>

              {/* Mandatory Live Photo Proof Toggle */}
              <label className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between cursor-pointer">
                <div className="pr-3">
                  <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-indigo-600" />
                    Mandatory Live Photo (Tenant &amp; Warden)
                  </span>
                  <span className="text-[10.5px] text-slate-500 block">
                    Requires live camera snapshot on both Mark OUT &amp; Mark IN
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={requirePhoto}
                  disabled={!canEditSettings}
                  onChange={(e) => setRequirePhoto(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600"
                />
              </label>

              {settingsMsg && (
                <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>{settingsMsg}</span>
                </div>
              )}

              {canEditSettings && (
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingSettings ? "Saving Rules..." : "Save Gate Rules"}
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
