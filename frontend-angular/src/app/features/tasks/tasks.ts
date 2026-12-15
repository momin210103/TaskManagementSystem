import { Component, computed, inject, signal } from '@angular/core';

import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { TaskService } from '../../core/services/task';
import { AuthStateService } from '../../core/services/auth-state';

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
  private readonly router = inject(Router);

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

  readonly sortBy = signal('Deadline');
  readonly sortDirection = signal('asc');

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
    this.fetchTasks();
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
    this.router.navigate(['/tasks', id]);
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
