import { AiActions } from "./ai-actions";
import type { RoleTabProps } from "./types";

export function DeveloperTab(props: RoleTabProps) {
  return (
    <AiActions
      {...props}
      role="developer"
      hint="Мини-ТЗ, структура файлов, edge cases и стартовый промпт для Cursor или Claude. Учитывает отправленный отклик и заметки."
    />
  );
}
