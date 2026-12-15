import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  SimpleChanges,
  OnInit,
  Output,
  inject,
  signal,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { concatMap, finalize, from, of, switchMap, tap } from 'rxjs';

import { TaskService } from '../../../core/services/task';
import { TeamService } from '../../../core/services/team';
import { AttachmentService } from '../../../core/services/attachment';

import { Team, TeamMember } from '../../../core/models/team.model';

import { Task, CreateTaskRequest, UpdateTaskRequest } from '../../../core/models/task.model';

import { STATUS_OPTIONS, PRIORITY_OPTIONS } from '../../../core/constants/task.constants';

@Component({
  selector: 'app-task-form-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './task-form-modal.html',
  styleUrl: './task-form-modal.scss',
})
export class TaskFormModal implements OnInit, OnChanges {
  private readonly fb = inject(FormBuilder);

  private readonly taskService = inject(TaskService);

  private readonly teamService = inject(TeamService);

  private readonly attachmentService = inject(AttachmentService);

  @Output() closed = new EventEmitter<void>();

  @Output() saved = new EventEmitter<void>();

  @Input() task: Task | null = null;

  // --------------------------------------------------
  // Component state
  // --------------------------------------------------

  get isEditMode(): boolean {
    return this.task !== null;
  }

  readonly statusOptions = STATUS_OPTIONS;

  readonly priorityOptions = PRIORITY_OPTIONS;

  readonly teams = signal<Team[]>([]);

  readonly teamMembers = signal<TeamMember[]>([]);

  readonly isLoadingTeams = signal(false);

  readonly isLoadingMembers = signal(false);

  readonly isSubmitting = signal(false);

  readonly isUploadingAttachments = signal(false);

  readonly error = signal<string | null>(null);

  readonly selectedFiles = signal<File[]>([]);

  /**
   * Stores the task ID after successful creation.
   *
   * If attachment upload fails, the next submission
   * retries the attachments instead of creating
   * another task.
   */
  readonly createdTaskId = signal<string | null>(null);

  /**
   * Keeps track of successfully uploaded files.
   * This prevents uploading the same files again
   * when retrying after a partial failure.
   */
  readonly uploadedFiles = signal<Set<File>>(new Set());

