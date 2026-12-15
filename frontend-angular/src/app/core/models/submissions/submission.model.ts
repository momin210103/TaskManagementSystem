export type SubmissionReviewStatus = 'Pending' | 'Approved' | 'ChangesRequested';

export interface TaskSubmissionFile {
  id: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  uploadedAt: string;
}

export interface TaskSubmission {
  id: string;
  taskId: string;
  submittedByUserId: string;
  description: string;
  submittedAt: string;
  reviewStatus: SubmissionReviewStatus;
  reviewedByUserId: string | null;
  reviewComment: string | null;
  reviewedAt: string | null;
  files: TaskSubmissionFile[];
}

export interface SubmissionReviewRequest {
  status: 'Approved' | 'ChangesRequested';
  reviewComment?: string;
}
