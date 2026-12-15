import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';

import { forkJoin, Subscription } from 'rxjs';

import { UserService } from '../../core/services/user';
import { TeamService } from '../../core/services/team';
import { AuthStateService } from '../../core/services/auth-state';

import { User, UsersResponse } from '../../core/models/user.model';

import { Team } from '../../core/models/team.model';
import { ROLE_OPTIONS } from '../../core/constants/user.constants';
import { UserRoleModal } from './user-role-modal/user-role-modal';
import { UserTeamModal } from './user-team-modal/user-team-modal';
import { Router } from '@angular/router';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [UserRoleModal, UserTeamModal],
  templateUrl: './users.html',
  styleUrl: './users.scss',
})
export class Users implements OnInit, OnDestroy {
  private readonly userService = inject(UserService);
  private readonly teamService = inject(TeamService);
  private readonly authState = inject(AuthStateService);

  private readonly router = inject(Router);

  openAddUserPage(): void {
    this.router.navigate(['/users/create']);
  }

  private requestSubscription?: Subscription;

  // Current logged-in user
  readonly currentUser = this.authState.user;

  // Permissions
  readonly isAdmin = this.authState.isAdmin;

  // Role filter options
  readonly roleOptions = ROLE_OPTIONS;

  // API data
  readonly usersResult = signal<UsersResponse | null>(null);
  readonly teams = signal<Team[]>([]);

  // UI states
  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);

  // Pagination and filtering
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly roleFilter = signal('');

  // Modal states
  readonly roleModalUser = signal<User | null>(null);
  readonly teamModalUser = signal<User | null>(null);

  // Map team IDs to team names
  readonly teamsMap = computed(() => {
    const map: Record<string, string> = {};

    for (const team of this.teams()) {
      map[team.id] = team.name;
    }

    return map;
  });

  // Pagination information
  readonly totalPages = computed(() => {
    const totalCount = this.usersResult()?.totalCount ?? 0;

    return Math.max(1, Math.ceil(totalCount / this.pageSize()));
  });

  readonly startItem = computed(() => {
    const totalCount = this.usersResult()?.totalCount ?? 0;

    if (totalCount === 0) return 0;

    return (this.page() - 1) * this.pageSize() + 1;
  });

  readonly endItem = computed(() => {
    const totalCount = this.usersResult()?.totalCount ?? 0;

    return Math.min(this.page() * this.pageSize(), totalCount);
  });

  ngOnInit(): void {
    this.fetchUsers();
  }

  ngOnDestroy(): void {
    this.requestSubscription?.unsubscribe();
  }

  /**
   * Loads users and teams in parallel.
   */
  fetchUsers(): void {
    this.requestSubscription?.unsubscribe();

    this.isLoading.set(true);
    this.error.set(null);

    this.requestSubscription = forkJoin({
      users: this.userService.getUsers({
        page: this.page(),
        pageSize: this.pageSize(),
        role: this.roleFilter() || undefined,
      }),
      teams: this.teamService.getTeams(),
    }).subscribe({
      next: (result) => {
        this.usersResult.set(result.users);
        this.teams.set(result.teams ?? []);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(this.getErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  /**
   * Changes the selected role filter.
   */
  onRoleFilterChange(role: string): void {
    this.roleFilter.set(role);
    this.page.set(1);
    this.fetchUsers();
  }

  /**
   * Changes the current page.
   */
  onPageChange(newPage: number): void {
    if (newPage < 1 || newPage > this.totalPages()) {
      return;
    }

    this.page.set(newPage);
    this.fetchUsers();
  }

  /**
   * Changes page size and resets pagination.
   */
  onPageSizeChange(newPageSize: number): void {
    if (newPageSize < 1) return;

    this.pageSize.set(newPageSize);
    this.page.set(1);
    this.fetchUsers();
  }

  /**
   * Checks whether the displayed user is the logged-in user.
   */
  isCurrentUser(user: User): boolean {
    const currentUserId = this.currentUser()?.id;

    return !!currentUserId && user.id?.toLowerCase() === currentUserId.toLowerCase();
  }

  /**
   * Gets a user's team name.
   */
  getTeamName(teamId: string | null): string {
    if (!teamId) return 'Unassigned';

    return this.teamsMap()[teamId] ?? 'Unassigned';
  }

  /**
   * Creates initials for the user avatar.
   */
  getInitials(name: string | null | undefined): string {
    if (!name?.trim()) return 'U';

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  /**
   * Formats the user's joining date.
   */
  formatDate(value: string | null | undefined): string {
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

  // Open Change Role modal
  openRoleModal(user: User): void {
    this.roleModalUser.set(user);
  }

  // Close Change Role modal
  closeRoleModal(): void {
    this.roleModalUser.set(null);
  }

  // Open Assign Team modal
  openTeamModal(user: User): void {
    this.teamModalUser.set(user);
  }

  // Close Assign Team modal
  closeTeamModal(): void {
    this.teamModalUser.set(null);
  }

  // Called after a modal successfully updates a user
  onModalSuccess(): void {
    this.fetchUsers();
  }

  dismissError(): void {
    this.error.set(null);
  }

  retry(): void {
    this.fetchUsers();
  }

  private getErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null) {
      const apiError = error as {
        error?: {
          message?: string;
          detail?: string;
        };
        message?: string;
      };

      return (
        apiError.error?.message ||
        apiError.error?.detail ||
        apiError.message ||
        'Failed to load organization users.'
      );
    }

    return 'Failed to load organization users.';
  }
}
