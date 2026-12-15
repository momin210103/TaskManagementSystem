export interface Team {
  id: string;
  name: string;
  managerId: string;
  managerName: string;
  memberCount: number;
  createdAt: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface TeamDetails extends Team {
  managerEmail: string;
  members: TeamMember[];
}

export interface CreateTeamRequest {
  name: string;
  managerId: string;
}

export interface UpdateTeamRequest {
  name: string;
  managerId: string;
}

export interface AddTeamMemberRequest {
  userId: string;
}
