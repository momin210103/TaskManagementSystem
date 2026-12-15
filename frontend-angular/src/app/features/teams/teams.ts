import { Component, inject, OnInit, signal } from '@angular/core';

import { TeamService } from '../../core/services/team';
import { Team } from '../../core/models/team.model';
import { AuthStateService } from '../../core/services/auth-state';
import { TeamFormModal } from './team-form-modal/team-form-modal';
import { TeamDetailsModal } from './team-details-modal/team-details-modal';

@Component({
  selector: 'app-teams',
  standalone: true,
  imports: [TeamFormModal, TeamDetailsModal],
  templateUrl: './teams.html',
  styleUrl: './teams.scss',
})
export class Teams implements OnInit {
  private readonly teamService = inject(TeamService);
  private readonly authState = inject(AuthStateService);

  // Authentication state
  readonly isAdmin = this.authState.isAdmin;
  readonly isManager = this.authState.isManager;

  detailsTeamId = signal<string | null>(null);

  openTeamDetails(team: Team): void {
    this.detailsTeamId.set(team.id);
  }

  closeTeamDetails(): void {
    this.detailsTeamId.set(null);
  }

  onTeamUpdated(): void {
    this.fetchTeams();
  }

  // Component state
  teams = signal<Team[]>([]);
  isLoading = signal(true);
  error = signal<string | null>(null);

  // Create/Edit modal state
  isFormModalOpen = signal(false);
  editingTeam = signal<Team | null>(null);

  openCreateTeam(): void {
    this.editingTeam.set(null);
    this.isFormModalOpen.set(true);
  }

  openEditTeam(team: Team): void {
    this.editingTeam.set(team);
    this.isFormModalOpen.set(true);
  }

  closeFormModal(): void {
    this.isFormModalOpen.set(false);
    this.editingTeam.set(null);
  }

  onFormSuccess(): void {
    this.fetchTeams();
  }

  ngOnInit(): void {
    this.fetchTeams();
  }

  fetchTeams(): void {
    this.isLoading.set(true);
    this.error.set(null);

    this.teamService.getTeams().subscribe({
      next: (teams) => {
        this.teams.set(teams ?? []);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.message || err.message || 'Failed to load teams.');

        this.isLoading.set(false);
      },
    });
  }

  dismissError(): void {
    this.error.set(null);
  }

  getDescription(): string {
    if (this.isAdmin()) {
      return 'Manage organizational teams and department assignments';
    }

    if (this.isManager()) {
      return 'Overview of your managed team';
    }

    return 'Your assigned team and team members';
  }

  formatDate(date: string): string {
    if (!date) return 'Unknown';

    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(date));
  }

  getInitials(name: string | null | undefined): string {
    if (!name) return '?';

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase();
  }
}