  // --------------------------------------------------
  // Reactive form
  // --------------------------------------------------

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(150)]],

    description: [''],

    status: ['ToDo', Validators.required],

    priority: ['Medium', Validators.required],

    deadline: [this.getDefaultDeadline(), Validators.required],

    teamId: ['', Validators.required],

    assignedToId: ['', Validators.required],
  });

  // --------------------------------------------------
  // Lifecycle hooks
  // --------------------------------------------------

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['task'] && this.task) {
      this.form.patchValue({
        title: this.task.title,
        description: this.task.description ?? '',
        status: this.task.status,
        priority: this.task.priority,
        deadline: this.task.deadline ? this.task.deadline.substring(0, 10) : '',
        teamId: this.task.teamId,
        assignedToId: this.task.assignedToId ?? '',
      });

      // These fields are display-only in Edit mode
      // because UpdateTaskRequest does not support them.
      this.form.controls.teamId.clearValidators();
      this.form.controls.assignedToId.clearValidators();

      this.form.controls.teamId.updateValueAndValidity();
      this.form.controls.assignedToId.updateValueAndValidity();
    }
  }

  ngOnInit(): void {
    // if (!this.task) {
    //   this.loadTeams();
    // }
    this.loadTeams();
  }

  // --------------------------------------------------
  // Default deadline
  // --------------------------------------------------

  private getDefaultDeadline(): string {
    const date = new Date();

    date.setDate(date.getDate() + 7);

    const year = date.getFullYear();

    const month = String(date.getMonth() + 1).padStart(2, '0');

    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  // --------------------------------------------------
  // Team management
  // --------------------------------------------------

  loadTeams(): void {
    this.isLoadingTeams.set(true);

    this.teamService
      .getTeams()
      .pipe(finalize(() => this.isLoadingTeams.set(false)))
      .subscribe({
        next: (teams) => {
          this.teams.set(teams ?? []);

          if (this.task?.teamId) {
            // Edit mode: preserve the task's existing team.
            this.form.controls.teamId.setValue(this.task.teamId);
            this.loadTeamMembers(this.task.teamId);
          } else if (teams?.length > 0) {
            // Create mode: select the first available team.
            const firstTeamId = teams[0].id;
            this.form.controls.teamId.setValue(firstTeamId);
            this.loadTeamMembers(firstTeamId);
          }
        },
        error: (err) => {
          console.error('Teams loading error:', err);
          this.error.set(this.getErrorMessage(err, 'Failed to load teams.'));
        },
      });
  }

  onTeamChange(teamId: string): void {
    this.form.controls.teamId.setValue(teamId);

    this.form.controls.assignedToId.setValue('');

    this.teamMembers.set([]);

    if (teamId) {
      this.loadTeamMembers(teamId);
    }
  }

  loadTeamMembers(teamId: string): void {
    this.isLoadingMembers.set(true);
    this.teamMembers.set([]);

    this.teamService
      .getTeamById(teamId)
      .pipe(finalize(() => this.isLoadingMembers.set(false)))
      .subscribe({
        next: (team) => {
          const members = team.members ?? [];
          this.teamMembers.set(members);

          if (this.task) {
            // Edit mode: preserve the existing assigned member.
            this.form.controls.assignedToId.setValue(this.task.assignedToId ?? '');
          } else if (members.length > 0) {
            // Create mode: select the first member.
            this.form.controls.assignedToId.setValue(members[0].id);
          }
        },
        error: (err) => {
          console.error('Team members loading error:', err);
          this.teamMembers.set([]);
          this.error.set(this.getErrorMessage(err, 'Failed to load team members.'));
        },
      });
  }

  // --------------------------------------------------
  // Attachment selection
  // --------------------------------------------------

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    const files = Array.from(input.files ?? []);

    if (files.length === 0) {
      return;
    }

    this.selectedFiles.update((current) => [...current, ...files]);

    // Allow selecting the same file again.
    input.value = '';
  }

  removeSelectedFile(index: number): void {
    this.selectedFiles.update((files) => files.filter((_, i) => i !== index));
  }

  // --------------------------------------------------
  // Submit form
  // --------------------------------------------------

  submit(): void {
    if (this.isSubmitting()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();

      this.error.set('Please complete all required fields.');

      return;
    }

    this.error.set(null);

    this.isSubmitting.set(true);

    // Edit existing task.
    if (this.task) {
      this.updateTask();

      return;
    }

    // A task was already created.
    // Retry pending attachments instead of creating
    // another task.
    const existingTaskId = this.createdTaskId();

    if (existingTaskId) {
      this.uploadPendingAttachments(existingTaskId);

      return;
    }

    // Create a new task.
    this.createTask();
  }

  // --------------------------------------------------
  // Create task
  // --------------------------------------------------

  private createTask(): void {
    const values = this.form.getRawValue();

    const request: CreateTaskRequest = {
      title: values.title.trim(),

      description: values.description.trim() || null,

      status: values.status,

      priority: values.priority,

      deadline: values.deadline,

      teamId: values.teamId,

      assignedToId: values.assignedToId,
    };

    this.taskService.createTask(request).subscribe({
      next: (createdTask) => {
        if (!createdTask?.id) {
          this.isSubmitting.set(false);

          this.error.set('Task was created, but the server did not return its ID.');

          return;
        }

        // Save the created task ID.
        this.createdTaskId.set(createdTask.id);

        // Notify the parent that the task exists.
        this.saved.emit();

        // Upload selected attachments.
        this.uploadPendingAttachments(createdTask.id);
      },

      error: (err) => {
        console.error('Create task error:', err);

        this.isSubmitting.set(false);

        this.error.set(this.getErrorMessage(err, 'Failed to create task.'));
      },
    });
  }

  // --------------------------------------------------
  // Upload attachments
  // --------------------------------------------------

  private uploadPendingAttachments(taskId: string): void {
    const uploaded = this.uploadedFiles();

    // Only upload files that have not succeeded yet.
    const pendingFiles = this.selectedFiles().filter((file) => !uploaded.has(file));

    if (pendingFiles.length === 0) {
      this.isSubmitting.set(false);

      this.isUploadingAttachments.set(false);

      this.saved.emit();

      this.close();

      return;
    }

    this.isUploadingAttachments.set(true);

    from(pendingFiles)
      .pipe(
        // Upload sequentially.
        concatMap((file) =>
          this.attachmentService.upload(taskId, file).pipe(
            tap(() => {
              // Mark this file as successfully uploaded.
              this.uploadedFiles.update((current) => {
                const updated = new Set(current);

                updated.add(file);

                return updated;
              });
            }),
          ),
        ),

        finalize(() => {
          this.isUploadingAttachments.set(false);

          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: () => {
          // Individual upload succeeded.
        },

        error: (err) => {
          console.error('Attachment upload error:', err);

          this.error.set(
            'The task was created, but some attachments could not be uploaded. Click Save again to retry the remaining files.',
          );
        },

        complete: () => {
          this.saved.emit();

          this.close();
        },
      });
  }

  // --------------------------------------------------
  // Update task
  // --------------------------------------------------

  private updateTask(): void {
    if (!this.task) {
      this.isSubmitting.set(false);
      return;
    }

    const values = this.form.getRawValue();

    const request: UpdateTaskRequest = {
      title: values.title.trim(),
      description: values.description.trim() || null,
      priority: values.priority,
      deadline: values.deadline,
    };

    // Check whether the status has changed.
    const statusChanged = values.status !== this.task.status;

    let taskDetailsUpdated = false;

    this.taskService
      .updateTask(this.task.id, request)
      .pipe(
        tap(() => {
          taskDetailsUpdated = true;
        }),

        // Update status only when it has changed.
        switchMap(() => {
          if (statusChanged) {
            return this.taskService.updateTaskStatus(this.task!.id, values.status);
          }

          return of(null);
        }),

        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: () => {
          this.saved.emit();
          this.close();
        },

        error: (err) => {
          console.error('Update task error:', err);

          if (taskDetailsUpdated && statusChanged) {
            this.error.set(
              'Task information was updated, but the status could not be changed. Please try again.',
            );
            return;
          }

          this.error.set(this.getErrorMessage(err, 'Failed to update task.'));
        },
      });
  }

  // --------------------------------------------------
  // Error handling
  // --------------------------------------------------

  private getErrorMessage(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const response = error.error;

      if (typeof response === 'object' && response !== null) {
        if ('detail' in response && typeof response.detail === 'string') {
          return response.detail;
        }

        if ('message' in response && typeof response.message === 'string') {
          return response.message;
        }
      }
    }

    if (
      typeof error === 'object' &&
      error !== null &&
      'message' in error &&
      typeof error.message === 'string'
    ) {
      return error.message;
    }

    return fallback;
  }

  // --------------------------------------------------
  // Modal controls
  // --------------------------------------------------

  close(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.resetFormState();

    this.closed.emit();
  }

  private resetFormState(): void {
    this.selectedFiles.set([]);

    this.uploadedFiles.set(new Set());

    this.createdTaskId.set(null);

    this.error.set(null);

    this.teamMembers.set([]);
  }

  dismissError(): void {
    this.error.set(null);
  }

  get titleControl() {
    return this.form.controls.title;
  }
}
