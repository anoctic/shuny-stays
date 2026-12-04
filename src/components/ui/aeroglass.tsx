"use client";

import {
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type ComponentType,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

type IconType = ComponentType<{ className?: string }>;
export type AeroTone = "default" | "success" | "warning" | "danger" | "primary";

export function AeroCard({ className, style, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[20px] border border-[rgba(226,232,240,0.75)] bg-white",
        className
      )}
      style={{ boxShadow: "0 2px 10px rgba(15, 23, 42, 0.03)", ...style }}
      {...rest}
    />
  );
}

type BtnVariant = "primary" | "outline" | "ghost" | "success" | "danger" | "soft" | "successSoft";

export function aeroBtnClass(
  variant: BtnVariant = "primary",
  size: "sm" | "md" | "lg" = "md"
) {
  return cn(
    "inline-flex items-center justify-center whitespace-nowrap rounded-[14px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.99] cursor-pointer",
    {
      primary: "bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-deep)] shadow-xs",
      outline: "border border-[rgba(226,232,240,0.9)] bg-white text-[#0F172A] hover:bg-[#F1F4F9]",
      ghost: "text-[#1E293B] hover:bg-[#F1F4F9]",
      success: "bg-[#059669] text-white hover:bg-[#059669]/90 shadow-xs",
      danger:
        "bg-[rgba(244,63,94,0.15)] text-[#E11D48] border border-[rgba(244,63,94,0.3)] hover:bg-[rgba(244,63,94,0.22)]",
      soft: "bg-[var(--brand-soft)] text-[var(--brand-deep)] border border-[rgba(var(--brand-rgb),0.25)] hover:opacity-90",
      successSoft:
        "bg-[rgba(16,185,129,0.15)] text-[#059669] border border-[rgba(16,185,129,0.3)] hover:bg-[rgba(16,185,129,0.22)]",
    }[variant],
    { sm: "h-8 gap-1.5 px-3 text-xs", md: "h-10 gap-2 px-4 text-sm", lg: "h-12 gap-2 px-5 text-sm" }[
      size
    ]
  );
}

export function AeroBtn({
  variant = "primary",
  size = "md",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: "sm" | "md" | "lg";
}) {
  return <button type="button" className={cn(aeroBtnClass(variant, size), className)} {...rest} />;
}

export function AeroChip({
  active,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[14px] border px-3 text-xs font-semibold transition-colors cursor-pointer",
        active
          ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white shadow-xs"
          : "border-[rgba(226,232,240,0.85)] bg-white text-[#64748B] hover:bg-[#F1F4F9] hover:text-[#0F172A]",
        className
      )}
      {...rest}
    />
  );
}

export function AeroSegmented<T extends string>({
  options,
  value,
  onChange,
  className,
  label,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("flex rounded-[14px] bg-[#F1F4F9] p-1", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[11px] px-2 text-xs font-semibold transition-all cursor-pointer [&_svg]:size-3.5",
              active ? "bg-white text-[#0F172A] shadow-xs" : "text-[#64748B] hover:text-[#1E293B]"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const toneText: Record<AeroTone, string> = {
  default: "text-[#0F172A]",
  success: "text-[#059669]",
  warning: "text-[#B45309]",
  danger: "text-[#E11D48]",
  primary: "text-[var(--brand-primary)]",
};

const toneSoft: Record<AeroTone, string> = {
  default: "bg-[#F1F4F9] text-[#64748B] border border-[rgba(226,232,240,0.75)]",
  success: "bg-[rgba(16,185,129,0.15)] text-[#059669] border border-[rgba(16,185,129,0.3)]",
  warning: "bg-[rgba(245,158,11,0.2)] text-[#B45309] border border-[rgba(245,158,11,0.4)]",
  danger: "bg-[rgba(244,63,94,0.15)] text-[#E11D48] border border-[rgba(244,63,94,0.3)]",
  primary:
    "bg-[rgba(var(--brand-rgb),0.15)] text-[var(--brand-primary)] border border-[rgba(var(--brand-rgb),0.3)]",
};

export function AeroKpi({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  onClick,
  active,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: IconType;
  tone?: AeroTone;
  onClick?: () => void;
  active?: boolean;
}) {
  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#64748B]">{label}</span>
        {Icon && (
          <span className={cn("flex size-7 items-center justify-center rounded-[10px]", toneSoft[tone])}>
            <Icon className="size-3.5" />
          </span>
        )}
      </div>
      <span className={cn("text-xl font-bold tabular-nums tracking-tight", toneText[tone])}>
        {value}
      </span>
      {hint && <span className="text-xs text-[#64748B]">{hint}</span>}
    </>
  );

  const base = "flex flex-col gap-1 rounded-[20px] border bg-white p-3.5 text-left";
  const cardShadow = { boxShadow: "0 2px 10px rgba(15, 23, 42, 0.03)" };

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        style={cardShadow}
        className={cn(
          base,
          "transition-all hover:border-[#0F172A]/25 cursor-pointer",
          active
            ? "border-[#059669] ring-2 ring-[rgba(16,185,129,0.2)]"
            : "border-[rgba(226,232,240,0.75)]"
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <div style={cardShadow} className={cn(base, "border-[rgba(226,232,240,0.75)]")}>
      {content}
    </div>
  );
}

export function AeroBadge({
  tone = "default",
  className,
  children,
}: {
  tone?: AeroTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-semibold",
        toneSoft[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function AeroDot({ tone }: { tone: AeroTone }) {
  const c = {
    default: "bg-[#64748B]",
    success: "bg-[#059669]",
    warning: "bg-[#B45309]",
    danger: "bg-[#E11D48]",
    primary: "bg-[var(--brand-primary)]",
  }[tone];
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", c)} />;
}

export function AeroSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 animate-in fade-in duration-200"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex max-h-[92dvh] w-full max-w-[440px] flex-col rounded-t-[24px] sm:rounded-[24px] bg-white shadow-xl animate-in slide-in-from-bottom duration-300"
      >
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-2 pt-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="text-base font-bold text-[#0F172A]">{title}</h2>
            {description && <p className="text-xs text-[#64748B]">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#F1F4F9] text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-4">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-[rgba(226,232,240,0.75)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

const inputClass =
  "h-10 w-full rounded-[14px] border border-[rgba(226,232,240,0.9)] bg-[#F1F4F9] px-3.5 text-sm text-[#1E293B] outline-none transition-colors placeholder:text-[#64748B]/70 focus:border-[var(--brand-primary)] focus:bg-white focus:ring-2 focus:ring-[var(--brand-primary)]/15";

export function AeroField({
  label,
  hint,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-semibold text-[#64748B]">
        {label}
      </label>
      <input id={id} className={inputClass} {...rest} />
      {hint && <p className="text-xs text-[#64748B]">{hint}</p>}
    </div>
  );
}

export function AeroTextArea({
  label,
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-semibold text-[#64748B]">
        {label}
      </label>
      <textarea id={id} className={cn(inputClass, "h-auto min-h-20 py-2.5 leading-relaxed")} {...rest} />
    </div>
  );
}

export function AeroSelectField({
  label,
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-semibold text-[#64748B]">
        {label}
      </label>
      <div className="relative">
        <select id={id} className={cn(inputClass, "appearance-none pr-9")} {...rest}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#64748B]" />
      </div>
    </div>
  );
}
