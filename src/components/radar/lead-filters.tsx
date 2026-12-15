import type { RefObject } from "react";
import { Search } from "lucide-react";
import type { Branch, Lead } from "@/lib/client/api";
import { Kanban, type StatusFilter } from "./kanban";

export interface Filters {
  status: StatusFilter;
  branchId: string;
  search: string;
}

export const EMPTY_FILTERS: Filters = { status: "ALL", branchId: "", search: "" };

export function matchesFilters(lead: Lead, filters: Filters): boolean {
  if (filters.status !== "ALL" && lead.status !== filters.status) return false;
  if (filters.branchId && lead.skillBranchId !== filters.branchId) return false;
  const query = filters.search.trim().toLocaleLowerCase();
  return !query || `${lead.title} ${lead.description} ${lead.platform}`.toLocaleLowerCase().includes(query);
}

interface LeadFiltersProps {
  leads: Lead[];
  branches: Branch[];
  filters: Filters;
  onChange: (filters: Filters) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}

export function LeadFilters({ leads, branches, filters, onChange, searchRef }: LeadFiltersProps) {
  return (
    <div className="radar-filters">
      <div className="search-field">
        <Search size={16} />
        <input
          ref={searchRef}
          value={filters.search}
          onChange={(event) => onChange({ ...filters, search: event.target.value })}
          placeholder="Найти заказ…"
          aria-label="Поиск заказов"
        />
        <kbd>/</kbd>
      </div>
      <Kanban leads={leads} value={filters.status} onChange={(status) => onChange({ ...filters, status })} />
      <select aria-label="Фильтр ветки" value={filters.branchId} onChange={(event) => onChange({ ...filters, branchId: event.target.value })}>
        <option value="">Все ветки навыков</option>
        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      </select>
    </div>
  );
}
