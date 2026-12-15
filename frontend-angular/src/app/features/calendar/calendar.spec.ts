import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TaskService } from '../../core/services/task';
import { Calendar } from './calendar';

describe('Calendar', () => {
  let component: Calendar;
  let fixture: ComponentFixture<Calendar>;

  const todayIso = new Date().toISOString().slice(0, 10);

  const mockTaskService = {
    getTasks: () =>
      of({
        items: [
          {
            id: 't1',
            title: 'Ship Analytics Charts',
            description: 'Add Chart.js visualizations',
            status: 'InProgress',
            priority: 'High',
            deadline: todayIso,
            teamId: 'team-1',
            teamName: 'Engineering',
            assignedToId: 'u1',
            assignedToName: 'John',
            createdAt: todayIso,
            updatedAt: todayIso,
          },
        ],
        totalCount: 1,
      }),
    updateTaskStatus: (_id: string, status: string) =>
      of({
        id: 't1',
        title: 'Ship Analytics Charts',
        description: 'Add Chart.js visualizations',
        status,
        priority: 'High',
        deadline: todayIso,
        teamId: 'team-1',
        teamName: 'Engineering',
        assignedToId: 'u1',
        assignedToName: 'John',
        createdAt: todayIso,
        updatedAt: todayIso,
      }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Calendar],
      providers: [
        provideRouter([]),
        { provide: TaskService, useValue: mockTaskService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Calendar);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('loads tasks and plots 42 calendar day cells', () => {
    expect(component).toBeTruthy();
    expect(component.calendarDays().length).toBe(42);
    expect(component.tasks().length).toBe(1);
    expect(component.timelineGroups().length).toBe(1);
  });

  it('opens and closes task quick-view drawer and updates status', () => {
    const task = component.tasks()[0];
    component.openTaskDrawer(task);
    expect(component.selectedTask()?.id).toBe('t1');

    component.updateDrawerTaskStatus('Done');
    expect(component.selectedTask()?.status).toBe('Done');
    expect(component.tasks()[0].status).toBe('Done');

    component.closeDrawer();
    expect(component.selectedTask()).toBeNull();
  });
});
