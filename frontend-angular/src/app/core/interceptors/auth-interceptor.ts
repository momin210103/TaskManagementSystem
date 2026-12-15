import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';

import { inject } from '@angular/core';
import { Router } from '@angular/router';

import { catchError, finalize, map, shareReplay, switchMap, throwError, Observable } from 'rxjs';

import { AuthStateService } from '../services/auth-state';

export const AUTH_RETRY = new HttpContextToken<boolean>(() => false);

let refreshInFlight$: Observable<string> | null = null;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authState = inject(AuthStateService);
  const router = inject(Router);

  const isApiRequest = req.url.startsWith('/api/');

  const isAuthEndpoint =
    req.url.includes('/auth/login') ||
    req.url.includes('/auth/register') ||
    req.url.includes('/auth/refresh') ||
    req.url.includes('/auth/logout');

  if (!isApiRequest || isAuthEndpoint) {
    return next(req);
  }

  const token = authState.accessToken();

  const authReq = token
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      })
    : req;

  return next(authReq).pipe(
    catchError((error) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }

      // Do not retry the same request more than once.
      if (req.context.get(AUTH_RETRY)) {
        authState.handleSessionExpired();
        void router.navigate(['/login']);
        return throwError(() => error);
      }

      if (!authState.refreshToken()) {
        authState.handleSessionExpired();
        void router.navigate(['/login']);
        return throwError(() => error);
      }

      if (!refreshInFlight$) {
        refreshInFlight$ = authState.refreshSession().pipe(
          map((response) => response.accessToken),
          shareReplay({
            bufferSize: 1,
            refCount: false,
          }),
          finalize(() => {
            refreshInFlight$ = null;
          }),
        );
      }

      return refreshInFlight$.pipe(
        switchMap((newToken) => {
          const retryReq = req.clone({
            context: req.context.set(AUTH_RETRY, true),
            setHeaders: {
              Authorization: `Bearer ${newToken}`,
            },
          });

          return next(retryReq);
        }),
        catchError((refreshError) => {
          authState.handleSessionExpired();
          void router.navigate(['/login']);
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
