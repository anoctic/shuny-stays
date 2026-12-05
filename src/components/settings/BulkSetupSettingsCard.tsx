"use client";

import { useState } from "react";
import { LayoutGrid, Building2, Users, ArrowRight } from "lucide-react";
import Link from "next/link";
import { BuildingItem } from "@/lib/data/rooms";
import { BulkSetupModal } from "@/components/pg/BulkSetupModal";

export function BulkSetupSettingsCard({
  buildings,
  isOwner,
}: {
  buildings: BuildingItem[];
  isOwner: boolean;
}) {
  const [isBulkOpen, setIsBulkOpen] = useState(false);

  return (
    <>
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#EEF4FF] text-[#1D5CE6] flex items-center justify-center shrink-0">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#0F172A]">
                Property &amp; Bulk Setup
              </h3>
              <p className="text-[12px] text-[#64748B]">
                Import 80+ rooms, beds &amp; residents via CSV/Excel or manage staff &amp; layout
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {isOwner && (
            <button
              type="button"
              onClick={() => setIsBulkOpen(true)}
              className="w-full py-2.5 px-3.5 rounded-xl bg-[#1D5CE6] hover:bg-[#1749B8] text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Bulk Setup (80+ Rooms &amp; CSV)</span>
            </button>
          )}

          <Link
            href="/dashboard/ops"
            className="w-full py-2.5 px-3.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200/80 text-[#0F172A] text-[13px] font-semibold flex items-center justify-between gap-2 transition"
          >
            <span className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1D5CE6]" />
              <span>Staff, Wardens &amp; Gate Ops</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
          </Link>

          <Link
            href="/dashboard/rooms"
            className="w-full py-2.5 px-3.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200/80 text-[#0F172A] text-[13px] font-semibold flex items-center justify-between gap-2 transition sm:col-span-2"
          >
            <span className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#0D9F61]" />
              <span>Rooms &amp; Beds Layout ({buildings.length} Blocks)</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
          </Link>
        </div>
      </div>

      {isOwner && (
        <BulkSetupModal
          isOpen={isBulkOpen}
          onClose={() => setIsBulkOpen(false)}
          buildings={buildings}
        />
      )}
    </>
  );
}
