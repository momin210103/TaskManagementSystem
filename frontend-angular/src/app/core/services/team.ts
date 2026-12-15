import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

import {
  Team,
  TeamDetails,
  CreateTeamRequest,
  UpdateTeamRequest,
  AddTeamMemberRequest,
} from '../models/team.model';

@Injectable({
  providedIn: 'root',
})
export class TeamService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/teams`;

  // GET: /api/teams
  getTeams(): Observable<Team[]> {
    return this.http.get<Team[]>(this.apiUrl);
  }

  // GET: /api/teams/{id}
  getTeamById(id: string): Observable<TeamDetails> {
    return this.http.get<TeamDetails>(`${this.apiUrl}/${id}`);
  }

  // POST: /api/teams
  createTeam(request: CreateTeamRequest): Observable<unknown> {
    return this.http.post<unknown>(this.apiUrl, request);
  }

  // PUT: /api/teams/{id}
  updateTeam(id: string, request: UpdateTeamRequest): Observable<unknown> {
    return this.http.put<unknown>(`${this.apiUrl}/${id}`, request);
  }

  // POST: /api/teams/{teamId}/members
  addMember(teamId: string, userId: string): Observable<unknown> {
    const body: AddTeamMemberRequest = { userId };

    return this.http.post<unknown>(`${this.apiUrl}/${teamId}/members`, body);
  }
  //Add Member
  //Post: /api/team/{id}/members/{userId}

  // DELETE: /api/teams/{id}/members/{userId}
  removeMember(teamId: string, userId: string): Observable<unknown> {
    return this.http.delete<unknown>(`${this.apiUrl}/${teamId}/members/${userId}`);
  }
}
