import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';

import { UserService } from '../../../core/services/user';
import { User } from '../../../core/models/user.model';
import { ROLE_OPTIONS } from '../../../core/constants/user.constants';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-user-role-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './user-role-modal.html',
  styleUrl: './user-role-modal.scss',
})
export class UserRoleModal implements OnChanges {
  private readonly userService = inject(UserService);

  @Input() user: User | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() succeeded = new EventEmitter<void>();

  readonly roleOptions = ROLE_OPTIONS;
  readonly role = signal('User');
  readonly isSubmitting = signal(false);
  readonly error = signal<string | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['user']) {
      this.role.set(this.user?.role || 'User');
      this.error.set(null);
    }
  }

  close(): void {
    if (this.isSubmitting()) return;

    this.closed.emit();
  }

  submit(): void {
    if (!this.user || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.error.set(null);

    this.userService.updateUserRole(this.user.id, this.role()).subscribe({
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

  // submit(): void {
  //   if (!this.user || this.isSubmitting()) return;

  //   console.log('Selected User:', this.user);
  //   console.log('Selected Role:', this.role());

  //   this.isSubmitting.set(true);
  //   this.error.set(null);

  //   this.userService.updateUserRole(this.user.id, this.role()).subscribe({
  //     next: (response) => {
  //       console.log('Role updated successfully:', response);

  //       this.isSubmitting.set(false);
  //       this.succeeded.emit();
  //       this.closed.emit();
  //     },
  //     error: (err: unknown) => {
  //       console.error('Role update failed:', err);

  //       this.error.set(this.getErrorMessage(err));
  //       this.isSubmitting.set(false);
  //     },
  //   });
  // }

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
        'Failed to update user role.'
      );
    }

    return 'Failed to update user role.';
  }
}
