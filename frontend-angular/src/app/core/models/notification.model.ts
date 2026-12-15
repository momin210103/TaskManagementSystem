export interface Notification {
  id: string;
  userId: string;
  taskId: string | null;
  type: NotificationType;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export type NotificationType = 'Assignment' | 'StatusUpdate';
export interface NotificationsResponse {
  items: Notification[];
  totalCount: number;
}
