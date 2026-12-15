export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  deadline: string;
  teamId: string;
  teamName: string | null;
  assignedToId: string | null;
  assignedToName: string | null;
  assignedById?: string;
  assignedByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TasksResponse {
  items: Task[];
  totalCount: number;
}

export interface TaskQuery {
  page: number;
  pageSize: number;
  status?: string;
  priority?: string;
  deadline?: string;
  deadlineFrom?: string;
  deadlineTo?: string;
  overdueOnly?: boolean;
  excludeDone?: boolean;
  sortBy?: string;
  sortDirection?: string;
}

export interface CreateTaskRequest {
  title: string;
  description: string | null;
  status: string;
  priority: string;
  deadline: string;
  teamId: string;
  assignedToId: string;
}

export interface UpdateTaskRequest {
  title: string;
  description: string | null;
  priority: string;
  deadline: string;
}

export interface UpdateTaskStatusRequest {
  status: string;
}

export interface AssignTaskRequest {
  assignedToId: string;
}
