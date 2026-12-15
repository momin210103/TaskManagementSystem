import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';

import { DashboardService } from '../../core/services/dashboard';
import { SavedFilterService, SavedTaskFilter } from '../../core/services/saved-filter';
import {
  DashboardAnalytics,
  DashboardSummary,
  DashboardTasksResponse,
  DashboardTaskQuery,
} from '../../core/models/dashboard.model';

import {
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  DASHBOARD_SORT_OPTIONS,
} from '../../core/constants/task.constants';
import { DashboardCharts } from './dashboard-charts/dashboard-charts';

type KpiFilterKey =
  | 'total'
  | 'todo'
  | 'inProgress'
  | 'done'
  | 'highPriority'
  | 'overdue'
  | 'dueToday'
  | 'upcoming';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, DashboardCharts],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit, OnDestroy {
  private readonly dashboardService = inject(DashboardService);
  private readonly savedFilterService = inject(SavedFilterService);
  private readonly router = inject(Router);

  private requestSubscription?: Subscription;

  // Filter options
  readonly statusOptions = STATUS_OPTIONS;
  readonly priorityOptions = PRIORITY_OPTIONS;
  readonly sortOptions = DASHBOARD_SORT_OPTIONS;

  // Dashboard data
  readonly summary = signal<DashboardSummary | null>(null);
  readonly analytics = signal<DashboardAnalytics | null>(null);
  readonly tasksResult = signal<DashboardTasksResponse | null>(null);

  // UI state
  readonly isLoading = signal(true);
  readonly isLoadingTasks = signal(false);
  readonly error = signal<string | null>(null);

  // Filter and pagination state
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly statusFilter = signal('');
  readonly priorityFilter = signal('');
  readonly deadlineFilter = signal('');
  readonly deadlineFromFilter = signal('');
  readonly overdueOnly = signal(false);
  readonly excludeDone = signal(false);
  readonly activeKpiKey = signal<KpiFilterKey | null>(null);
  readonly sortBy = signal('Deadline');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');

  // Saved filter state
  readonly savedFilters = signal<SavedTaskFilter[]>(this.savedFilterService.getAll());
  readonly isSavingFilter = signal(false);
  readonly newFilterName = signal('');

  readonly hasActiveFilters = computed(
    () =>
      !!this.statusFilter() ||
      !!this.priorityFilter() ||
      !!this.deadlineFilter() ||
      !!this.deadlineFromFilter() ||
      this.overdueOnly() ||
      this.excludeDone() ||
      !!this.activeKpiKey(),
  );

  readonly activeFilterLabel = computed(() => {
    switch (this.activeKpiKey()) {
      case 'todo':
        return 'To Do';
      case 'inProgress':
        return 'In Progress';
      case 'done':
        return 'Completed';
      case 'highPriority':
        return 'High Priority';
      case 'overdue':
        return 'Overdue';
      case 'dueToday':
        return 'Due Today';
      case 'upcoming':
        return 'Upcoming';
      case 'total':
        return 'All Tasks';
      default: {
        const parts: string[] = [];
        if (this.statusFilter()) parts.push(`Status: ${this.statusFilter()}`);
        if (this.priorityFilter()) parts.push(`Priority: ${this.priorityFilter()}`);
        if (this.overdueOnly()) parts.push('Overdue Only');
        return parts.join(' · ');
      }
    }
  });

  readonly totalPages = computed(() => {
    const totalCount = this.tasksResult()?.totalCount ?? 0;
    return Math.max(1, Math.ceil(totalCount / this.pageSize()));
  });

  readonly endItem = computed(() => {
    const totalCount = this.tasksResult()?.totalCount ?? 0;
    return Math.min(this.page() * this.pageSize(), totalCount);
  });

  // Summary cards
  readonly statCards = computed(() => {
    const data = this.summary();

    return [
      {
        key: 'total' as KpiFilterKey,
        title: 'Total Tasks',
        value: data?.totalTasks ?? 0,
        icon: 'layers',
        color: 'indigo',
      },
      {
        key: 'todo' as KpiFilterKey,
        title: 'To Do',
        value: data?.toDoCount ?? 0,
        icon: 'clock',
        color: 'blue',
      },
      {
        key: 'inProgress' as KpiFilterKey,
        title: 'In Progress',
        value: data?.inProgressCount ?? 0,
        icon: 'check-square',
        color: 'amber',
      },
      {
        key: 'done' as KpiFilterKey,
        title: 'Completed',
        value: data?.doneCount ?? 0,
        icon: 'check-circle',
        color: 'emerald',
      },
      {
        key: 'highPriority' as KpiFilterKey,
        title: 'High Priority',
        value: data?.highPriorityCount ?? 0,
        icon: 'flame',
        color: 'rose',
      },
      {
        key: 'overdue' as KpiFilterKey,
        title: 'Overdue',
        value: data?.overdueCount ?? 0,
        icon: 'alert-circle',
        color: 'rose',
      },
      {
        key: 'dueToday' as KpiFilterKey,
        title: 'Due Today',
        value: data?.dueTodayCount ?? 0,
        icon: 'calendar',
        color: 'purple',
      },
      {
        key: 'upcoming' as KpiFilterKey,
        title: 'Upcoming',
        value: data?.upcomingCount ?? 0,
        icon: 'arrow-up-right',
        color: 'teal',
      },
    ];
  });

  ngOnInit(): void {
    this.loadDashboard();
  }

  ngOnDestroy(): void {
    this.requestSubscription?.unsubscribe();
  }

  private buildTaskQuery(): DashboardTaskQuery {
    const query: DashboardTaskQuery = {
      page: this.page(),
      pageSize: this.pageSize(),
      sortBy: this.sortBy(),
      sortDirection: this.sortDirection(),
    };

    if (this.statusFilter()) query.status = this.statusFilter();
    if (this.priorityFilter()) query.priority = this.priorityFilter();
    if (this.deadlineFilter()) query.deadline = this.deadlineFilter();
    if (this.deadlineFromFilter()) query.deadlineFrom = this.deadlineFromFilter();
    if (this.overdueOnly()) query.overdueOnly = true;
    if (this.excludeDone()) query.excludeDone = true;

    return query;
  }

  /**
   * Loads summary, analytics charts, and task data in parallel.
   * A new request cancels the previous request to avoid stale results.
   */
  loadDashboard(): void {
    this.requestSubscription?.unsubscribe();

    this.isLoading.set(true);
    this.error.set(null);

    this.requestSubscription = forkJoin({
      summary: this.dashboardService.getSummary(),
      analytics: this.dashboardService.getAnalytics(),
      tasks: this.dashboardService.getTasks(this.buildTaskQuery()),
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (result) => {
          this.summary.set(result.summary);
          this.analytics.set(result.analytics);
          this.tasksResult.set(result.tasks);
        },
        error: (err: unknown) => {
          this.error.set(this.getErrorMessage(err));
        },
      });
  }

  loadTasksOnly(): void {
    this.requestSubscription?.unsubscribe();
    this.isLoadingTasks.set(true);
    this.error.set(null);

    this.requestSubscription = this.dashboardService
      .getTasks(this.buildTaskQuery())
      .pipe(finalize(() => this.isLoadingTasks.set(false)))
      .subscribe({
        next: (tasks) => {
          this.tasksResult.set(tasks);
        },
        error: (err: unknown) => {
          this.error.set(this.getErrorMessage(err));
        },
      });
  }

  onKpiCardClick(key: KpiFilterKey): void {
    // Clicking the already active KPI card clears the KPI filter
    if (this.activeKpiKey() === key && key !== 'total') {
      this.clearAllFilters();
      return;
    }

    this.resetFilterSignals();
    this.activeKpiKey.set(key);

    const todayIso = this.formatIsoDateUtc(0);
    const tomorrowIso = this.formatIsoDateUtc(1);

    switch (key) {
      case 'total':
        this.activeKpiKey.set(null);
        break;
      case 'todo':
        this.statusFilter.set('ToDo');
        break;
      case 'inProgress':
        this.statusFilter.set('InProgress');
        break;
      case 'done':
        this.statusFilter.set('Done');
        break;
      case 'highPriority':
        this.priorityFilter.set('High');
        break;
      case 'overdue':
        this.overdueOnly.set(true);
        break;
      case 'dueToday':
        this.deadlineFilter.set(todayIso);
        this.excludeDone.set(true);
        break;
      case 'upcoming':
        this.deadlineFromFilter.set(tomorrowIso);
        this.excludeDone.set(true);
        break;
    }

    this.page.set(1);
    this.loadTasksOnly();
  }

  onChartStatusSelected(status: string): void {
    this.resetFilterSignals();
    this.statusFilter.set(status);
    this.page.set(1);
    this.loadTasksOnly();
  }

  onChartPrioritySelected(priority: string): void {
    this.resetFilterSignals();
    this.priorityFilter.set(priority);
    this.page.set(1);
    this.loadTasksOnly();
  }

  clearAllFilters(): void {
    this.resetFilterSignals();
    this.page.set(1);
    this.loadTasksOnly();
  }

  openInTasksPage(): void {
    const queryParams: Record<string, string> = {};
    if (this.statusFilter()) queryParams['status'] = this.statusFilter();
    if (this.priorityFilter()) queryParams['priority'] = this.priorityFilter();
    if (this.deadlineFilter()) queryParams['deadline'] = this.deadlineFilter();
    if (this.deadlineFromFilter()) queryParams['deadlineFrom'] = this.deadlineFromFilter();
    if (this.overdueOnly()) queryParams['overdueOnly'] = 'true';
    if (this.excludeDone()) queryParams['excludeDone'] = 'true';

    void this.router.navigate(['/tasks'], { queryParams });
  }

  openSaveFilter(): void {
    this.isSavingFilter.set(true);
    this.newFilterName.set(this.activeFilterLabel() || 'Custom View');
  }

  cancelSaveFilter(): void {
    this.isSavingFilter.set(false);
    this.newFilterName.set('');
  }

  confirmSaveFilter(): void {
    const name = this.newFilterName().trim();
    if (!name) return;

    const updated = this.savedFilterService.save({
      name,
      status: this.statusFilter(),
      priority: this.priorityFilter(),
      sortBy: this.sortBy(),
      sortDirection: this.sortDirection(),
      overdueOnly: this.overdueOnly(),
      excludeDone: this.excludeDone(),
      deadline: this.deadlineFilter() || undefined,
      deadlineFrom: this.deadlineFromFilter() || undefined,
    });

    this.savedFilters.set(updated);
    this.isSavingFilter.set(false);
    this.newFilterName.set('');
  }

  applySavedFilter(filter: SavedTaskFilter): void {
    this.resetFilterSignals();
    this.statusFilter.set(filter.status);
    this.priorityFilter.set(filter.priority);
    this.sortBy.set(filter.sortBy);
    this.sortDirection.set(filter.sortDirection);
    this.overdueOnly.set(filter.overdueOnly);
    this.excludeDone.set(filter.excludeDone);
    this.deadlineFilter.set(filter.deadline ?? '');
    this.deadlineFromFilter.set(filter.deadlineFrom ?? '');
    this.page.set(1);
    this.loadTasksOnly();
  }

  removeSavedFilter(id: string, event: Event): void {
    event.stopPropagation();
    this.savedFilters.set(this.savedFilterService.remove(id));
  }

  private resetFilterSignals(): void {
    this.activeKpiKey.set(null);
    this.statusFilter.set('');
    this.priorityFilter.set('');
    this.deadlineFilter.set('');
    this.deadlineFromFilter.set('');
    this.overdueOnly.set(false);
    this.excludeDone.set(false);
  }

  private formatIsoDateUtc(offsetDays: number): string {
    const now = new Date();
    const utc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays));
    return utc.toISOString().slice(0, 10);
  }

  onStatusChange(value: string): void {
    this.activeKpiKey.set(null);
    this.statusFilter.set(value);
    this.page.set(1);
    this.loadTasksOnly();
  }

  onPriorityChange(value: string): void {
    this.activeKpiKey.set(null);
    this.priorityFilter.set(value);
    this.page.set(1);
    this.loadTasksOnly();
  }

  onSortChange(value: string): void {
    const [sortBy, sortDirection] = value.split('-');

    this.sortBy.set(sortBy);
    this.sortDirection.set(sortDirection === 'desc' ? 'desc' : 'asc');

    this.page.set(1);
    this.loadTasksOnly();
  }

  onPageChange(newPage: number): void {
    if (newPage < 1) return;

    this.page.set(newPage);
    this.loadTasksOnly();
  }

  onPageSizeChange(newPageSize: number): void {
    if (newPageSize < 1) return;

    this.pageSize.set(newPageSize);
    this.page.set(1);
    this.loadTasksOnly();
  }

  retry(): void {
    this.loadDashboard();
  }

  dismissError(): void {
    this.error.set(null);
  }

  openTask(taskId: string): void {
    this.router.navigate(['/tasks', taskId]);
  }

  formatDate(value: string | null): string {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  }

  private getErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null) {
      const apiError = error as {
        error?: { message?: string; detail?: string };
        message?: string;
      };

      return (
        apiError.error?.message ||
        apiError.error?.detail ||
        apiError.message ||
        'Failed to load dashboard data.'
      );
    }

    return 'Failed to load dashboard data.';
  }
}
