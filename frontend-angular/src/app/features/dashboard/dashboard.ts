import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';

import { DashboardService } from '../../core/services/dashboard';
import {
  DashboardSummary,
  DashboardTasksResponse,
  DashboardTaskQuery,
} from '../../core/models/dashboard.model';

import {
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  DASHBOARD_SORT_OPTIONS,
} from '../../core/constants/task.constants';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit, OnDestroy {
  private readonly dashboardService = inject(DashboardService);
  private readonly router = inject(Router);

  private requestSubscription?: Subscription;

  // Filter options
  readonly statusOptions = STATUS_OPTIONS;
  readonly priorityOptions = PRIORITY_OPTIONS;
  readonly sortOptions = DASHBOARD_SORT_OPTIONS;

  // Dashboard data
  readonly summary = signal<DashboardSummary | null>(null);
  readonly tasksResult = signal<DashboardTasksResponse | null>(null);

  // UI state
  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);

  // Filter and pagination state
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly statusFilter = signal('');
  readonly priorityFilter = signal('');
  readonly sortBy = signal('Deadline');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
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
        title: 'Total Tasks',
        value: data?.totalTasks ?? 0,
        icon: 'layers',
        color: 'indigo',
      },
      {
        title: 'To Do',
        value: data?.toDoCount ?? 0,
        icon: 'clock',
        color: 'blue',
      },
      {
        title: 'In Progress',
        value: data?.inProgressCount ?? 0,
        icon: 'check-square',
        color: 'amber',
      },
      {
        title: 'Completed',
        value: data?.doneCount ?? 0,
        icon: 'check-circle',
        color: 'emerald',
      },
      {
        title: 'High Priority',
        value: data?.highPriorityCount ?? 0,
        icon: 'flame',
        color: 'rose',
      },
      {
        title: 'Overdue',
        value: data?.overdueCount ?? 0,
        icon: 'alert-circle',
        color: 'rose',
      },
      {
        title: 'Due Today',
        value: data?.dueTodayCount ?? 0,
        icon: 'calendar',
        color: 'purple',
      },
      {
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

  /**
   * Loads summary and task data in parallel.
   * A new request cancels the previous request to avoid stale results.
   */
  loadDashboard(): void {
    this.requestSubscription?.unsubscribe();

    this.isLoading.set(true);
    this.error.set(null);

    const query: DashboardTaskQuery = {
      page: this.page(),
      pageSize: this.pageSize(),
      sortBy: this.sortBy(),
      sortDirection: this.sortDirection(),
    };

    if (this.statusFilter()) {
      query.status = this.statusFilter();
    }

    if (this.priorityFilter()) {
      query.priority = this.priorityFilter();
    }

    this.requestSubscription = forkJoin({
      summary: this.dashboardService.getSummary(),
      tasks: this.dashboardService.getTasks(query),
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (result) => {
          this.summary.set(result.summary);
          this.tasksResult.set(result.tasks);
        },
        error: (err: unknown) => {
          this.error.set(this.getErrorMessage(err));
        },
      });
  }

  onStatusChange(value: string): void {
    this.statusFilter.set(value);
    this.page.set(1);
    this.loadDashboard();
  }

  onPriorityChange(value: string): void {
    this.priorityFilter.set(value);
    this.page.set(1);
    this.loadDashboard();
  }

  onSortChange(value: string): void {
    const [sortBy, sortDirection] = value.split('-');

    this.sortBy.set(sortBy);
    this.sortDirection.set(sortDirection === 'desc' ? 'desc' : 'asc');

    this.page.set(1);
    this.loadDashboard();
  }

  onPageChange(newPage: number): void {
    if (newPage < 1) return;

    this.page.set(newPage);
    this.loadDashboard();
  }

  onPageSizeChange(newPageSize: number): void {
    if (newPageSize < 1) return;

    this.pageSize.set(newPageSize);
    this.page.set(1);
    this.loadDashboard();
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
