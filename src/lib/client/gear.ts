import { canEquip, gearState } from "@/lib/gear/rules";
import type { Gear } from "./api";

/** Локально отмечает пункт и пересчитывает состояние слота так же, как это делает сервер. */
export function toggleChecklist(item: Gear, id: string, done: boolean): Gear {
  const checklist = item.checklist.map((entry) => (entry.id === id ? { ...entry, done } : entry));
  return { ...item, checklist, state: gearState({ equippedAt: item.equippedAt, checklist }), canEquip: canEquip(checklist) };
}

export function shortDate(value: string): string {
  return new Date(value).toLocaleDateString("ru", { day: "numeric", month: "short", year: "numeric" });
}
