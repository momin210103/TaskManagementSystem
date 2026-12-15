export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  teamId: string | null;
  createdAt: string;
}

export interface UsersResponse {
  items: User[];
  totalCount: number;
}

export interface UserQuery {
  page: number;
  pageSize: number;
  role?: string;
}

export interface UpdateUserRoleRequest {
  role: string;
}

export interface UpdateUserTeamRequest {
  teamId: string | null;
}
export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  teamId: string | null;
}
