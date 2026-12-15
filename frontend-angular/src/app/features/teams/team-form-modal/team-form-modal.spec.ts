import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TeamFormModal } from './team-form-modal';

describe('TeamFormModal', () => {
  let component: TeamFormModal;
  let fixture: ComponentFixture<TeamFormModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeamFormModal],
    }).compileComponents();

    fixture = TestBed.createComponent(TeamFormModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
