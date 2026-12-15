import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';

import { Comment as TaskComment } from '../../core/models/comment.model';
import { TaskService } from '../../core/services/task';
import { CommentService } from '../../core/services/comment';
import { AuthStateService } from '../../core/services/auth-state';
import { Task } from '../../core/models/task.model';
import { SubmissionService } from '../../core/services/submission';
import {
  SubmissionReviewRequest,
  TaskSubmission,
} from '../../core/models/submissions/submission.model';
import { AttachmentService } from '../../core/services/attachment';
import { TaskAttachment } from '../../core/models/attachments/task-attachment.model';

@Component({
  selector: 'app-task-details',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './task-details.html',
  styleUrl: './task-details.scss',
})
export class TaskDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly taskService = inject(TaskService);
  private readonly commentService = inject(CommentService);
  private readonly authState = inject(AuthStateService);

  readonly task = signal<Task | null>(null);
  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);

  readonly comments = signal<TaskComment[]>([]);
  readonly newComment = signal('');

  readonly isSubmittingComment = signal(false);
  readonly isDeletingComment = signal(false);
  readonly deletingCommentId = signal<string | null>(null);

  readonly currentUser = this.authState.user;
  readonly isAdmin = this.authState.isAdmin;
  readonly isManager = this.authState.isManager;

  private readonly submissionService = inject(SubmissionService);
  private readonly attachmentService = inject(AttachmentService);

  readonly attachments = signal<TaskAttachment[]>([]);
  readonly isLoadingAttachments = signal(false);
  readonly isUploadingAttachment = signal(false);
  readonly attachmentError = signal<string | null>(null);
  readonly selectedAttachmentFile = signal<File | null>(null);
  readonly deletingAttachmentId = signal<string | null>(null);
  readonly canManageAttachments = () => this.isAdmin() || this.isManager();

  constructor() {
    const taskId = this.route.snapshot.paramMap.get('id');

    if (!taskId) {
      this.error.set('Invalid task ID.');
      this.isLoading.set(false);
      return;
    }

    this.loadTask(taskId);
  }

  // Submission state
  readonly submissions = signal<TaskSubmission[]>([]);
  readonly isLoadingSubmissions = signal(false);
  readonly isSubmittingWork = signal(false);

  readonly submissionDescription = signal('');
  readonly selectedFiles = signal<File[]>([]);

  readonly activeTab = signal<'overview' | 'submissions' | 'attachments'>('overview');

  // Review state
  readonly reviewingSubmissionId = signal<string | null>(null);
  readonly reviewComment = signal('');
  readonly reviewStatus = signal<'Approved' | 'ChangesRequested'>('Approved');
  readonly isReviewing = signal(false);

  readonly isAssignedUser = () => {
    const currentTask = this.task();
    const userId = this.currentUser()?.id;

    return (
      !!currentTask && !!userId && currentTask.assignedToId?.toLowerCase() === userId.toLowerCase()
    );
  };

  readonly canReviewSubmission = () => this.isAdmin() || this.isManager();

  loadAttachments(taskId: string): void {
    this.isLoadingAttachments.set(true);
    this.attachmentError.set(null);

    this.attachmentService.getByTaskId(taskId).subscribe({
      next: (attachments) => {
        this.attachments.set(attachments);
        this.isLoadingAttachments.set(false);
      },
      error: () => {
        this.attachmentError.set('Unable to load attachments.');
        this.isLoadingAttachments.set(false);
      },
    });
  }

  onAttachmentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.selectedAttachmentFile.set(file);
  }

  uploadAttachment(): void {
    const taskId = this.task()?.id;
    const file = this.selectedAttachmentFile();

    if (!taskId || !file || !this.canManageAttachments()) {
      return;
    }

    this.isUploadingAttachment.set(true);
    this.attachmentError.set(null);

    this.attachmentService.upload(taskId, file).subscribe({
      next: (attachment) => {
        this.attachments.update((items) => [attachment, ...items]);
        this.selectedAttachmentFile.set(null);
        this.isUploadingAttachment.set(false);
      },
      error: () => {
        this.attachmentError.set('Unable to upload attachment.');
        this.isUploadingAttachment.set(false);
      },
    });
  }

  downloadAttachment(attachment: TaskAttachment): void {
    const taskId = this.task()?.id;

    if (!taskId) {
      return;
    }

    this.attachmentService.download(taskId, attachment.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');

        anchor.href = url;
        anchor.download = attachment.fileName;
        anchor.click();

        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: () => {
        this.attachmentError.set('Unable to download attachment.');
      },
    });
  }

  deleteAttachment(attachment: TaskAttachment): void {
    const taskId = this.task()?.id;

    if (!taskId || !this.canManageAttachments()) {
      return;
    }

    const confirmed = window.confirm(`Are you sure you want to delete "${attachment.fileName}"?`);

    if (!confirmed) {
      return;
    }

    this.deletingAttachmentId.set(attachment.id);
    this.attachmentError.set(null);

    this.attachmentService.delete(taskId, attachment.id).subscribe({
      next: () => {
        this.attachments.update((items) => items.filter((item) => item.id !== attachment.id));

        this.deletingAttachmentId.set(null);
      },
      error: () => {
        this.attachmentError.set('Unable to delete attachment.');
        this.deletingAttachmentId.set(null);
      },
    });
  }

  // Load task and comments
  loadTask(id: string): void {
    this.isLoading.set(true);
    this.error.set(null);

    forkJoin({
      task: this.taskService.getTaskById(id),
      comments: this.commentService.getComments(id),
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.task.set(response.task);
          this.comments.set(response.comments ?? []);
          this.loadSubmissions(id);
        },
        error: (err) => {
          console.error('Task details loading error:', err);

          this.error.set(
            err?.error?.detail ?? err?.error?.message ?? 'Failed to load task details.',
          );
        },
      });
  }

  setActiveTab(tab: 'overview' | 'submissions' | 'attachments'): void {
    this.activeTab.set(tab);

    const taskId = this.task()?.id;

    if (!taskId) {
      return;
    }

    if (tab === 'submissions') {
      this.loadSubmissions(taskId);
    }

    if (tab === 'attachments') {
      this.loadAttachments(taskId);
    }
  }

  loadSubmissions(taskId: string): void {
    this.isLoadingSubmissions.set(true);

    this.submissionService
      .getByTaskId(taskId)
      .pipe(finalize(() => this.isLoadingSubmissions.set(false)))
      .subscribe({
        next: (result) => this.submissions.set(result ?? []),
        error: (err) => {
          console.error('Submission loading error:', err);
          this.error.set(
            err?.error?.detail ?? err?.error?.message ?? 'Failed to load submissions.',
          );
        },
      });
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);

    this.selectedFiles.update((current) => [...current, ...files]);

    // Allow selecting the same file again after removal.
    input.value = '';
  }

  removeSelectedFile(index: number): void {
    this.selectedFiles.update((files) => files.filter((_, i) => i !== index));
  }

  submitWork(): void {
    const taskId = this.task()?.id;
    const description = this.submissionDescription().trim();
    const files = this.selectedFiles();

    if (!taskId || !this.isAssignedUser()) {
      return;
    }

    if (!description || files.length === 0 || this.isSubmittingWork()) {
      return;
    }

    this.isSubmittingWork.set(true);

    this.submissionService
      .submit(taskId, description, files)
      .pipe(finalize(() => this.isSubmittingWork.set(false)))
      .subscribe({
        next: (submission) => {
          this.submissions.update((current) => [submission, ...current]);
          this.submissionDescription.set('');
          this.selectedFiles.set([]);
        },
        error: (err) => {
          console.error('Submission error:', err);
          this.error.set(err?.error?.detail ?? err?.error?.message ?? 'Failed to submit work.');
        },
      });
  }

  downloadSubmissionFile(submissionId: string, fileId: string, fileName: string): void {
    this.submissionService.downloadFile(submissionId, fileId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');

        anchor.href = url;
        anchor.download = fileName;
        anchor.click();

        URL.revokeObjectURL(url);
      },
      error: (err) => {
        console.error('File download error:', err);
        this.error.set('Failed to download submission file.');
      },
    });
  }

  startReview(submission: TaskSubmission): void {
    this.reviewingSubmissionId.set(submission.id);
    this.reviewComment.set('');
    this.reviewStatus.set('Approved');
  }

  cancelReview(): void {
    if (!this.isReviewing()) {
      this.reviewingSubmissionId.set(null);
      this.reviewComment.set('');
    }
  }

  submitReview(submissionId: string): void {
    if (!this.canReviewSubmission() || this.isReviewing()) {
      return;
    }

    const status = this.reviewStatus();
    const comment = this.reviewComment().trim();

    if (status === 'ChangesRequested' && !comment) {
      this.error.set('A comment is required when requesting changes.');
      return;
    }

    const request: SubmissionReviewRequest = {
      status,
      reviewComment: comment || undefined,
    };

    this.isReviewing.set(true);

    this.submissionService
      .review(submissionId, request)
      .pipe(finalize(() => this.isReviewing.set(false)))
      .subscribe({
        next: (updated) => {
          this.submissions.update((current) =>
            current.map((item) => (item.id === updated.id ? updated : item)),
          );

          this.reviewingSubmissionId.set(null);
          this.reviewComment.set('');
          this.error.set(null);
        },
        error: (err) => {
          console.error('Submission review error:', err);
          this.error.set(
            err?.error?.detail ?? err?.error?.message ?? 'Failed to review submission.',
          );
        },
      });
  }

  // Add comment
  onCommentChange(value: string): void {
    this.newComment.set(value);
  }

  addComment(): void {
    const content = this.newComment().trim();
    const taskId = this.task()?.id;

    if (!taskId || !content || this.isSubmittingComment()) {
      return;
    }

    if (content.length > 2000) {
      return;
    }

    this.isSubmittingComment.set(true);
    this.error.set(null);

    this.commentService
      .createComment(taskId, content)
      .pipe(finalize(() => this.isSubmittingComment.set(false)))
      .subscribe({
        next: (comment) => {
          this.comments.update((current) => [...current, comment]);
          this.newComment.set('');
        },
        error: (err) => {
          console.error('Create comment error:', err);

          this.error.set(err?.error?.detail ?? err?.error?.message ?? 'Failed to post comment.');
        },
      });
  }

  // Comment permissions
  canDeleteComment(comment: TaskComment): boolean {
    const currentUserId = this.currentUser()?.id;

    return (
      this.isAdmin() ||
      this.isManager() ||
      comment.userId?.toLowerCase() === currentUserId?.toLowerCase()
    );
  }

  // Delete comment
  askDeleteComment(commentId: string): void {
    this.deletingCommentId.set(commentId);
  }

  cancelDeleteComment(): void {
    if (!this.isDeletingComment()) {
      this.deletingCommentId.set(null);
    }
  }

  confirmDeleteComment(): void {
    const taskId = this.task()?.id;
    const commentId = this.deletingCommentId();

    if (!taskId || !commentId || this.isDeletingComment()) {
      return;
    }

    this.isDeletingComment.set(true);

    this.commentService
      .deleteComment(taskId, commentId)
      .pipe(finalize(() => this.isDeletingComment.set(false)))
      .subscribe({
        next: () => {
          this.comments.update((current) => current.filter((comment) => comment.id !== commentId));

          this.deletingCommentId.set(null);
        },
        error: (err) => {
          console.error('Delete comment error:', err);

          this.error.set(err?.error?.detail ?? err?.error?.message ?? 'Failed to delete comment.');
        },
      });
  }

  // Formatting helpers
  formatDateTime(value: string): string {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '—';

    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  formatDate(value: string | null | undefined): string {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '—';

    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  getInitials(name: string | null | undefined): string {
    if (!name) return '?';

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  goBack(): void {
    this.router.navigate(['/dashboard']);
  }
}
