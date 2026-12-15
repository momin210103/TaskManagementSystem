import { CommonModule, DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { NotificationService } from '../../core/services/notification';
import { Notification } from '../../core/models/notification.model';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './notifications.html',
  styleUrl: './notifications.scss',
})
export class Notifications implements OnInit {
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);

  readonly notifications = signal<Notification[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly markingAllAsRead = signal(false);
  readonly updatingNotificationId = signal<string | null>(null);

  readonly unreadCount = computed(
    () => this.notifications().filter((notification) => !notification.isRead).length,
  );

  readonly hasNotifications = computed(() => this.notifications().length > 0);

  ngOnInit(): void {
    this.loadNotifications();
  }

  loadNotifications(): void {
    this.loading.set(true);
    this.error.set(null);

    this.notificationService
      .getNotifications()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          this.notifications.set(response.items);
        },
        error: (err) => {
          console.error('Failed to load notifications:', err);
          this.error.set('Unable to load notifications. Please try again.');
        },
      });
  }

  markAsRead(notification: Notification): void {
    if (notification.isRead || this.updatingNotificationId()) {
      return;
    }

    this.updatingNotificationId.set(notification.id);

    this.notificationService
      .markAsRead(notification.id)
      .pipe(finalize(() => this.updatingNotificationId.set(null)))
      .subscribe({
        next: () => {
          this.notifications.update((items) =>
            items.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)),
          );
        },
        error: (err) => {
          console.error('Failed to mark notification as read:', err);
          this.error.set('Unable to update notification. Please try again.');
        },
      });
  }

  markAllAsRead(): void {
    if (this.unreadCount() === 0 || this.markingAllAsRead()) {
      return;
    }

    this.markingAllAsRead.set(true);

    this.notificationService
      .markAllAsRead()
      .pipe(finalize(() => this.markingAllAsRead.set(false)))
      .subscribe({
        next: () => {
          this.notifications.update((items) => items.map((item) => ({ ...item, isRead: true })));
        },
        error: (err) => {
          console.error('Failed to mark all notifications as read:', err);
          this.error.set('Unable to mark all notifications as read.');
        },
      });
  }

  openRelatedTask(notification: Notification): void {
    if (notification.taskId) {
      this.router.navigate(['/tasks', notification.taskId]);
    }
  }

  getNotificationLabel(type: string): string {
    switch (type) {
      case 'Assignment':
        return 'Task Assignment';

      case 'StatusUpdate':
        return 'Status Update';

      default:
        return 'Notification';
    }
  }

  getNotificationIcon(type: string): string {
    switch (type) {
      case 'Assignment':
        return '📋';

      case 'StatusUpdate':
        return '🔄';

      default:
        return '🔔';
    }
  }

  trackById(_: number, notification: Notification): string {
    return notification.id;
  }
}
