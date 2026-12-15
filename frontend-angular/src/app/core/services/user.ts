import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

import {
  User,
  UsersResponse,
  UserQuery,
  UpdateUserRoleRequest,
  UpdateUserTeamRequest,
  CreateUserRequest,
} from '../models/user.model';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/users`;

  createUser(request: CreateUserRequest): Observable<string> {
    return this.http.post(`${environment.apiUrl}/user-creation`, request, { responseType: 'text' });
  }

  // GET: /api/users/me
  getCurrentUser(): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/me`);
  }

  // GET: /api/users?page=1&pageSize=10&role=Manager
  getUsers(query: UserQuery): Observable<UsersResponse> {
    return this.http.get<UsersResponse>(this.apiUrl, {
      params: {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.role ? { role: query.role } : {}),
      },
    });
  }

  // GET: /api/users/{id}
  getUserById(id: string): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/${id}`);
  }

  // PATCH: /api/user-administration/{id}/role
  updateUserRole(id: string, role: string): Observable<unknown> {
    const body: UpdateUserRoleRequest = { role };

    return this.http.patch<unknown>(`${environment.apiUrl}/user-administration/${id}/role`, body);
  }

  // PATCH: /api/users/{id}/team
  updateUserTeam(id: string, teamId: string | null): Observable<unknown> {
    const body: UpdateUserTeamRequest = { teamId };

    return this.http.patch<unknown>(`${environment.apiUrl}/user-administration/${id}/team`, body);
  }
}
