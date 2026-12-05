"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { PgDetailItem } from "@/lib/data/pgs";

interface DirectoryAccount {
  userId?: string | null;
  id?: string;
  name: string;
  phone?: string;
  email?: string;
  loginId: string;
  password: string;
  passwordChanged?: boolean;
  buildingName?: string;
  roomNumber?: string;
  bedLabel?: string;
  rentAmount?: number;
  rentPaid?: boolean;
  kycStatus?: string;
  status?: string;
}

interface PgDirectoryPayload {
  pg: {
    id: string;
    name: string;
    city: string;
    slug: string;
    status: string;
  };
  owner: DirectoryAccount;
  staff: DirectoryAccount[];
  tenants: DirectoryAccount[];
}

export function PgDirectorySection({
  pgs,
  onToast,
}: {
  pgs: PgDetailItem[];
  onToast: (msg: string) => void;
}) {
  const [pgSearch, setPgSearch] = useState("");
  const [tenantSearch, setTenantSearch] = useState("");
  const [selectedPgId, setSelectedPgId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [directoryData, setDirectoryData] = useState<PgDirectoryPayload | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadPgDirectory = async (pgId: string) => {
    setSelectedPgId(pgId);
    setLoading(true);
    setError(null);
    setTenantSearch("");
    try {
      const res = await fetch(`/api/super-admin/pg-directory?pgId=${encodeURIComponent(pgId)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Failed to load PG & tenants directory.");
        setDirectoryData(null);
      } else {
        setDirectoryData(json);
      }
    } catch (err: any) {
      setError(err?.message || "Network error loading directory.");
      setDirectoryData(null);
    } finally {
      setLoading(false);
    }
  };

  const toggleReveal = (key: string) => {
    setRevealedIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const copyText = (text: string, key: string, label: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onToast(`${label} copied!`);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {}
  };

  const filteredPgs = pgs.filter((pg) => {
    const q = pgSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      pg.name.toLowerCase().includes(q) ||
      (pg.city || "").toLowerCase().includes(q) ||
      (pg.owner_name || "").toLowerCase().includes(q) ||
      (pg.contact_phone || "").toLowerCase().includes(q)
    );
  });

  if (!selectedPgId) {
    return (
      <div className="space-y-3 animate-in fade-in">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-[16px] font-bold text-[#0F172A]">
                PG &amp; Tenant Credentials Directory
              </h2>
              <p className="text-[12px] text-[#64748B]">
                Tap any onboarded PG to view its Owner, Wardens, and all Residents with live login credentials
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#EEF4FF] text-[#1D5CE6] text-xs font-semibold tabular-nums">
              {pgs.length} PGs
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={pgSearch}
              onChange={(e) => setPgSearch(e.target.value)}
              placeholder="Search PG by name, city, owner, or phone..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F1F5F9] border border-slate-200/80 text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1D5CE6]"
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl divide-y divide-slate-100 overflow-hidden">
          {filteredPgs.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#64748B]">
              No onboarded PGs match your search.
            </div>
          ) : (
            filteredPgs.map((pg) => (
              <button
                key={pg.id}
                type="button"
                onClick={() => loadPgDirectory(pg.id)}
                className="w-full text-left px-4 py-3.5 hover:bg-slate-50/80 transition flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    style={{ backgroundColor: pg.primary_color || "#1D5CE6" }}
                    className="w-10 h-10 rounded-xl text-white flex items-center justify-center font-bold text-sm shrink-0"
                  >
                    {pg.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold text-[#0F172A] truncate">
                      {pg.name}
                    </div>
                    <div className="text-[12px] text-[#64748B] truncate tabular-nums">
                      {pg.city || "India"} · Owner: {pg.owner_name} ({pg.contact_phone || "—"})
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      pg.status === "active"
                        ? "bg-[#ECFDF5] text-[#0D9F61]"
                        : pg.status === "pending"
                        ? "bg-amber-50 text-[#B45309]"
                        : "bg-[#FEF2F2] text-[#DC2626]"
                    }`}
                  >
                    {pg.status}
                  </span>
                  <span className="px-2.5 py-1 rounded-xl bg-[#EEF4FF] text-[#1D5CE6] text-xs font-semibold">
                    View →
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  const filteredTenants = (directoryData?.tenants || []).filter((t) => {
    const q = tenantSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      (t.phone || "").toLowerCase().includes(q) ||
      (t.roomNumber || "").toLowerCase().includes(q) ||
      (t.buildingName || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Top Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              setSelectedPgId(null);
              setDirectoryData(null);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#0F172A] text-xs font-semibold transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All PGs</span>
          </button>
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-[#0F172A] truncate">
              {directoryData?.pg.name || "Loading PG..."}
            </div>
            <div className="text-[11.5px] text-[#64748B] truncate">
              {directoryData?.pg.city || ""} · Live Login Credentials &amp; Residents
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadPgDirectory(selectedPgId)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF4FF] hover:bg-blue-100 text-[#1D5CE6] text-xs font-semibold transition cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loading && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-8 text-center text-xs font-semibold text-[#64748B]">
          Loading PG Owner, Staff, and Tenant credentials...
        </div>
      )}

      {error && !loading && (
        <div className="bg-[#FEF2F2] border border-red-200 rounded-2xl p-4 text-xs font-semibold text-[#DC2626]">
          {error}
        </div>
      )}

      {directoryData && !loading && (
        <>
          {/* 1. PG Owner Credentials Card */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#EEF4FF] text-[#1D5CE6] flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[14px] font-bold text-[#0F172A]">
                    {directoryData.owner.name}
                  </div>
                  <div className="text-[11.5px] text-[#64748B]">PG Owner Account</div>
                </div>
              </div>
              {directoryData.owner.passwordChanged && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#0D9F61] text-[11px] font-semibold">
                  Synced Live
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold text-[#64748B]">Login ID</div>
                  <div className="font-mono font-bold text-[#0F172A] truncate tabular-nums">
                    {directoryData.owner.loginId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(directoryData.owner.loginId, "owner-id", "Owner Login ID")}
                  className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-[#1D5CE6] cursor-pointer shrink-0"
                >
                  {copiedKey === "owner-id" ? <Check className="w-3.5 h-3.5 text-[#0D9F61]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold text-[#64748B]">Password</div>
                  <div className="font-mono font-bold text-[#0F172A] truncate">
                    {revealedIds["owner"] ? directoryData.owner.password : "••••••••"}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleReveal("owner")}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-[#0F172A] cursor-pointer"
                  >
                    {revealedIds["owner"] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(directoryData.owner.password, "owner-pwd", "Owner Password")}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-[#1D5CE6] cursor-pointer"
                  >
                    {copiedKey === "owner-pwd" ? <Check className="w-3.5 h-3.5 text-[#0D9F61]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Staff / Wardens List */}
          {directoryData.staff.length > 0 && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[#0F172A]">
                <Shield className="w-4 h-4 text-[#D97706]" />
                <span>Staff &amp; Wardens ({directoryData.staff.length})</span>
              </div>
              <div className="divide-y divide-slate-100">
                {directoryData.staff.map((st, idx) => {
                  const rKey = `staff-${st.userId || idx}`;
                  return (
                    <div key={rKey} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F172A]">{st.name}</div>
                        <div className="text-[11.5px] text-[#64748B] font-mono tabular-nums">
                          Login: {st.loginId}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] font-mono font-semibold text-[#0F172A]">
                          {revealedIds[rKey] ? st.password : "••••••••"}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleReveal(rKey)}
                          className="p-1.5 rounded-lg bg-[#F1F5F9] text-slate-600 hover:text-[#0F172A] cursor-pointer"
                        >
                          {revealedIds[rKey] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(`${st.loginId} / ${st.password}`, rKey, "Warden Credentials")}
                          className="p-1.5 rounded-lg bg-[#EEF4FF] text-[#1D5CE6] cursor-pointer"
                        >
                          {copiedKey === rKey ? <Check className="w-3.5 h-3.5 text-[#0D9F61]" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. All Residents / Tenants List with Live Login Credentials */}
          <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[14px] font-bold text-[#0F172A]">
                  <Users className="w-4 h-4 text-[#1D5CE6]" />
                  <span>All Tenants &amp; Login Credentials ({directoryData.tenants.length})</span>
                </div>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={tenantSearch}
                  onChange={(e) => setTenantSearch(e.target.value)}
                  placeholder="Search resident by name, phone, room, or block..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F1F5F9] border border-slate-200/80 text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1D5CE6]"
                />
              </div>
            </div>

            {filteredTenants.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                No tenants found in this PG.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredTenants.map((t, idx) => {
                  const rKey = `tenant-${t.id || idx}`;
                  return (
                    <div key={rKey} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14.5px] font-semibold text-[#0F172A]">
                              {t.name}
                            </span>
                            {t.passwordChanged && (
                              <span className="px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#1D5CE6] text-[10px] font-semibold">
                                Synced Password
                              </span>
                            )}
                          </div>
                          <div className="text-[12px] text-[#64748B] tabular-nums mt-0.5">
                            {t.buildingName} · Room {t.roomNumber} · {t.bedLabel} · ₹{(t.rentAmount || 0).toLocaleString("en-IN")}/mo
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                            t.rentPaid
                              ? "bg-[#ECFDF5] text-[#0D9F61]"
                              : "bg-[#FEF2F2] text-[#DC2626]"
                          }`}
                        >
                          {t.rentPaid ? "Rent Paid" : "Rent Due"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200/70 flex items-center justify-between gap-2">
                          <span className="text-[#64748B] shrink-0">ID:</span>
                          <span className="font-mono font-semibold text-[#0F172A] truncate tabular-nums flex-1">
                            {t.loginId}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText(t.loginId, `${rKey}-id`, `${t.name}'s Login ID`)}
                            className="text-slate-500 hover:text-[#1D5CE6] cursor-pointer shrink-0"
                          >
                            {copiedKey === `${rKey}-id` ? <Check className="w-3.5 h-3.5 text-[#0D9F61]" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>

                        <div className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200/70 flex items-center justify-between gap-2">
                          <span className="text-[#64748B] shrink-0">Pass:</span>
                          <span className="font-mono font-semibold text-[#0F172A] truncate flex-1">
                            {revealedIds[rKey] ? t.password : "••••••••"}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleReveal(rKey)}
                              className="text-slate-500 hover:text-[#0F172A] cursor-pointer"
                            >
                              {revealedIds[rKey] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(t.password, `${rKey}-pwd`, `${t.name}'s Password`)}
                              className="text-slate-500 hover:text-[#1D5CE6] cursor-pointer"
                            >
                              {copiedKey === `${rKey}-pwd` ? <Check className="w-3.5 h-3.5 text-[#0D9F61]" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
