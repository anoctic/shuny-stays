export interface BrandPreset {
  name: string;
  primary: string;
  deep: string;
  soft: string;
  rgb: string;
}

export const BRAND_PRESETS: BrandPreset[] = [
  { name: "Indigo", primary: "#4F46E5", deep: "#4338CA", soft: "#EEF2FF", rgb: "79, 70, 229" },
  { name: "Emerald", primary: "#059669", deep: "#047857", soft: "#ECFDF5", rgb: "5, 150, 105" },
  { name: "Sky Blue", primary: "#0284C7", deep: "#0369A1", soft: "#F0F9FF", rgb: "2, 132, 199" },
  { name: "Violet", primary: "#7C3AED", deep: "#6D28D9", soft: "#F5F3FF", rgb: "124, 58, 237" },
  { name: "Rose", primary: "#E11D48", deep: "#BE123C", soft: "#FFF1F2", rgb: "225, 29, 72" },
  { name: "Amber", primary: "#D97706", deep: "#B45309", soft: "#FFFBEB", rgb: "217, 119, 6" },
  { name: "Dark Slate", primary: "#1E293B", deep: "#0F172A", soft: "#F1F5F9", rgb: "30, 41, 59" },
];

export function resolveBrandPreset(hex?: string | null): BrandPreset {
  const clean = (hex || "").trim();
  const matched = BRAND_PRESETS.find((p) => p.primary.toLowerCase() === clean.toLowerCase());
  if (matched) return matched;

  const match = clean.match(/^#?([0-9a-f]{6})$/i);
  if (!match) return BRAND_PRESETS[0];

  const int = parseInt(match[1], 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;

  const dr = Math.max(0, Math.round(r * 0.82));
  const dg = Math.max(0, Math.round(g * 0.82));
  const db = Math.max(0, Math.round(b * 0.82));
  const deep = `#${[dr, dg, db].map((v) => v.toString(16).padStart(2, "0")).join("")}`;

  return {
    name: "Custom",
    primary: `#${match[1].toUpperCase()}`,
    deep,
    soft: `rgba(${r}, ${g}, ${b}, 0.1)`,
    rgb: `${r}, ${g}, ${b}`,
  };
}
