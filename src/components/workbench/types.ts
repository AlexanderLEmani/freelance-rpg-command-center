import type { Case, Lead, Profile, Progress } from "@/lib/client/api";
import type { Role } from "@/lib/client/leads";

export type RunAction = (name: string, work: () => Promise<void>) => Promise<void>;

/** Применяет ответ мутации: обновляет заказ в Radar, прогресс в HUD и показывает начисленный XP. */
export type ApplyResult = (result: { project?: Lead; progress?: Progress }, message: string, isSample?: boolean) => void;

export interface RoleTabProps {
  lead: Lead;
  profile: Profile;
  cases: Case[];
  draft: string;
  dirty: boolean;
  pending: string;
  run: RunAction;
  onEdit: (role: Role, value: string) => void;
  onAdopt: (updated: Lead, role: Role) => void;
  onApply: ApplyResult;
}
