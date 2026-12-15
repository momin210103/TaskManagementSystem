
export interface DashboardSummary {
  totalTasks: number;
  toDoCount: number;
  inProgressCount: number;
  doneCount: number;
  highPriorityCount: number;
  overdueCount: number;
  dueTodayCount: number;
  upcomingCount: number;
}

export interface DashboardTask {
  id: string;
  title: string;
  status: string;
  priority: string;
  deadline: string | null;
  assignedToName: string | null;
  teamName: string | null;
}

export interface DashboardTasksResponse {
  items: DashboardTask[];
  totalCount: number;
}

export interface DashboardTaskQuery {
  page: number;
  pageSize: number;
  status?: string;
  priority?: string;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
}
