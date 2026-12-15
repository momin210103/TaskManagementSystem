import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { TaskSubmission, SubmissionReviewRequest } from '../models/submissions/submission.model';

@Injectable({
  providedIn: 'root',
})
export class SubmissionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  submit(taskId: string, description: string, files: File[]): Observable<TaskSubmission> {
    const formData = new FormData();

    formData.append('description', description);

    files.forEach((file) => {
      formData.append('files', file, file.name);
    });

    return this.http.post<TaskSubmission>(`${this.baseUrl}/tasks/${taskId}/submissions`, formData);
  }

  getByTaskId(taskId: string): Observable<TaskSubmission[]> {
    return this.http.get<TaskSubmission[]>(`${this.baseUrl}/tasks/${taskId}/submissions`);
  }

  getById(id: string): Observable<TaskSubmission> {
    return this.http.get<TaskSubmission>(`${this.baseUrl}/submissions/${id}`);
  }

  downloadFile(submissionId: string, fileId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/submissions/${submissionId}/files/${fileId}`, {
      responseType: 'blob',
    });
  }

  review(submissionId: string, request: SubmissionReviewRequest): Observable<TaskSubmission> {
    return this.http.patch<TaskSubmission>(
      `${this.baseUrl}/submissions/${submissionId}/review`,
      request,
    );
  }
}
