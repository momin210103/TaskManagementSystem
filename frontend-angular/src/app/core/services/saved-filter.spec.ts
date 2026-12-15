import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthStateService } from './auth-state';
import { SavedFilterService } from './saved-filter';

describe('SavedFilterService', () => {
  let service: SavedFilterService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        SavedFilterService,
        {
          provide: AuthStateService,
          useValue: {
            user: signal({ id: 'user-1', name: 'Test', email: 'test@test.com', role: 'User', teamId: null }),
          },
        },
      ],
    });
    service = TestBed.inject(SavedFilterService);
  });

  it('saves, lists, and removes filter presets per user', () => {
    expect(service.getAll()).toEqual([]);

    const saved = service.save({
      name: 'High Priority Open',
      status: '',
      priority: 'High',
      sortBy: 'Deadline',
      sortDirection: 'asc',
      overdueOnly: false,
      excludeDone: true,
    });

    expect(saved.length).toBe(1);
    expect(saved[0].name).toBe('High Priority Open');
    expect(service.getAll().length).toBe(1);

    const remaining = service.remove(saved[0].id);
    expect(remaining.length).toBe(0);
    expect(service.getAll()).toEqual([]);
  });
});
