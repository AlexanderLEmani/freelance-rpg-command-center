import { Gem, HardHat, Shield, Shirt, Sword, Wind, type LucideIcon } from "lucide-react";
import type { Gear } from "@/lib/client/api";
import { Badge } from "@/components/ui/badge";

export const SLOT_ICONS: Record<Gear["slot"], LucideIcon> = {
  HELMET: HardHat,
  WEAPON: Sword,
  SHIELD: Shield,
  ARMOR: Shirt,
  CLOAK: Wind,
  AMULET: Gem,
};

const STATE_LABELS: Record<Gear["state"], string> = {
  LOCKED: "Не открыто",
  IN_PROGRESS: "В процессе",
  EQUIPPED: "EQUIPPED",
};

export function GearStateBadge({ state }: { state: Gear["state"] }) {
  return <Badge tone={`gear-${state.toLowerCase()}`}>{STATE_LABELS[state]}</Badge>;
}
