"use client";

import { useEffect, useState, useCallback } from "react";
import QRCode from "qrcode";
import { RefreshCw, ShieldCheck, Clock } from "lucide-react";
import { generateResidentGateQrAction } from "@/app/actions/quick-gate";

interface LiveRotatingResidentGateQrProps {
  tenantId?: string;
}

export function LiveRotatingResidentGateQr({ tenantId }: LiveRotatingResidentGateQrProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [countdown, setCountdown] = useState<number>(18);
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());
  const [error, setError] = useState<string | null>(null);

  const refreshQr = useCallback(async () => {
    setError(null);
    const res = await generateResidentGateQrAction(tenantId);
    if (res?.error || !res?.qrString) {
      setError(res?.error || "Unable to load rotating Gate ID QR.");
      return;
    }
    const url = await QRCode.toDataURL(res.qrString, {
      width: 240,
      margin: 2,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    });
    setQrDataUrl(url);
    setCountdown(18);
  }, [tenantId]);

  useEffect(() => {
    refreshQr();
    const rotTimer = setInterval(refreshQr, 18000);
    const tickTimer = setInterval(() => {
      setLiveNow(new Date());
      setCountdown((c) => (c > 1 ? c - 1 : 1));
    }, 1000);
    return () => {
      clearInterval(rotTimer);
      clearInterval(tickTimer);
    };
  }, [refreshQr]);

  if (error) {
    return (
      <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 flex flex-col items-center">
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 text-emerald-300 text-[10px] font-mono font-black">
        <Clock className="w-3 h-3" />
        <span>
          {liveNow.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
            timeZone: "Asia/Kolkata",
          })}
        </span>
        <span className="text-slate-400">•</span>
        <span>{countdown}s</span>
      </div>

      <div className="p-3.5 bg-slate-50 rounded-2xl border-2 border-indigo-200 shadow-inner inline-block">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="App-Locked Live Gate ID QR"
            className="w-48 h-48 rounded-lg"
          />
        ) : (
          <div className="w-48 h-48 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
          </div>
        )}
      </div>

      <div className="text-[10.5px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
        <span>App-Only Dynamic Gate ID • For Warden/Owner In-App Camera Scan</span>
      </div>
    </div>
  );
}
