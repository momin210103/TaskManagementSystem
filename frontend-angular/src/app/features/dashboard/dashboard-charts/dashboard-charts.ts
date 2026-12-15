import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import Chart from 'chart.js/auto';

import { DashboardAnalytics } from '../../../core/models/dashboard.model';

@Component({
  selector: 'app-dashboard-charts',
  standalone: true,
  templateUrl: './dashboard-charts.html',
  styleUrl: './dashboard-charts.scss',
})
export class DashboardCharts implements OnDestroy {
  readonly analytics = input<DashboardAnalytics | null>(null);
  readonly isLoading = input(false);

  readonly statusSelected = output<string>();
  readonly prioritySelected = output<string>();

  readonly isCollapsed = signal(false);

  private readonly statusCanvas = viewChild<ElementRef<HTMLCanvasElement>>('statusCanvas');
  private readonly priorityCanvas = viewChild<ElementRef<HTMLCanvasElement>>('priorityCanvas');
  private readonly trendCanvas = viewChild<ElementRef<HTMLCanvasElement>>('trendCanvas');
  private readonly workloadCanvas = viewChild<ElementRef<HTMLCanvasElement>>('workloadCanvas');

  private statusChart?: Chart;
  private priorityChart?: Chart;
  private trendChart?: Chart;
  private workloadChart?: Chart;

  readonly hasTeamWorkload = computed(
    () => (this.analytics()?.teamWorkload?.length ?? 0) > 0,
  );

  readonly totalTasksInAnalytics = computed(() =>
    (this.analytics()?.statusDistribution ?? []).reduce((sum, item) => sum + item.count, 0),
  );

  constructor() {
    effect(() => {
      const data = this.analytics();
      const loading = this.isLoading();
      const collapsed = this.isCollapsed();

      const sCanvas = this.statusCanvas()?.nativeElement;
      const pCanvas = this.priorityCanvas()?.nativeElement;
      const tCanvas = this.trendCanvas()?.nativeElement;
      const wCanvas = this.workloadCanvas()?.nativeElement;

      if (loading || collapsed || !data) {
        this.destroyCharts();
        return;
      }

      if (sCanvas) {
        this.renderStatusChart(sCanvas, data);
      }

      if (pCanvas) {
        this.renderPriorityChart(pCanvas, data);
      }

      if (tCanvas) {
        this.renderTrendChart(tCanvas, data);
      }

      if (wCanvas && data.teamWorkload.length > 0) {
        this.renderWorkloadChart(wCanvas, data);
      } else {
        this.workloadChart?.destroy();
        this.workloadChart = undefined;
      }
    });
  }

  ngOnDestroy(): void {
    this.destroyCharts();
  }

  toggleCollapsed(): void {
    this.isCollapsed.update((value) => !value);
  }

  private destroyCharts(): void {
    this.statusChart?.destroy();
    this.statusChart = undefined;

    this.priorityChart?.destroy();
    this.priorityChart = undefined;

    this.trendChart?.destroy();
    this.trendChart = undefined;

    this.workloadChart?.destroy();
    this.workloadChart = undefined;
  }

  private renderStatusChart(canvas: HTMLCanvasElement, data: DashboardAnalytics): void {
    this.statusChart?.destroy();
    if (!canvas.getContext('2d')) return;

    const statusValues = data.statusDistribution.map((item) => item.status);
    const labels = statusValues.map((status) =>
      status === 'ToDo' ? 'To Do' : status === 'InProgress' ? 'In Progress' : status,
    );
    const counts = data.statusDistribution.map((item) => item.count);

    this.statusChart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: counts,
            backgroundColor: ['#3b82f6', '#f59e0b', '#10b981'],
            borderColor: '#ffffff',
            borderWidth: 2,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        onClick: (_event, elements) => {
          if (elements.length > 0) {
            const idx = elements[0].index;
            const status = statusValues[idx];
            if (status) {
              this.statusSelected.emit(status);
            }
          }
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              padding: 14,
              color: '#334155',
              font: { size: 12, weight: 600 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${ctx.parsed} tasks (click to filter)`,
            },
          },
        },
      },
    });
  }

  private renderPriorityChart(canvas: HTMLCanvasElement, data: DashboardAnalytics): void {
    this.priorityChart?.destroy();
    if (!canvas.getContext('2d')) return;

    const priorities = data.priorityDistribution.map((item) => item.priority);
    const counts = data.priorityDistribution.map((item) => item.count);

    this.priorityChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: priorities,
        datasets: [
          {
            label: 'Tasks',
            data: counts,
            backgroundColor: ['#14b8a6', '#6366f1', '#e11d48'],
            borderRadius: 8,
            maxBarThickness: 46,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_event, elements) => {
          if (elements.length > 0) {
            const idx = elements[0].index;
            const priority = priorities[idx];
            if (priority) {
              this.prioritySelected.emit(priority);
            }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.parsed.y} tasks (click to filter)`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#64748b' },
            grid: { color: '#f1f5f9' },
          },
          x: {
            ticks: { color: '#334155', font: { weight: 600 } },
            grid: { display: false },
          },
        },
      },
    });
  }

  private renderTrendChart(canvas: HTMLCanvasElement, data: DashboardAnalytics): void {
    this.trendChart?.destroy();
    if (!canvas.getContext('2d')) return;

    const labels = data.completionTrend.map((point) => {
      const date = new Date(point.date);
      return Number.isNaN(date.getTime())
        ? point.date
        : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
    });

    this.trendChart = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Created',
            data: data.completionTrend.map((p) => p.createdCount),
            borderColor: '#4f46e5',
            backgroundColor: 'rgba(79, 70, 229, 0.1)',
            tension: 0.35,
            fill: true,
            pointRadius: 2,
            pointHoverRadius: 5,
          },
          {
            label: 'Completed',
            data: data.completionTrend.map((p) => p.completedCount),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            tension: 0.35,
            fill: true,
            pointRadius: 2,
            pointHoverRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              padding: 14,
              color: '#334155',
              font: { size: 12, weight: 600 },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#64748b' },
            grid: { color: '#f1f5f9' },
          },
          x: {
            ticks: { maxTicksLimit: 8, color: '#64748b', font: { size: 11 } },
            grid: { display: false },
          },
        },
      },
    });
  }

  private renderWorkloadChart(canvas: HTMLCanvasElement, data: DashboardAnalytics): void {
    this.workloadChart?.destroy();
    if (!canvas.getContext('2d')) return;

    const teams = data.teamWorkload.map((t) => t.teamName);

    this.workloadChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: teams,
        datasets: [
          {
            label: 'Open (On Track)',
            data: data.teamWorkload.map((t) => Math.max(0, t.openTasks - t.overdueTasks)),
            backgroundColor: '#3b82f6',
            borderRadius: 4,
          },
          {
            label: 'Overdue',
            data: data.teamWorkload.map((t) => t.overdueTasks),
            backgroundColor: '#e11d48',
            borderRadius: 4,
          },
          {
            label: 'Done',
            data: data.teamWorkload.map((t) => t.doneTasks),
            backgroundColor: '#10b981',
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              padding: 14,
              color: '#334155',
              font: { size: 12, weight: 600 },
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            beginAtZero: true,
            ticks: { precision: 0, color: '#64748b' },
            grid: { color: '#f1f5f9' },
          },
          y: {
            stacked: true,
            ticks: { color: '#334155', font: { weight: 600 } },
            grid: { display: false },
          },
        },
      },
    });
  }
}
