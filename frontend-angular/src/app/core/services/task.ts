import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

import {
  Task,
  TasksResponse,
  TaskQuery,
  CreateTaskRequest,
  UpdateTaskRequest,
  UpdateTaskStatusRequest,
  AssignTaskRequest,
} from '../models/task.model';

@Injectable({
  providedIn: 'root',
})
export class TaskService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/tasks`;

  getTasks(query: TaskQuery): Observable<TasksResponse> {
    return this.http.get<TasksResponse>(this.apiUrl, {
      params: {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.status ? { status: query.status } : {}),
        ...(query.priority ? { priority: query.priority } : {}),
        ...(query.deadline ? { deadline: query.deadline } : {}),
        ...(query.deadlineFrom ? { deadlineFrom: query.deadlineFrom } : {}),
        ...(query.deadlineTo ? { deadlineTo: query.deadlineTo } : {}),
        ...(query.overdueOnly ? { overdueOnly: 'true' } : {}),
        ...(query.excludeDone ? { excludeDone: 'true' } : {}),
        ...(query.sortBy ? { sortBy: query.sortBy } : {}),
        ...(query.sortDirection ? { sortDirection: query.sortDirection } : {}),
      },
    });
  }

  getTaskById(id: string): Observable<Task> {
    return this.http.get<Task>(`${this.apiUrl}/${id}`);
  }

  createTask(data: CreateTaskRequest): Observable<Task> {
    return this.http.post<Task>(this.apiUrl, data);
  }

  updateTask(id: string, data: UpdateTaskRequest): Observable<Task> {
    return this.http.put<Task>(`${this.apiUrl}/${id}`, data);
  }

  updateTaskStatus(id: string, status: string): Observable<Task> {
    const body: UpdateTaskStatusRequest = { status };

    return this.http.patch<Task>(`${this.apiUrl}/${id}/status`, body);
  }

  assignTask(id: string, assignedToId: string): Observable<Task> {
    const body: AssignTaskRequest = { assignedToId };

    return this.http.patch<Task>(`${this.apiUrl}/${id}/assign`, body);
  }

  deleteTask(id: string): Observable<unknown> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }
}
