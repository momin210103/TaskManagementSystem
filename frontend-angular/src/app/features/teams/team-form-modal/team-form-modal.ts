import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { Team } from '../../../core/models/team.model';
import { User } from '../../../core/models/user.model';
import { TeamService } from '../../../core/services/team';
import { UserService } from '../../../core/services/user';

@Component({
  selector: 'app-team-form-modal',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './team-form-modal.html',
  styleUrl: './team-form-modal.scss',
})
export class TeamFormModal implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly teamService = inject(TeamService);
  private readonly userService = inject(UserService);
  currentManagerId: string | null = null;

  @Input() initialData: Team | null = null;

  @Output() closed = new EventEmitter<void>();
  @Output() succeeded = new EventEmitter<void>();

  managers: User[] = [];

  isLoadingManagers = false;
  isSubmitting = false;
  error: string | null = null;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    managerId: ['', Validators.required],
  });

  get isEdit(): boolean {
    return !!this.initialData;
  }

  ngOnInit(): void {
    if (this.initialData) {
      this.currentManagerId = this.initialData.managerId;

      this.form.patchValue({
        name: this.initialData.name ?? '',
        managerId: this.initialData.managerId ?? '',
      });

      // Display current manager immediately.
      // Requires managerName and managerEmail in Team model.
      if (this.initialData.managerId) {
        this.managers = [
          {
            id: this.initialData.managerId,
            name: this.initialData.managerName,
            
          } as User,
        ];
      }
    }

    this.loadManagers();
  }

  loadManagers(): void {
    this.isLoadingManagers = true;
    this.error = null;

    this.userService
      .getUsers({
        role: 'Manager',
        page: 1,
        pageSize: 100,
      })
      .pipe(finalize(() => (this.isLoadingManagers = false)))
      .subscribe({
        next: (response) => {
          const availableManagers = response.items ?? [];

          // Merge current manager and available managers.
          const managerMap = new Map<string, User>();

          this.managers.forEach((manager) => {
            managerMap.set(manager.id, manager);
          });

          availableManagers.forEach((manager) => {
            managerMap.set(manager.id, manager);
          });

          this.managers = Array.from(managerMap.values());

          // Automatically select first manager only for new teams.
          if (!this.isEdit && this.managers.length > 0) {
            this.form.patchValue({
              managerId: this.managers[0].id,
            });
          }
        },

        error: (err) => {
          this.error = err?.error?.message ?? err?.message ?? 'Failed to load managers.';
        },
      });
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting) {
      this.form.markAllAsTouched();
      return;
    }

    this.error = null;
    this.isSubmitting = true;

    const request = {
      name: this.form.controls.name.value.trim(),
      managerId: this.form.controls.managerId.value,
    };

    const operation =
      this.isEdit && this.initialData
        ? this.teamService.updateTeam(this.initialData.id, request)
        : this.teamService.createTeam(request);

    operation.pipe(finalize(() => (this.isSubmitting = false))).subscribe({
      next: () => {
        this.succeeded.emit();
        this.closed.emit();
      },
      error: (err) => {
        this.error = err?.error?.message ?? err?.message ?? 'Failed to save team.';
      },
    });
  }

  close(): void {
    if (!this.isSubmitting) {
      this.closed.emit();
    }
  }

  dismissError(): void {
    this.error = null;
  }
}
