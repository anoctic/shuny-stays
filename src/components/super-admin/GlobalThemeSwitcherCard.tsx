"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Layers, Palette, Sparkles } from "lucide-react";
import type { GlobalUiTheme } from "@/lib/data/billing-settings";
import { updateGlobalUiThemeAction } from "@/app/actions/billing";
import { useUiTheme } from "@/components/theme/UiThemeProvider";
import { BRAND_PRESETS } from "@/lib/theme/brand-presets";

interface GlobalThemeSwitcherCardProps {
  initialTheme?: GlobalUiTheme;
}

export function GlobalThemeSwitcherCard({
  initialTheme = "classic",
}: GlobalThemeSwitcherCardProps) {
  const router = useRouter();
  const { uiTheme, setUiTheme } = useUiTheme();
  const [isPending, startTransition] = useTransition();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeTheme: GlobalUiTheme = uiTheme || initialTheme;

  const handleSelectTheme = (nextTheme: GlobalUiTheme) => {
    if (nextTheme === activeTheme || isPending) return;
    const prevTheme = activeTheme;
    setErrorMsg(null);
    setStatusMsg(null);
    setUiTheme(nextTheme);

    startTransition(async () => {
      const res = await updateGlobalUiThemeAction(nextTheme);
      if (res && "error" in res && res.error) {
        setUiTheme(prevTheme);
        setErrorMsg(res.error);
        return;
      }
      setStatusMsg(
        nextTheme === "aeroglass"
          ? 'Global UI switched to "AeroGlass SaaS" across Owner, Warden, Resident & Super Admin!'
          : 'Global UI switched back to "Classic UI" across all portals.'
      );
      router.refresh();
    });
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <span>Global UI Theme Engine</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                {activeTheme === "aeroglass" ? "AeroGlass SaaS" : "Classic UI"}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Switch the live platform appearance globally across Owner, Warden, Resident, and Super Admin portals without changing any features or data.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Option 1: Classic UI */}
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleSelectTheme("classic")}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer relative ${
            activeTheme === "classic"
              ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-600/20"
              : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-slate-900">
              <Layers className="w-4 h-4 text-slate-600" />
              Classic UI
            </span>
            {activeTheme === "classic" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[9.5px] font-black">
                <CheckCircle2 className="w-3 h-3" />
                Active
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
            Original ShunyStays SaaS layout, standard Tailwind slate surfaces, and classic Indigo styling preserved intact as fallback.
          </p>
        </button>

        {/* Option 2: AeroGlass SaaS */}
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleSelectTheme("aeroglass")}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer relative ${
            activeTheme === "aeroglass"
              ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-600/20"
              : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-slate-900">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              AeroGlass SaaS
            </span>
            {activeTheme === "aeroglass" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[9.5px] font-black">
                <CheckCircle2 className="w-3 h-3" />
                Active
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
            Light SaaS canvas (#F6F7FB), 20px hairline cards, dynamic White-Label brand CSS variables, and Apple Liquid Glass floating navigation.
          </p>
          <div className="flex items-center gap-1.5 mt-2.5">
            {BRAND_PRESETS.map((p) => (
              <span
                key={p.name}
                title={p.name}
                className="w-3.5 h-3.5 rounded-full border border-white shadow-2xs"
                style={{ backgroundColor: p.primary }}
              />
            ))}
          </div>
        </button>
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
          {errorMsg}
        </div>
      )}
    </div>
  );
}
