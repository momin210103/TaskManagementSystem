import { Component, DestroyRef, computed, inject, signal } from '@angular/core';

import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { TaskService } from '../../core/services/task';
import { AuthStateService } from '../../core/services/auth-state';
import { SavedFilterService, SavedTaskFilter } from '../../core/services/saved-filter';

import { Task } from '../../core/models/task.model';

import {
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  DASHBOARD_SORT_OPTIONS,
} from '../../core/constants/task.constants';

import { TaskFormModal } from './task-form-modal/task-form-modal';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [CommonModule, TaskFormModal],
  templateUrl: './tasks.html',
  styleUrl: './tasks.scss',
})
export class Tasks {
  private readonly taskService = inject(TaskService);
  private readonly authState = inject(AuthStateService);
  private readonly savedFilterService = inject(SavedFilterService);
  private readonly router = inject(Router, { optional: true });
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  // Modal state
  readonly showTaskForm = signal(false);

  readonly statusOptions = STATUS_OPTIONS;
  readonly priorityOptions = PRIORITY_OPTIONS;
  readonly sortOptions = DASHBOARD_SORT_OPTIONS;
  readonly editingTask = signal<Task | null>(null);

  readonly tasks = signal<Task[]>([]);
  readonly totalCount = signal(0);

  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);

  readonly page = signal(1);
  readonly pageSize = signal(10);

  readonly statusFilter = signal('');
  readonly priorityFilter = signal('');
  readonly deadlineFilter = signal('');
  readonly deadlineFromFilter = signal('');
  readonly overdueOnly = signal(false);
  readonly excludeDone = signal(false);

  readonly sortBy = signal('Deadline');
  readonly sortDirection = signal('asc');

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
      this.excludeDone(),
  );

  readonly deletingTaskId = signal<string | null>(null);
  readonly isDeleting = signal(false);
  readonly updatingTaskId = signal<string | null>(null);

  readonly isAdmin = this.authState.isAdmin;
  readonly isManager = this.authState.isManager;

  readonly canManageTasks = computed(() => this.isAdmin() || this.isManager());

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));

  readonly startItem = computed(() =>
    this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1,
  );

  readonly endItem = computed(() => Math.min(this.page() * this.pageSize(), this.totalCount()));

  constructor() {
    if (this.route) {
      this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
        this.statusFilter.set(params.get('status') ?? '');
        this.priorityFilter.set(params.get('priority') ?? '');
        this.deadlineFilter.set(params.get('deadline') ?? '');
        this.deadlineFromFilter.set(params.get('deadlineFrom') ?? '');
        this.overdueOnly.set(params.get('overdueOnly') === 'true');
        this.excludeDone.set(params.get('excludeDone') === 'true');
        this.page.set(1);
        this.fetchTasks();
      });
    } else {
      this.fetchTasks();
    }
  }

  // Load tasks
  fetchTasks(): void {
    this.isLoading.set(true);
    this.error.set(null);

    this.taskService
      .getTasks({
        page: this.page(),
        pageSize: this.pageSize(),
        status: this.statusFilter() || undefined,
        priority: this.priorityFilter() || undefined,
        deadline: this.deadlineFilter() || undefined,
        deadlineFrom: this.deadlineFromFilter() || undefined,
        overdueOnly: this.overdueOnly() || undefined,
        excludeDone: this.excludeDone() || undefined,
        sortBy: this.sortBy(),
        sortDirection: this.sortDirection(),
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.tasks.set(response.items ?? []);
          this.totalCount.set(response.totalCount ?? 0);
        },
        error: (err) => {
          console.error('Tasks loading error:', err);

          this.error.set(
            err?.error?.detail ?? err?.error?.message ?? err?.message ?? 'Failed to load tasks.',
          );
        },
      });
  }

  clearFilters(): void {
    this.statusFilter.set('');
    this.priorityFilter.set('');
    this.deadlineFilter.set('');
    this.deadlineFromFilter.set('');
    this.overdueOnly.set(false);
    this.excludeDone.set(false);
    this.page.set(1);
    if (this.router && this.route) {
      void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
    } else {
      this.fetchTasks();
    }
  }

  openSaveFilter(): void {
    this.isSavingFilter.set(true);
    this.newFilterName.set(
      this.overdueOnly()
        ? 'Overdue Tasks'
        : this.priorityFilter()
          ? `${this.priorityFilter()} Priority`
          : this.statusFilter() || 'Custom View',
    );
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
      sortDirection: this.sortDirection() === 'desc' ? 'desc' : 'asc',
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
    this.statusFilter.set(filter.status);
    this.priorityFilter.set(filter.priority);
    this.sortBy.set(filter.sortBy);
    this.sortDirection.set(filter.sortDirection);
    this.overdueOnly.set(filter.overdueOnly);
    this.excludeDone.set(filter.excludeDone);
    this.deadlineFilter.set(filter.deadline ?? '');
    this.deadlineFromFilter.set(filter.deadlineFrom ?? '');
    this.page.set(1);
    this.fetchTasks();
  }

  removeSavedFilter(id: string, event: Event): void {
    event.stopPropagation();
    this.savedFilters.set(this.savedFilterService.remove(id));
  }

  // Create task modal
  openCreateTask(): void {
    this.error.set(null);
    this.editingTask.set(null);
    this.showTaskForm.set(true);
  }

  openEditTask(task: Task): void {
    this.error.set(null);
    this.editingTask.set(task);
    this.showTaskForm.set(true);
  }

  closeTaskForm(): void {
    this.showTaskForm.set(false);
    this.editingTask.set(null);
  }

  onTaskCreated(): void {
    this.closeTaskForm();
    this.page.set(1);
    this.fetchTasks();
  }

  // Filters
  onStatusFilterChange(value: string): void {
    this.statusFilter.set(value);
    this.page.set(1);
    this.fetchTasks();
  }

  onPriorityFilterChange(value: string): void {
    this.priorityFilter.set(value);
    this.page.set(1);
    this.fetchTasks();
  }

  onSortChange(value: string): void {
    const [sortBy, sortDirection] = value.split('-');

    this.sortBy.set(sortBy);
    this.sortDirection.set(sortDirection);
    this.page.set(1);

    this.fetchTasks();
  }

  onPageSizeChange(value: string): void {
    this.pageSize.set(Number(value));
    this.page.set(1);
    this.fetchTasks();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) {
      return;
    }

    this.page.set(nextPage);
    this.fetchTasks();
  }

  // Navigation
  viewTask(id: string): void {
    void this.router?.navigate(['/tasks', id]);
  }

  // openEditTask(task: Task): void {
  //   console.log('Edit task:', task.id);
  // }

  // Update status
  updateStatus(task: Task, status: string): void {
    console.log('Selected task:', task);
    console.log('New status:', status);

    if (task.status === status || this.updatingTaskId()) {
      return;
    }

    this.updatingTaskId.set(task.id);
    this.error.set(null);

    this.taskService
      .updateTaskStatus(task.id, status)
      .pipe(finalize(() => this.updatingTaskId.set(null)))
      .subscribe({
        next: (updatedTask) => {
          console.log('API response:', updatedTask);

          this.tasks.update((current) =>
            current.map((item) => (item.id === task.id ? updatedTask : item)),
          );
        },
        error: (err) => {
          console.error('Status update failed:', err);
          console.error('API error response:', err.error);

          this.error.set(
            err?.error?.detail ?? err?.error?.message ?? 'Failed to update task status.',
          );
        },
      });
  }

  // Delete task
  askDeleteTask(taskId: string): void {
    if (!this.canManageTasks()) {
      return;
    }

    this.deletingTaskId.set(taskId);
  }

  cancelDelete(): void {
    if (!this.isDeleting()) {
      this.deletingTaskId.set(null);
    }
  }

  confirmDelete(): void {
    const taskId = this.deletingTaskId();

    if (!taskId || this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);

    this.taskService
      .deleteTask(taskId)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => {
          this.deletingTaskId.set(null);

          if (this.tasks().length === 1 && this.page() > 1) {
            this.page.update((currentPage) => currentPage - 1);
          }

          this.fetchTasks();
        },
        error: (err) => {
          this.error.set(err?.error?.detail ?? err?.error?.message ?? 'Failed to delete task.');
        },
      });
  }

  // Helpers
  getStatusLabel(status: string): string {
    return this.statusOptions.find((option) => option.value === status)?.label ?? status;
  }

  formatDate(value: string | null | undefined): string {
    if (!value) {
      return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return '—';
    }

    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  trackByTaskId(_index: number, task: Task): string {
    return task.id;
  }
}
