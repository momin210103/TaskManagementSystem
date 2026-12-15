import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { TaskAttachment } from '../models/attachments/task-attachment.model';

@Injectable({
  providedIn: 'root',
})
export class AttachmentService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  upload(taskId: string, file: File): Observable<TaskAttachment> {
    const formData = new FormData();

    formData.append('file', file, file.name);

    return this.http.post<TaskAttachment>(`${this.baseUrl}/tasks/${taskId}/attachments`, formData);
  }

  getByTaskId(taskId: string): Observable<TaskAttachment[]> {
    return this.http.get<TaskAttachment[]>(`${this.baseUrl}/tasks/${taskId}/attachments`);
  }

  download(taskId: string, attachmentId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/tasks/${taskId}/attachments/${attachmentId}`, {
      responseType: 'blob',
    });
  }

  delete(taskId: string, attachmentId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/tasks/${taskId}/attachments/${attachmentId}`);
  }
}
