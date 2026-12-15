import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  inject,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

import { finalize } from 'rxjs';

import { TeamDetails, TeamMember } from '../../../core/models/team.model';

import { User } from '../../../core/models/user.model';
import { TeamService } from '../../../core/services/team';
import { UserService } from '../../../core/services/user';
import { AuthStateService } from '../../../core/services/auth-state';

@Component({
  selector: 'app-team-details-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './team-details-modal.html',
  styleUrl: './team-details-modal.scss',
})
export class TeamDetailsModal implements OnInit {
  private readonly teamService = inject(TeamService);
  private readonly userService = inject(UserService);
  private readonly authState = inject(AuthStateService);
  private readonly cdr = inject(ChangeDetectorRef);
  addMemberError: string | null = null;
  addMemberSuccess: string | null = null;

  @Input({ required: true }) teamId!: string;

  @Output() closed = new EventEmitter<void>();
  @Output() teamUpdated = new EventEmitter<void>();

  team: TeamDetails | null = null;
  users: User[] = [];

  readonly selectedUserId = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required],
  });

  isLoading = true;
  isLoadingUsers = false;
  isAddingMember = false;

  removingMemberId: string | null = null;

  error: string | null = null;
  successMessage: string | null = null;

  confirmRemoveMember: TeamMember | null = null;

  // Current authenticated user ID
  get currentUserId(): string {
    return this.authState.user()?.id ?? '';
  }

  // Admin permission
  get isAdmin(): boolean {
    return this.authState.isAdmin();
  }

  // Team manager permission
  get isManagerOfTeam(): boolean {
    return !!this.team && this.team.managerId?.toLowerCase() === this.currentUserId.toLowerCase();
  }

  // Admin or team manager can manage members
  get canManageMembers(): boolean {
    return this.isAdmin || this.isManagerOfTeam;
  }

  // Users who are not already members of this team
  get availableUsers(): User[] {
    if (!this.team) {
      return [];
    }

    const memberIds = new Set(this.team.members.map((member) => member.id.toLowerCase()));

    return this.users.filter((user) => !memberIds.has(user.id.toLowerCase()));
  }

  ngOnInit(): void {
    this.loadTeamDetails();
  }

  // Initial team details loading
  loadTeamDetails(): void {
    this.isLoading = true;
    this.error = null;
    this.successMessage = null;
    this.team = null;

    this.cdr.markForCheck();

    this.teamService
      .getTeamById(this.teamId)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (response) => {
          this.team = response;
          this.cdr.markForCheck();

          if (this.canManageMembers) {
            this.loadUsers();
          }
        },
        error: (err) => {
          console.error('Team details error:', err);

          this.error = this.getErrorMessage(err, 'Failed to load team details.');

          this.cdr.markForCheck();
        },
      });
  }

  // Reload team without clearing existing notifications
  private reloadTeamDetails(): void {
    this.teamService.getTeamById(this.teamId).subscribe({
      next: (response) => {
        this.team = response;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Team refresh error:', err);

        // Preserve the existing success/error message.
        console.error(this.getErrorMessage(err, 'Failed to refresh team details.'));

        this.cdr.markForCheck();
      },
    });
  }

  // Load available users
  loadUsers(): void {
    this.isLoadingUsers = true;
    this.cdr.markForCheck();

    this.userService
      .getUsers({
        page: 1,
        pageSize: 100,
      })
      .pipe(
        finalize(() => {
          this.isLoadingUsers = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (response) => {
          this.users = response.items ?? [];
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Users loading error:', err);

          this.error = this.getErrorMessage(err, 'Failed to load available users.');

          this.cdr.markForCheck();
        },
      });
  }

  // Add team member

  addMember(): void {
    this.addMemberError = null;
    this.addMemberSuccess = null;

    if (!this.canManageMembers) {
      this.addMemberError = 'You do not have permission to manage team members.';
      return;
    }

    if (this.selectedUserId.invalid) {
      this.selectedUserId.markAsTouched();
      this.addMemberError = 'Please select a user.';
      return;
    }

    if (this.isAddingMember) {
      return;
    }

    const userId = this.selectedUserId.value;

    this.isAddingMember = true;
    this.cdr.markForCheck();

    this.teamService
      .addMember(this.teamId, userId)
      .pipe(
        finalize(() => {
          this.isAddingMember = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: () => {
          this.addMemberSuccess = 'Member added successfully.';
          this.selectedUserId.reset('');

          this.reloadTeamDetails();
        },
        error: (err) => {
          console.error('Add member API error:', err);

          this.addMemberError =
            err?.error?.detail ??
            err?.error?.message ??
            err?.error?.title ??
            'Failed to add team member.';

          this.cdr.markForCheck();
        },
      });
  }

  // Open remove confirmation
  askRemoveMember(member: TeamMember): void {
    if (!this.canManageMembers || member.id.toLowerCase() === this.team?.managerId?.toLowerCase()) {
      return;
    }

    this.confirmRemoveMember = member;
    this.cdr.markForCheck();
  }

  // Cancel remove confirmation
  cancelRemoveMember(): void {
    this.confirmRemoveMember = null;
    this.cdr.markForCheck();
  }

  // Remove team member
  removeMember(): void {
    const member = this.confirmRemoveMember;

    if (!member || !this.canManageMembers || this.removingMemberId) {
      return;
    }

    this.error = null;
    this.successMessage = null;
    this.removingMemberId = member.id;

    this.cdr.markForCheck();

    this.teamService
      .removeMember(this.teamId, member.id)
      .pipe(
        finalize(() => {
          this.removingMemberId = null;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: () => {
          this.confirmRemoveMember = null;

          this.successMessage = 'Member removed successfully.';

          this.refreshAfterChange();
        },

        error: (err) => {
          console.error('Remove member API error:', err);

          this.error = this.getErrorMessage(err, 'Failed to remove team member.');

          this.cdr.markForCheck();
        },
      });
  }

  // Refresh team after successful changes
  private refreshAfterChange(): void {
    this.teamUpdated.emit();
    this.reloadTeamDetails();
    this.cdr.markForCheck();
  }

  // Extract meaningful backend error message
  private getErrorMessage(err: any, fallback: string): string {
    return err?.error?.detail || err?.error?.message || err?.error?.title || fallback;
  }

  // Get user initials
  getInitials(name: string | null | undefined): string {
    if (!name?.trim()) {
      return '?';
    }

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  // Dismiss notifications
  dismissMessages(): void {
    this.error = null;
    this.successMessage = null;
    this.cdr.markForCheck();
  }

  // Close modal
  close(): void {
    this.closed.emit();
  }
}
