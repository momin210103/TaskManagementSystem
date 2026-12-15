import { Injectable, inject } from '@angular/core';
import { AuthStateService } from './auth-state';

export interface SavedTaskFilter {
  id: string;
  name: string;
  status: string;
  priority: string;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
  overdueOnly: boolean;
  excludeDone: boolean;
  deadline?: string;
  deadlineFrom?: string;
}

@Injectable({
  providedIn: 'root',
})
export class SavedFilterService {
  private readonly authState = inject(AuthStateService);

  private getStorageKey(): string {
    const userId = this.authState.user()?.id ?? 'anonymous';
    return `tm_saved_filters_${userId}`;
  }

  getAll(): SavedTaskFilter[] {
    try {
      const raw = localStorage.getItem(this.getStorageKey());
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SavedTaskFilter[]) : [];
    } catch {
      return [];
    }
  }

  save(filter: Omit<SavedTaskFilter, 'id'>): SavedTaskFilter[] {
    const current = this.getAll();
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const next = [...current, { ...filter, id }];
    localStorage.setItem(this.getStorageKey(), JSON.stringify(next));
    return next;
  }

  remove(id: string): SavedTaskFilter[] {
    const next = this.getAll().filter((item) => item.id !== id);
    localStorage.setItem(this.getStorageKey(), JSON.stringify(next));
    return next;
  }
}
