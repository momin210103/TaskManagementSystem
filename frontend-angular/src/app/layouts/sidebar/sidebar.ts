
import { Component, EventEmitter, Input, Output, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthStateService } from '../../core/services/auth-state';

interface NavigationItem {
  label: string;
  path: string;
  icon: string;
  roles: string[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss'
})
export class Sidebar {
  private readonly authState = inject(AuthStateService);

  @Input() isOpen = false;
  @Output() closeSidebar = new EventEmitter<void>();

  private readonly navigationItems: NavigationItem[] = [
    {
      label: 'Dashboard',
      path: '/dashboard',
      icon: 'dashboard',
      roles: ['Admin', 'Manager', 'User']
    },
    {
      label: 'Users',
      path: '/users',
      icon: 'users',
      roles: ['Admin']
    },
    {
      label: 'Teams',
      path: '/teams',
      icon: 'teams',
      roles: ['Admin', 'Manager']
    },
    {
      label: 'Tasks',
      path: '/tasks',
      icon: 'tasks',
      roles: ['Admin', 'Manager', 'User']
    },
    {
      label: 'Calendar',
      path: '/calendar',
      icon: 'calendar',
      roles: ['Admin', 'Manager', 'User']
    },
    {
      label: 'Notifications',
      path: '/notifications',
      icon: 'bell',
      roles: ['Admin', 'Manager', 'User']
    }
  ];

  readonly filteredNavigation = computed(() => {
    const currentRole = this.authState.user()?.role?.toLowerCase();

    return this.navigationItems.filter(item =>
      item.roles.some(role => role.toLowerCase() === currentRole)
    );
  });

  get userEmail(): string {
    return this.authState.user()?.email || 'User';
  }

  get userRole(): string {
    return this.authState.user()?.role || 'User';
  }

  get userInitial(): string {
    return this.userEmail.charAt(0).toUpperCase() || 'U';
  }

  onNavigate(): void {
    this.closeSidebar.emit();
  }
}
