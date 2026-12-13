import type { LucideIcon, LucideProps } from "lucide-react";
import {
  Apple, Bird, Candy, Cat, Cloud, CupSoda, Droplet, Droplets, Fish, Flower2, Hand,
  Heart, Leaf, Moon, Pill, Rabbit, Rocket, Shield, Smile, Sparkles, Star, Sun,
  Syringe, Tablets, Utensils, Wind, Zap, CircleSlash,
} from "lucide-react";
import { forwardRef } from "react";
import type { ConditionKey, RouteKey } from "@/lib/types";

/** Oral syringe: a plunger syringe with no needle, for liquid given by mouth. */
export const OralSyringe = forwardRef<SVGSVGElement, LucideProps>(function OralSyringe(
  { size = 24, color = "currentColor", strokeWidth = 2, className, ...rest },
  ref,
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...rest}
    >
      <g transform="rotate(-45 12 12)">
        <rect x="4" y="9" width="11" height="6" rx="1.5" />
        <path d="M2 12h2" />
        <path d="M15 12h5" />
        <path d="M20 9v6" />
        <path d="M7.5 9v2.5M10.5 9v2.5" />
      </g>
    </svg>
  );
}) as unknown as LucideIcon;

export const ROUTES: Record<RouteKey, { label: string; Icon: LucideIcon; hint: string }> = {
  capsule: { label: "קפסולה", Icon: Pill, hint: "בליעה" },
  tablet: { label: "טבליה", Icon: Tablets, hint: "בליעה / לעיסה" },
  oral_syringe: { label: "מזרק לפה", Icon: OralSyringe, hint: "נוזל" },
  subcutaneous: { label: "זריקה תת־עורית", Icon: Syringe, hint: "זריקה" },
  liquid: { label: "סירופ", Icon: CupSoda, hint: "כוסית / כפית" },
  drops: { label: "טיפות", Icon: Droplets, hint: "עיניים / אוזניים / אף" },
  inhaler: { label: "משאף", Icon: Wind, hint: "אינהלציה" },
  ointment: { label: "משחה", Icon: Hand, hint: "על העור" },
};

export const ROUTE_ORDER: RouteKey[] = [
  "capsule", "tablet", "oral_syringe", "subcutaneous", "liquid", "drops", "inhaler", "ointment",
];

export const CONDITIONS: Record<ConditionKey, { label: string; Icon: LucideIcon | null }> = {
  none: { label: "בלי תנאי", Icon: null },
  with_food: { label: "עם אוכל", Icon: Utensils },
  empty_stomach: { label: "על קיבה ריקה", Icon: CircleSlash },
};

/** Ten colors that stay distinct; every med also has an icon so color is never the only cue. */
export const COLORS: Record<string, { label: string; hex: string; soft: string }> = {
  // Earthy, warm versions of the ten colors, tuned to the linen-and-eucalyptus look but still easy to tell apart.
  red: { label: "אדום", hex: "#D2483A", soft: "#F8DFD8" },
  orange: { label: "כתום", hex: "#E07B2E", soft: "#F9E5D0" },
  yellow: { label: "צהוב", hex: "#D4A21F", soft: "#F7EDCB" },
  green: { label: "ירוק", hex: "#4A9468", soft: "#DDEDDF" },
  mint: { label: "מנטה", hex: "#2A9D8F", soft: "#D7EEEA" },
  sky: { label: "תכלת", hex: "#3B93C4", soft: "#DCEBF3" },
  blue: { label: "כחול", hex: "#2F5FA8", soft: "#DEE5F2" },
  indigo: { label: "סגול כהה", hex: "#5B4FA6", soft: "#E5E2F3" },
  purple: { label: "סגול", hex: "#9B4FB4", soft: "#F0E1F3" },
  pink: { label: "ורוד", hex: "#D94A72", soft: "#F8DEE5" },
};

export const MED_ICONS: Record<string, LucideIcon> = {
  pill: Pill,
  heart: Heart,
  star: Star,
  sun: Sun,
  moon: Moon,
  droplet: Droplet,
  leaf: Leaf,
  sparkles: Sparkles,
  shield: Shield,
  zap: Zap,
  cloud: Cloud,
  flower: Flower2,
  apple: Apple,
  smile: Smile,
  rabbit: Rabbit,
  cat: Cat,
  fish: Fish,
  bird: Bird,
  rocket: Rocket,
  candy: Candy,
};

export function colorOf(key: string) {
  return COLORS[key] ?? COLORS.blue;
}

export function iconOf(key: string): LucideIcon {
  return MED_ICONS[key] ?? Pill;
}
