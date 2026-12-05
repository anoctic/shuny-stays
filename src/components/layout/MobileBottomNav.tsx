"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  BedDouble,
  ClipboardCheck,
  BookOpen,
  DoorOpen,
  Ticket,
  Banknote,
  Home,
  QrCode,
  MessageSquareWarning,
  IdCard,
  Activity,
  Building2,
  Megaphone,
  CreditCard,
  ShieldCheck,
  UtensilsCrossed,
  Camera,
  Users,
  Settings,
  LucideIcon,
} from "lucide-react";
import { UserRole } from "@/types/schema.types";
import { cn } from "@/lib/utils";
import { QuickGateScannerModal } from "@/components/quick-gate/QuickGateScannerModal";

interface NavTab {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  isActive: boolean;
  badge?: number | null;
}

interface MobileBottomNavProps {
  role: UserRole;
  openComplaintsCount?: number;
  pendingDuesCount?: number;
  pendingPassesCount?: number;
  pendingHandoversCount?: number;
  quickGateEnabled?: boolean;
  isCurrentlyOut?: boolean;
}

function MobileBottomNavInner({
  role,
  openComplaintsCount = 0,
  pendingDuesCount = 0,
  pendingPassesCount = 0,
  pendingHandoversCount = 0,
  quickGateEnabled = false,
  isCurrentlyOut = false,
}: MobileBottomNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [activeTabOverride, setActiveTabOverride] = useState<string | null>(null);
  const [pendingTabId, setPendingTabId] = useState<string | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isGateScannerOpen, setIsGateScannerOpen] = useState(false);

  // Sync overrides and pending navigation with route changes
  useEffect(() => {
    setActiveTabOverride(null);
    setPendingTabId(null);
    setIsNavigating(false);
  }, [pathname, searchParams]);

  // Listen to external tab switch events from SuperAdminDashboard
  useEffect(() => {
    const handleCustomTabSwitch = (e: Event) => {
      const customEvent = e as CustomEvent<{ tab: string }>;
      if (customEvent.detail?.tab) {
        setActiveTabOverride(customEvent.detail.tab);
        setPendingTabId(customEvent.detail.tab);
      }
    };

    window.addEventListener("superadmin:switchtab", handleCustomTabSwitch);
    return () => {
      window.removeEventListener("superadmin:switchtab", handleCustomTabSwitch);
    };
  }, []);

  const superAdminCurrentTab =
    activeTabOverride || searchParams?.get("tab") || "overview";

  const handleTabPointerDown = (tab: NavTab) => {
    try {
      router.prefetch(tab.href);
    } catch {}
    if (!tab.isActive) {
      setPendingTabId(tab.id);
      setIsNavigating(true);
    }
  };

  const handleTabClick = (e: React.MouseEvent, tab: NavTab) => {
    if (role === "super_admin") {
      e.preventDefault();
      setActiveTabOverride(tab.id);
      setPendingTabId(tab.id);
      window.dispatchEvent(
        new CustomEvent("superadmin:switchtab", { detail: { tab: tab.id } })
      );
      if (pathname === "/super-admin") {
        router.push(tab.href, { scroll: false });
      } else {
        router.push(tab.href);
      }
    } else {
      setPendingTabId(tab.id);
      setIsNavigating(true);
    }
  };

  // If on onboarding or standalone auth pages, hide bottom nav
  if (pathname === "/onboarding" || pathname === "/login" || pathname === "/signup") {
    return null;
  }

  // Destinations per role (5 tabs for Owner, Admin, Super Admin; 4 tabs for Tenant)
  const ownerTabs: NavTab[] = [
    {
      id: "rooms",
      label: "Rooms",
      href: "/dashboard/rooms",
      icon: BedDouble,
      isActive: pathname === "/dashboard" || pathname.startsWith("/dashboard/rooms"),
    },
    {
      id: "attendance",
      label: "Attendance",
      href: "/dashboard/attendance",
      icon: ClipboardCheck,
      isActive: pathname.startsWith("/dashboard/attendance"),
    },
    {
      id: "mess",
      label: "Mess",
      href: "/dashboard/meal-poll",
      icon: UtensilsCrossed,
      isActive:
        pathname.startsWith("/dashboard/meal-poll") ||
        pathname.startsWith("/dashboard/mess"),
    },
    {
      id: "ledger",
      label: "Ledger",
      href: "/dashboard/ledger",
      icon: BookOpen,
      isActive: pathname.startsWith("/dashboard/ledger") || pathname.startsWith("/dashboard/finance"),
      badge: pendingHandoversCount > 0 ? pendingHandoversCount : null,
    },
    {
      id: "passes",
      label: "Passes & Ops",
      href: "/dashboard/ops",
      icon: DoorOpen,
      isActive:
        pathname.startsWith("/dashboard/passes") ||
        pathname.startsWith("/dashboard/ops") ||
        pathname.startsWith("/dashboard/staff") ||
        pathname.startsWith("/dashboard/complaints"),
      badge: pendingPassesCount > 0 ? pendingPassesCount : null,
    },
  ];

  const adminTabs: NavTab[] = [
    {
      id: "rooms",
      label: "Rooms",
      href: "/dashboard/rooms",
      icon: BedDouble,
      isActive: pathname === "/dashboard" || pathname.startsWith("/dashboard/rooms"),
    },
    {
      id: "attendance",
      label: "Attendance",
      href: "/dashboard/attendance",
      icon: ClipboardCheck,
      isActive: pathname.startsWith("/dashboard/attendance"),
    },
    {
      id: "mess",
      label: "Mess",
      href: "/dashboard/meal-poll",
      icon: UtensilsCrossed,
      isActive:
        pathname.startsWith("/dashboard/meal-poll") ||
        pathname.startsWith("/dashboard/mess"),
    },
    {
      id: "passes_help",
      label: "Passes",
      href: "/dashboard/passes",
      icon: DoorOpen,
      isActive:
        pathname.startsWith("/dashboard/passes") ||
        pathname.startsWith("/dashboard/ops") ||
        pathname.startsWith("/dashboard/staff") ||
        pathname.startsWith("/dashboard/complaints"),
      badge: pendingPassesCount > 0 ? pendingPassesCount : null,
    },
    {
      id: "cash_rent",
      label: "Cash Rent",
      href: "/dashboard/ledger",
      icon: BookOpen,
      isActive: pathname.startsWith("/dashboard/ledger") || pathname.startsWith("/dashboard/finance"),
      badge: pendingHandoversCount > 0 ? pendingHandoversCount : null,
    },
  ];

  const tenantTabs: NavTab[] = [
    {
      id: "home",
      label: "Home",
      href: "/tenant",
      icon: Home,
      isActive: pathname === "/tenant",
    },
    {
      id: "pay_rent",
      label: "Pay Rent",
      href: "/tenant/dues",
      icon: QrCode,
      isActive: pathname.startsWith("/tenant/dues"),
      badge: pendingDuesCount > 0 ? pendingDuesCount : null,
    },
    {
      id: "complaints",
      label: "Complaints",
      href: "/tenant/complaints",
      icon: MessageSquareWarning,
      isActive: pathname.startsWith("/tenant/complaints"),
      badge: openComplaintsCount > 0 ? openComplaintsCount : null,
    },
    {
      id: "id_notice",
      label: "ID & Notice",
      href: "/tenant/passes",
      icon: IdCard,
      isActive: pathname.startsWith("/tenant/passes"),
    },
    {
      id: "settings",
      label: "Settings",
      href: "/tenant/settings",
      icon: Settings,
      isActive: pathname.startsWith("/tenant/settings"),
    },
  ];

  const superAdminTabs: NavTab[] = [
    {
      id: "overview",
      label: "Overview",
      href: "/super-admin?tab=overview",
      icon: Activity,
      isActive:
        pathname === "/super-admin" &&
        (!superAdminCurrentTab || superAdminCurrentTab === "overview"),
    },
    {
      id: "pgs",
      label: "PGs",
      href: "/super-admin?tab=pgs",
      icon: Building2,
      isActive:
        (pathname === "/super-admin" && superAdminCurrentTab === "pgs") ||
        pathname.startsWith("/super-admin/organizations"),
    },
    {
      id: "directory",
      label: "Directory",
      href: "/super-admin?tab=directory",
      icon: Users,
      isActive: pathname === "/super-admin" && superAdminCurrentTab === "directory",
    },
    {
      id: "broadcast",
      label: "Broadcast",
      href: "/super-admin?tab=broadcast",
      icon: Megaphone,
      isActive: pathname === "/super-admin" && superAdminCurrentTab === "broadcast",
    },
    {
      id: "billing",
      label: "Billing",
      href: "/super-admin?tab=billing",
      icon: CreditCard,
      isActive:
        (pathname === "/super-admin" && superAdminCurrentTab === "billing") ||
        pathname.startsWith("/super-admin/subscriptions"),
    },
  ];

  const tabs: NavTab[] =
    role === "owner"
      ? ownerTabs
      : role === "admin"
      ? adminTabs
      : role === "super_admin"
      ? superAdminTabs
      : tenantTabs;

  const showCenterTenantCamera = role === "tenant" && quickGateEnabled;

  return (
    <>
      {/* Top Instant Micro-Progress Bar for Navigation Feedback */}
      {isNavigating && (
        <div
          aria-hidden="true"
          className="fixed top-0 inset-x-0 h-[2.5px] z-[99999] bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600 shadow-[0_0_8px_rgba(99,102,241,0.8)] animate-pulse pointer-events-none"
        />
      )}

      <nav
        aria-label="Mobile Bottom Navigation"
        style={{
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
        className="fixed bottom-0 inset-x-0 max-w-md mx-auto bg-white/96 backdrop-blur-md border-t border-[rgba(226,232,240,0.75)] z-40 select-none lg:hidden pointer-events-auto"
      >
        <div className="px-1.5 py-1.5">
          <div
            className={cn(
              "grid items-center h-14 w-full gap-0.5",
              tabs.length === 5 || showCenterTenantCamera ? "grid-cols-5" : "grid-cols-4"
            )}
          >
            {(showCenterTenantCamera
              ? [
                  tenantTabs[0],
                  tenantTabs[1],
                  {
                    id: "__center_gate_scan__",
                    label: isCurrentlyOut ? "Mark IN" : "Gate Scan",
                    href: "#gate-scan",
                    icon: Camera,
                    isActive: isGateScannerOpen,
                  } as NavTab,
                  tenantTabs[3],
                  tenantTabs[4],
                ]
              : tabs
            ).map((tab) => {
              if (tab.id === "__center_gate_scan__") {
                return (
                  <div key={tab.id} className="relative flex flex-col items-center justify-center">
                    <button
                      type="button"
                      onClick={() => setIsGateScannerOpen(true)}
                      aria-label="Open App Gate Camera Scanner"
                      className={cn(
                        "-mt-6 w-14 h-14 rounded-full flex flex-col items-center justify-center text-white shadow-lg ring-4 ring-white active:scale-95 transition-all cursor-pointer",
                        isCurrentlyOut
                          ? "bg-[#B45309]"
                          : "bg-[#4F46E5]"
                      )}
                    >
                      <Camera className="w-6 h-6 stroke-[2.2]" />
                      {isCurrentlyOut && (
                        <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-[#E11D48] text-white ring-2 ring-white animate-pulse">
                          OUT
                        </span>
                      )}
                    </button>
                    <span
                      className={cn(
                        "text-[10px] font-semibold tracking-tight leading-none mt-0.5",
                        isCurrentlyOut ? "text-[#B45309]" : "text-[#4F46E5]"
                      )}
                    >
                      {isCurrentlyOut ? "Mark IN" : "Scan"}
                    </span>
                  </div>
                );
              }

              const Icon = tab.icon;
              const isSelected = pendingTabId ? pendingTabId === tab.id : tab.isActive;
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  prefetch={true}
                  aria-current={isSelected ? "page" : undefined}
                  onTouchStart={() => handleTabPointerDown(tab)}
                  onPointerDown={() => handleTabPointerDown(tab)}
                  onClick={(e) => handleTabClick(e, tab)}
                  className={cn(
                    "relative flex flex-col items-center justify-center h-full rounded-xl transition-colors duration-150 active:scale-95 touch-manipulation cursor-pointer select-none",
                    isSelected
                      ? "text-[#4F46E5] font-semibold bg-[#EEF2FF]/80"
                      : "text-[#64748B] hover:text-[#0F172A] font-medium"
                  )}
                >
                  {/* Icon Container with Badge */}
                  <div className="relative flex items-center justify-center">
                    <Icon
                      className={cn(
                        "w-[20px] h-[20px] transition-colors duration-150",
                        isSelected
                          ? "stroke-[2.2] text-[#4F46E5]"
                          : "stroke-[1.8] text-[#64748B]"
                      )}
                      aria-hidden="true"
                    />

                    {/* Count Badge */}
                    {tab.badge != null && tab.badge > 0 && (
                      <span
                        aria-label={`${tab.badge} pending items`}
                        className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold bg-[#E11D48] text-white flex items-center justify-center ring-2 ring-white tabular-nums"
                      >
                        {tab.badge > 99 ? "99+" : tab.badge}
                      </span>
                    )}
                  </div>

                  {/* Short Label */}
                  <span
                    className={cn(
                      "text-[10.5px] tracking-tight leading-none text-center mt-1 truncate max-w-full px-0.5",
                      isSelected
                        ? "font-semibold text-[#4F46E5]"
                        : "font-medium text-[#64748B]"
                    )}
                  >
                    {tab.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      {showCenterTenantCamera && (
        <QuickGateScannerModal
          isOpen={isGateScannerOpen}
          onClose={() => setIsGateScannerOpen(false)}
          viewerRole="tenant"
        />
      )}
    </>
  );
}

export function MobileBottomNav(props: MobileBottomNavProps) {
  return (
    <Suspense fallback={null}>
      <MobileBottomNavInner {...props} />
    </Suspense>
  );
}
