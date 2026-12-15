import type { RefObject } from "react";
import { ArrowUpRight, Radar, RefreshCw, Search } from "lucide-react";
import type { Branch, Lead } from "@/lib/client/api";
import { isHot } from "@/lib/client/leads";
import { Button } from "@/components/ui/button";
import { LeadCard } from "./lead-card";
import { EMPTY_FILTERS, LeadFilters, matchesFilters, type Filters } from "./lead-filters";

export interface SyncControls {
  syncing: boolean;
  branchId: string;
  onBranchChange: (id: string) => void;
  onSync: () => void;
  autoSync: boolean;
  autoSyncBusy: boolean;
  onAutoSyncChange: (enabled: boolean) => void;
  skillFilterCount: number;
}

interface LeadRadarProps {
  leads: Lead[];
  branches: Branch[];
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  selectionLocked: boolean;
  now: number;
  searchRef: RefObject<HTMLInputElement | null>;
  sync: SyncControls;
  onQuickPaste: () => void;
}

export function LeadRadar({ leads, branches, filters, onFiltersChange, selectedId, onSelect, selectionLocked, now, searchRef, sync, onQuickPaste }: LeadRadarProps) {
  const visible = leads.filter((lead) => matchesFilters(lead, filters));
  return (
    <aside className="radar" aria-label="Лента заказов">
      <div className="radar-title">
        <h2><Radar size={19} /> Lead Radar <span>{leads.length}</span></h2>
        <span className="eyebrow">LIVE FEED</span>
      </div>
      <LeadFilters leads={leads} branches={branches} filters={filters} onChange={onFiltersChange} searchRef={searchRef} />
      <SyncPanel branches={branches} sync={sync} />
      <div className="lead-list">
        {visible.length === 0 ? (
          <div className="empty">
            <Search size={28} />
            <h3>{leads.length ? "Ничего не найдено" : "Начните с одного заказа"}</h3>
            <p>{leads.length ? "Измените фильтры или поисковый запрос." : "Добавьте текст через Quick-Paste или синхронизируйте Freelancehunt."}</p>
            <Button onClick={() => (leads.length ? onFiltersChange(EMPTY_FILTERS) : onQuickPaste())}>
              {leads.length ? "Сбросить фильтры" : "Добавить заказ"}
            </Button>
          </div>
        ) : (
          visible.map((lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              branch={branches.find((branch) => branch.id === lead.skillBranchId)}
              hot={isHot(lead, now)}
              selected={lead.id === selectedId}
              disabled={selectionLocked}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
      <div className="radar-footer">
        Показано {visible.length} из {leads.length}
        <span>Решение остаётся за вами <ArrowUpRight size={12} /></span>
      </div>
    </aside>
  );
}

function SyncPanel({ branches, sync }: { branches: Branch[]; sync: SyncControls }) {
  return (
    <div className="sync-panel">
      <div>
        <label>
          Ветка для новых заказов Freelancehunt
          <select value={sync.branchId} onChange={(event) => sync.onBranchChange(event.target.value)} disabled={sync.syncing}>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </label>
        <Button className="sync-button" loading={sync.syncing} disabled={!sync.branchId} icon={<RefreshCw size={14} />} onClick={sync.onSync}>
          Синхронизировать Freelancehunt
        </Button>
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={sync.autoSync} disabled={sync.autoSyncBusy} onChange={(event) => sync.onAutoSyncChange(event.target.checked)} />
        Каждые 10 минут, пока открыт Radar
      </label>
      <p className="hint">
        {sync.skillFilterCount
          ? `Фильтр по ${sync.skillFilterCount} ID навыков из Арсенала.`
          : "Без фильтра навыков: настройте ID навыков Freelancehunt в Арсенале."}
      </p>
    </div>
  );
}
