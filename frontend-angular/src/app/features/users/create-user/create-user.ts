import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { UserService } from '../../../core/services/user';
import { TeamService } from '../../../core/services/team';
import { Team } from '../../../core/models/team.model';
import { CreateUserRequest } from '../../../core/models/user.model';

@Component({
  selector: 'app-create-user',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './create-user.html',
  styleUrl: './create-user.scss',
})
export class CreateUser implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);
  private readonly teamService = inject(TeamService);
  private readonly router = inject(Router);

  teams = signal<Team[]>([]);
  isLoadingTeams = signal(false);
  isSubmitting = signal(false);
  error = signal('');
  success = signal('');

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    teamId: [''],
  });

  ngOnInit(): void {
    this.loadTeams();
  }

  loadTeams(): void {
    this.isLoadingTeams.set(true);

    this.teamService.getTeams().subscribe({
      next: (teams) => {
        this.teams.set(teams);
        this.isLoadingTeams.set(false);
      },
      error: () => {
        this.error.set('Failed to load teams.');
        this.isLoadingTeams.set(false);
      },
    });
  }

  onSubmit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.error.set('');
    this.success.set('');
    this.isSubmitting.set(true);

    const formValue = this.form.getRawValue();

    const request: CreateUserRequest = {
      name: formValue.name.trim(),
      email: formValue.email.trim(),
      password: formValue.password,
      teamId: formValue.teamId || null,
    };

    this.userService.createUser(request).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        this.success.set(response || 'User created successfully!');

        setTimeout(() => {
          this.router.navigate(['/users']);
        }, 1000);
      },
      error: (err) => {
        this.isSubmitting.set(false);

        this.error.set(
          err.error?.message || err.error || 'Failed to create user. Please try again.',
        );
      },
    });
  }

  cancel(): void {
    this.router.navigate(['/users']);
  }
}
