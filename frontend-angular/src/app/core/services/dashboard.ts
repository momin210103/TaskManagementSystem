import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

import {
  DashboardAnalytics,
  DashboardSummary,
  DashboardTasksResponse,
  DashboardTaskQuery,
} from '../models/dashboard.model';

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/dashboard`;

  getSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${this.apiUrl}/summary`);
  }

  getAnalytics(): Observable<DashboardAnalytics> {
    return this.http.get<DashboardAnalytics>(`${this.apiUrl}/analytics`);
  }

  getTasks(query: DashboardTaskQuery): Observable<DashboardTasksResponse> {
    let params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize)
      .set('sortBy', query.sortBy)
      .set('sortDirection', query.sortDirection);

    if (query.status) {
      params = params.set('status', query.status);
    }

    if (query.priority) {
      params = params.set('priority', query.priority);
    }

    if (query.deadline) {
      params = params.set('deadline', query.deadline);
    }

    if (query.deadlineFrom) {
      params = params.set('deadlineFrom', query.deadlineFrom);
    }

    if (query.deadlineTo) {
      params = params.set('deadlineTo', query.deadlineTo);
    }

    if (query.overdueOnly) {
      params = params.set('overdueOnly', 'true');
    }

    if (query.excludeDone) {
      params = params.set('excludeDone', 'true');
    }

    return this.http.get<DashboardTasksResponse>(`${this.apiUrl}/tasks`, { params });
  }
}
