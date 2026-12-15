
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
  deadline?: string;
  deadlineFrom?: string;
  deadlineTo?: string;
  overdueOnly?: boolean;
  excludeDone?: boolean;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
}

export interface StatusDistributionItem {
  status: string;
  count: number;
}

export interface PriorityDistributionItem {
  priority: string;
  count: number;
}

export interface TeamWorkloadItem {
  teamId: string;
  teamName: string;
  totalTasks: number;
  openTasks: number;
  doneTasks: number;
  overdueTasks: number;
}

export interface CompletionTrendPoint {
  date: string;
  createdCount: number;
  completedCount: number;
}

export interface DashboardAnalytics {
  statusDistribution: StatusDistributionItem[];
  priorityDistribution: PriorityDistributionItem[];
  teamWorkload: TeamWorkloadItem[];
  completionTrend: CompletionTrendPoint[];
}
