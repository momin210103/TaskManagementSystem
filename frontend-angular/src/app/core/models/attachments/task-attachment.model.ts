export interface TaskAttachment {
  id: string;
  taskId: string;
  uploadedByUserId: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  uploadedAt: string;
}

export interface TaskAttachmentUpload {
  file: File;
}
