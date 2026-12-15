import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TeamDetailsModa } from './team-details-moda';

describe('TeamDetailsModa', () => {
  let component: TeamDetailsModa;
  let fixture: ComponentFixture<TeamDetailsModa>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeamDetailsModa],
    }).compileComponents();

    fixture = TestBed.createComponent(TeamDetailsModa);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
