
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { finalize } from 'rxjs';

import { AuthStateService } from '../../../core/services/auth-state';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.scss'
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly authState = inject(AuthStateService);
  private readonly router = inject(Router);

  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly registerForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', Validators.required]
  });

  togglePassword(): void {
    this.showPassword.update(value => !value);
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword.update(value => !value);
  }

  dismissError(): void {
    this.errorMessage.set(null);
  }

  onSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();

      const { name, email, password, confirmPassword } =
        this.registerForm.getRawValue();

      if (!name.trim() || !email.trim() || !password || !confirmPassword) {
        this.errorMessage.set('All fields are required.');
      } else if (password.length < 6) {
        this.errorMessage.set(
          'Password must be at least 6 characters long.'
        );
      } else {
        this.errorMessage.set('Please enter valid information.');
      }

      return;
    }

    const formValue = this.registerForm.getRawValue();

    if (formValue.password !== formValue.confirmPassword) {
      this.errorMessage.set('Passwords do not match.');
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    this.authState.register({
      name: formValue.name.trim(),
      email: formValue.email.trim(),
      password: formValue.password
    })
    .pipe(
      finalize(() => this.isSubmitting.set(false))
    )
    .subscribe({
      next: () => {
        this.router.navigateByUrl('/dashboard', {
          replaceUrl: true
        });
      },
      error: error => {
        this.errorMessage.set(
          error?.error?.message ||
          error?.error?.detail ||
          'Registration failed. Please check your information.'
        );
      }
    });
  }
}
