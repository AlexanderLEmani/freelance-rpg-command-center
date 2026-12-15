import { AiActions } from "./ai-actions";
import type { RoleTabProps } from "./types";

export function ScoutTab(props: RoleTabProps) {
  return (
    <AiActions
      {...props}
      role="scout"
      monospace
      editorLabel="JSON оценки"
      hint="Вставьте JSON из ответа нейросети и сохраните: оценка, вывод и кейс подставятся в «Быстрый разбор». XP начисляется после кнопки «Оценить»."
      placeholder="Вставьте JSON с полями score, summary, redFlags и recommendedCaseId…"
    />
  );
}
