import { Component, DestroyRef, EventEmitter, Output, inject, signal } from '@angular/core';

import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { catchError, interval, of, startWith, switchMap, finalize } from 'rxjs';

import { AuthStateService } from '../../core/services/auth-state';
import { NotificationService } from '../../core/services/notification';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class Navbar {
  private readonly authState = inject(AuthStateService);
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  @Output() menuClick = new EventEmitter<void>();

  readonly unreadCount = signal(0);
  readonly isLoggingOut = signal(false);

  readonly user = this.authState.user;

  constructor() {
    interval(30000)
      .pipe(
        startWith(0),
        switchMap(() =>
          this.notificationService.getNotifications().pipe(
            catchError((error) => {
              console.error('Failed to load notifications:', error);
              return of({ items: [], totalCount: 0 });
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((response) => {
        const unread = response.items.filter((notification) => !notification.isRead).length;

        this.unreadCount.set(unread);
      });
  }

  get userInitials(): string {
    const name = this.user()?.name?.trim();

    if (!name) {
      return 'U';
    }

    const parts = name.split(/\s+/);

    if (parts.length === 1) {
      return parts[0].substring(0, 2).toUpperCase();
    }

    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  async logout(): Promise<void> {
    if (this.isLoggingOut()) {
      return;
    }

    this.isLoggingOut.set(true);

    this.authState
      .logout()
      .pipe(finalize(() => this.isLoggingOut.set(false)))
      .subscribe({
        complete: () => {
          void this.router.navigateByUrl('/login', {
            replaceUrl: true,
          });
        },
        error: () => {
          void this.router.navigateByUrl('/login', {
            replaceUrl: true,
          });
        },
      });
  }
}
