import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, finalize, map, tap } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { AuthService } from './auth';

import { AuthResponse, AuthUser, LoginRequest, RegisterRequest } from '../models/auth.model';

@Injectable({
  providedIn: 'root',
})
export class AuthStateService {
  private readonly authService = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  private readonly _user = signal<AuthUser | null>(this.getSavedUser());
  private readonly _accessToken = signal<string | null>(localStorage.getItem('tm_access_token'));
  private readonly _refreshToken = signal<string | null>(localStorage.getItem('tm_refresh_token'));
  private readonly _isLoading = signal(true);

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly refreshToken = this._refreshToken.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();

  readonly isAuthenticated = computed(() => !!this._accessToken() && !!this._user());

  readonly isAdmin = computed(() => this._user()?.role?.toLowerCase() === 'admin');

  readonly isManager = computed(() => this._user()?.role?.toLowerCase() === 'manager');

  readonly isUser = computed(() => this._user()?.role?.toLowerCase() === 'user');

  private getSavedUser(): AuthUser | null {
    try {
      const saved = localStorage.getItem('tm_user');
      return saved ? (JSON.parse(saved) as AuthUser) : null;
    } catch {
      return null;
    }
  }

  private saveAuth(response: AuthResponse): AuthUser {
    const { accessToken, refreshToken, user } = response;

    localStorage.setItem('tm_access_token', accessToken);
    localStorage.setItem('tm_refresh_token', refreshToken);
    localStorage.setItem('tm_user', JSON.stringify(user));

    this._accessToken.set(accessToken);
    this._refreshToken.set(refreshToken);
    this._user.set(user);

    return user;
  }

  private clearAuth(): void {
    localStorage.removeItem('tm_access_token');
    localStorage.removeItem('tm_refresh_token');
    localStorage.removeItem('tm_user');

    this._accessToken.set(null);
    this._refreshToken.set(null);
    this._user.set(null);
  }

  handleSessionExpired(): void {
    this.clearAuth();
  }

  refreshSession(): Observable<AuthResponse> {
    const token = this._refreshToken();

    if (!token) {
      this.clearAuth();
      throw new Error('Refresh token is not available.');
    }

    return this.authService
      .refreshToken({
        refreshToken: token,
      })
      .pipe(
        tap((response) => this.saveAuth(response)),
        catchError((error) => {
          this.clearAuth();
          throw error;
        }),
      );
  }

  initialize(): Observable<AuthUser | null> {
    const token = this._accessToken();

    if (!token) {
      this._isLoading.set(false);
      return of(null);
    }

    return this.http.get<AuthUser>(`${this.apiUrl}/users/me`).pipe(
      tap((profile) => {
        this._user.set(profile);
        localStorage.setItem('tm_user', JSON.stringify(profile));
      }),
      catchError(() => {
        this.clearAuth();
        return of(null);
      }),
      finalize(() => this._isLoading.set(false)),
    );
  }

  login(credentials: LoginRequest): Observable<AuthUser> {
    this._isLoading.set(true);

    return this.authService.login(credentials).pipe(
      map((response) => this.saveAuth(response)),
      finalize(() => this._isLoading.set(false)),
    );
  }

  register(data: RegisterRequest): Observable<AuthUser> {
    this._isLoading.set(true);

    return this.authService.register(data).pipe(
      map((response) => this.saveAuth(response)),
      finalize(() => this._isLoading.set(false)),
    );
  }

  logout(): Observable<unknown> {
    const token = this._refreshToken();

    if (!token) {
      this.clearAuth();
      return of(null);
    }

    return this.authService
      .logout({
        refreshToken: token,
      })
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.clearAuth()),
      );
  }

  refreshProfile(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${this.apiUrl}/users/me`).pipe(
      tap((profile) => {
        this._user.set(profile);
        localStorage.setItem('tm_user', JSON.stringify(profile));
      }),
    );
  }
}
