import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';

import { Subscription } from 'rxjs';

import { UserService } from '../../../core/services/user';
import { TeamService } from '../../../core/services/team';
import { User } from '../../../core/models/user.model';
import { Team } from '../../../core/models/team.model';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-user-team-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './user-team-modal.html',
  styleUrl: './user-team-modal.scss',
})
export class UserTeamModal implements OnChanges, OnDestroy {
  private readonly userService = inject(UserService);
  private readonly teamService = inject(TeamService);

  private teamSubscription?: Subscription;
  private updateSubscription?: Subscription;

  @Input() user: User | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() succeeded = new EventEmitter<void>();

  readonly teamId = signal('');
  readonly teams = signal<Team[]>([]);

  readonly isLoadingTeams = signal(false);
  readonly isSubmitting = signal(false);
  readonly error = signal<string | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['user']) {
      this.teamId.set(this.user?.teamId || '');
      this.error.set(null);
    }

    if (this.user) {
      this.loadTeams();
    }
  }

  ngOnDestroy(): void {
    this.teamSubscription?.unsubscribe();
    this.updateSubscription?.unsubscribe();
  }

  loadTeams(): void {
    this.teamSubscription?.unsubscribe();

    this.isLoadingTeams.set(true);
    this.error.set(null);

    this.teamSubscription = this.teamService.getTeams().subscribe({
      next: (teams) => {
        this.teams.set(teams ?? []);
        this.isLoadingTeams.set(false);
      },
      error: (err: unknown) => {
        this.error.set(`Failed to load teams: ${this.getErrorMessage(err)}`);
        this.isLoadingTeams.set(false);
      },
    });
  }

  close(): void {
    if (this.isSubmitting()) return;

    this.closed.emit();
  }

  submit(): void {
    if (!this.user || this.isSubmitting() || this.isLoadingTeams()) {
      return;
    }

    this.isSubmitting.set(true);
    this.error.set(null);

    this.updateSubscription = this.userService
      .updateUserTeam(this.user.id, this.teamId() || null)
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.succeeded.emit();
          this.closed.emit();
        },
        error: (err: unknown) => {
          this.error.set(this.getErrorMessage(err));
          this.isSubmitting.set(false);
        },
      });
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
        'An unexpected error occurred.'
      );
    }

    return 'An unexpected error occurred.';
  }
}
