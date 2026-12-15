
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthStateService } from '../services/auth-state';

export const roleGuard: CanActivateFn = (route) => {
  const authState = inject(AuthStateService);
  const router = inject(Router);

  if (!authState.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  const allowedRoles = route.data['roles'] as string[] | undefined;
  const currentRole = authState.user()?.role?.toLowerCase();

  if (!allowedRoles?.length) {
    return true;
  }

  const hasPermission = allowedRoles.some(
    role => role.toLowerCase() === currentRole
  );

  return hasPermission
    ? true
    : router.createUrlTree(['/forbidden']);
};
