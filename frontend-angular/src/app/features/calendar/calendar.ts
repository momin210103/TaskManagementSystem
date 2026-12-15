import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { PRIORITY_OPTIONS, STATUS_OPTIONS } from '../../core/constants/task.constants';
import { Task } from '../../core/models/task.model';
import { TaskService } from '../../core/services/task';

interface CalendarDayCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  tasks: Task[];
}

interface TimelineGroup {
  isoDate: string;
  label: string;
  isOverdue: boolean;
  isToday: boolean;
  tasks: Task[];
}

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './calendar.html',
  styleUrl: './calendar.scss',
})
export class Calendar implements OnInit {
  private readonly taskService = inject(TaskService);
  private readonly router = inject(Router);

  readonly statusOptions = STATUS_OPTIONS;
  readonly priorityOptions = PRIORITY_OPTIONS;
  readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  readonly viewMode = signal<'month' | 'timeline'>('month');
  readonly currentMonthDate = signal<Date>(this.startOfMonth(new Date()));

  readonly statusFilter = signal('');
  readonly priorityFilter = signal('');

  readonly tasks = signal<Task[]>([]);
  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);

  readonly selectedTask = signal<Task | null>(null);
  readonly isUpdatingStatus = signal(false);
  readonly expandedDays = signal<Set<string>>(new Set());

  readonly todayIso = this.toIsoDate(new Date());

  readonly monthLabel = computed(() =>
    new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
      this.currentMonthDate(),
    ),
  );

  readonly gridDateRange = computed(() => {
    const monthStart = this.currentMonthDate();
    const startOffset = monthStart.getDay();
    const gridStart = new Date(
      monthStart.getFullYear(),
      monthStart.getMonth(),
      1 - startOffset,
    );
    const gridEnd = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + 41,
    );

    return {
      gridStart,
      gridEnd,
      fromIso: this.toIsoDate(gridStart),
      toIso: this.toIsoDate(gridEnd),
    };
  });

  readonly calendarDays = computed<CalendarDayCell[]>(() => {
    const { gridStart } = this.gridDateRange();
    const activeMonth = this.currentMonthDate().getMonth();
    const tasksByDay = new Map<string, Task[]>();

    for (const task of this.tasks()) {
      const key = (task.deadline ?? '').slice(0, 10);
      if (!key) continue;
      const list = tasksByDay.get(key) ?? [];
      list.push(task);
      tasksByDay.set(key, list);
    }

    const cells: CalendarDayCell[] = [];
    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i,
      );
      const isoDate = this.toIsoDate(cellDate);
      cells.push({
        isoDate,
        dayNumber: cellDate.getDate(),
        inCurrentMonth: cellDate.getMonth() === activeMonth,
        isToday: isoDate === this.todayIso,
        tasks: tasksByDay.get(isoDate) ?? [],
      });
    }

    return cells;
  });

  readonly timelineGroups = computed<TimelineGroup[]>(() => {
    const grouped = new Map<string, Task[]>();

    for (const task of this.tasks()) {
      const key = (task.deadline ?? '').slice(0, 10);
      if (!key) continue;
      const existing = grouped.get(key) ?? [];
      existing.push(task);
      grouped.set(key, existing);
    }

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([isoDate, dayTasks]) => ({
        isoDate,
        label: this.formatFullDate(isoDate),
        isOverdue: isoDate < this.todayIso && dayTasks.some((t) => t.status !== 'Done'),
        isToday: isoDate === this.todayIso,
        tasks: dayTasks,
      }));
  });

  ngOnInit(): void {
    this.loadTasks();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.selectedTask()) {
      this.closeDrawer();
    }
  }

  loadTasks(): void {
    this.isLoading.set(true);
    this.error.set(null);

    const range = this.gridDateRange();

    this.taskService
      .getTasks({
        page: 1,
        pageSize: 100,
        status: this.statusFilter() || undefined,
        priority: this.priorityFilter() || undefined,
        deadlineFrom: range.fromIso,
        deadlineTo: range.toIso,
        sortBy: 'Deadline',
        sortDirection: 'asc',
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.tasks.set(response.items ?? []);
        },
        error: (err) => {
          this.error.set(
            err?.error?.detail ?? err?.error?.message ?? err?.message ?? 'Failed to load calendar tasks.',
          );
        },
      });
  }

  previousMonth(): void {
    const current = this.currentMonthDate();
    this.currentMonthDate.set(new Date(current.getFullYear(), current.getMonth() - 1, 1));
    this.loadTasks();
  }

  nextMonth(): void {
    const current = this.currentMonthDate();
    this.currentMonthDate.set(new Date(current.getFullYear(), current.getMonth() + 1, 1));
    this.loadTasks();
  }

  goToToday(): void {
    this.currentMonthDate.set(this.startOfMonth(new Date()));
    this.loadTasks();
  }

  onStatusFilterChange(value: string): void {
    this.statusFilter.set(value);
    this.loadTasks();
  }

  onPriorityFilterChange(value: string): void {
    this.priorityFilter.set(value);
    this.loadTasks();
  }

  toggleExpandDay(isoDate: string, event: Event): void {
    event.stopPropagation();
    this.expandedDays.update((current) => {
      const next = new Set(current);
      if (next.has(isoDate)) {
        next.delete(isoDate);
      } else {
        next.add(isoDate);
      }
      return next;
    });
  }

  isDayExpanded(isoDate: string): boolean {
    return this.expandedDays().has(isoDate);
  }

  openTaskDrawer(task: Task): void {
    this.selectedTask.set(task);
  }

  closeDrawer(): void {
    this.selectedTask.set(null);
  }

  updateDrawerTaskStatus(status: string): void {
    const current = this.selectedTask();
    if (!current || current.status === status || this.isUpdatingStatus()) {
      return;
    }

    this.isUpdatingStatus.set(true);

    this.taskService
      .updateTaskStatus(current.id, status)
      .pipe(finalize(() => this.isUpdatingStatus.set(false)))
      .subscribe({
        next: (updated) => {
          this.selectedTask.set(updated);
          this.tasks.update((list) =>
            list.map((item) => (item.id === updated.id ? updated : item)),
          );
        },
        error: (err) => {
          this.error.set(
            err?.error?.detail ?? err?.error?.message ?? 'Failed to update task status.',
          );
        },
      });
  }

  openFullTaskDetails(taskId: string): void {
    void this.router.navigate(['/tasks', taskId]);
  }

  isOverdue(task: Task): boolean {
    const deadline = (task.deadline ?? '').slice(0, 10);
    return !!deadline && deadline < this.todayIso && task.status !== 'Done';
  }

  getStatusLabel(status: string): string {
    return status === 'ToDo' ? 'To Do' : status === 'InProgress' ? 'In Progress' : status;
  }

  formatFullDate(value: string | null | undefined): string {
    if (!value) return '—';
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);
    if (!year || !month || !day) return value;
    const date = new Date(year, month - 1, day);
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  }

  private startOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
