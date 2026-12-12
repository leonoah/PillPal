import { colorOf, iconOf } from "./icons";
import type { Medication } from "@/lib/types";

export function MedBadge({
  med,
  size = 48,
  solid = false,
}: {
  med: Pick<Medication, "color" | "icon">;
  size?: number;
  solid?: boolean;
}) {
  const c = colorOf(med.color);
  const Icon = iconOf(med.icon);
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-[30%]"
      style={{ width: size, height: size, background: solid ? c.hex : c.soft }}
      aria-hidden
    >
      <Icon size={size * 0.52} color={solid ? "white" : c.hex} strokeWidth={2.2} />
    </div>
  );
}
