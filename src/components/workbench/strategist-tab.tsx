import { Send } from "lucide-react";
import { canConfirmProposal } from "@/lib/client/leads";
import { Button } from "@/components/ui/button";
import { AiActions } from "./ai-actions";
import type { RoleTabProps } from "./types";

export function StrategistTab({ onRequestSend, ...props }: RoleTabProps & { onRequestSend: () => void }) {
  const { lead, cases, draft, pending } = props;
  const sent = lead.proposalSentAt !== null;
  const realCase = cases.find((item) => item.id === lead.recommendedCaseId && !item.isSample);
  return (
    <AiActions {...props} role="strategist" hint="Скопируйте промпт, вставьте ответ веб-чата, отредактируйте и сохраните. Отправляете на площадке вы сами.">
      <div className="quest-action">
        <div>
          <strong>{sent ? "Отклик уже отправлен" : "Следующий ход — за вами"}</strong>
          <p>
            {sent
              ? `Отправка подтверждена ${new Date(lead.proposalSentAt!).toLocaleString("ru")}. Ждите ответа клиента и переведите заказ в «Диалог».`
              : realCase
                ? `Отправьте текст на площадке и подтвердите. Кейс «${realCase.title}» засчитает отклик в дейлик «Снайпер».`
                : "Отправьте текст на площадке и подтвердите. Без реального кейса в разборе отклик не идёт в дейлик «Снайпер»."}
          </p>
        </div>
        <Button
          variant="reward"
          disabled={Boolean(pending) || !draft.trim() || !canConfirmProposal(lead)}
          icon={<Send size={16} />}
          onClick={onRequestSend}
        >
          Я отправил отклик вручную (+25 XP)
        </Button>
      </div>
    </AiActions>
  );
}
