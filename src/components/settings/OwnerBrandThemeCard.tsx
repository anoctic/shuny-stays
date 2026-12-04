"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Palette } from "lucide-react";
import { BRAND_PRESETS, resolveBrandPreset } from "@/lib/theme/brand-presets";
import { useUiTheme } from "@/components/theme/UiThemeProvider";
import { updateOwnerBrandColorAction } from "@/app/actions/branding";
import { cn } from "@/lib/utils";

interface OwnerBrandThemeCardProps {
  pgId: string;
  initialColor?: string | null;
  canEdit: boolean;
}

export function OwnerBrandThemeCard({
  pgId,
  initialColor = "#4F46E5",
  canEdit,
}: OwnerBrandThemeCardProps) {
  const router = useRouter();
  const { brandColor, setBrandColor } = useUiTheme();
  const [isPending, startTransition] = useTransition();
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const activeHex = brandColor || initialColor || "#4F46E5";
  const activePreset = resolveBrandPreset(activeHex);

  const handleSelect = (hex: string, name: string) => {
    if (!canEdit || isPending) return;
    const prevHex = activeHex;
    setErrMsg(null);
    setSavedMsg(null);
    setBrandColor(hex);

    startTransition(async () => {
      const res = await updateOwnerBrandColorAction(pgId, hex);
      if (res && "error" in res && res.error) {
        setBrandColor(prevHex);
        setErrMsg(res.error);
        return;
      }
      setSavedMsg(`Brand theme set to ${name} across Owner, Warden & Resident apps!`);
      router.refresh();
      setTimeout(() => setSavedMsg(null), 3000);
    });
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-deep)] flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-black text-slate-900">White-Label Brand Theme</h3>
            <p className="text-[10.5px] text-slate-500">
              Live PG accent color for buttons, Resident ID &amp; Liquid Glass nav
            </p>
          </div>
        </div>
        <span className="text-xs font-bold text-[var(--brand-primary)]">
          {activePreset.name}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {BRAND_PRESETS.map((preset) => {
          const active = preset.primary.toLowerCase() === activeHex.toLowerCase();
          return (
            <button
              key={preset.primary}
              type="button"
              disabled={!canEdit || isPending}
              onClick={() => handleSelect(preset.primary, preset.name)}
              className={cn(
                "flex items-center gap-1.5 rounded-[14px] border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-60",
                active
                  ? "border-[#0F172A] bg-[#F1F4F9] text-[#0F172A]"
                  : "border-[rgba(226,232,240,0.85)] bg-white text-[#64748B] hover:text-[#0F172A]"
              )}
            >
              <span
                className="flex size-4 items-center justify-center rounded-full text-white shrink-0"
                style={{ backgroundColor: preset.primary }}
              >
                {active && <Check className="size-2.5 stroke-[3]" />}
              </span>
              <span>{preset.name}</span>
            </button>
          );
        })}
      </div>

      {savedMsg && (
        <p className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
          {savedMsg}
        </p>
      )}
      {errMsg && (
        <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
          {errMsg}
        </p>
      )}
    </div>
  );
}
