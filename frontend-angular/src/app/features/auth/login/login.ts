import { Component, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { AuthStateService } from '../../../core/services/auth-state';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly authState = inject(AuthStateService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  readonly showPassword = signal(false);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  private getRedirectUrl(): string {
    const state = this.location.getState() as {
      from?: { pathname?: string };
    };

    const path = state?.from?.pathname;

    // Only allow safe internal application paths.
    if (path && path.startsWith('/') && !path.startsWith('//') && path !== '/login') {
      return path;
    }

    return '/dashboard';
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  dismissError(): void {
    this.errorMessage.set(null);
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.errorMessage.set('Please enter both your email address and password.');
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    const credentials = this.loginForm.getRawValue();

    this.authState
      .login({
        email: credentials.email.trim(),
        password: credentials.password,
      })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.router.navigateByUrl('/dashboard', {
            replaceUrl: true,
          });
        },
        error: (error) => {
          this.errorMessage.set(
            error?.error?.message ||
              error?.error?.detail ||
              'Login failed. Please verify your credentials.',
          );
        },
      });
  }
}
