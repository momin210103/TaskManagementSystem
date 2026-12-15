import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserTeamModal } from './user-team-modal';

describe('UserTeamModal', () => {
  let component: UserTeamModal;
  let fixture: ComponentFixture<UserTeamModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserTeamModal],
    }).compileComponents();

    fixture = TestBed.createComponent(UserTeamModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
