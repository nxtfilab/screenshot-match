import { queryOptions } from "@tanstack/react-query";

import type { AuditFilters } from "./ops-models";
import {
  adminNotificationsLog,
  dataIntegrity,
  directory,
  getMyProfile,
  getTask,
  listActivityForEntity,
  listAttentionItems,
  listAuditLog,
  listMilestones,
  listNotifications,
  listStageGates,
  listTasks,
  listUsers,
  listWorkstreams,
  unreadNotificationCount,
} from "./ops.functions";

// One place for query keys, so writes can invalidate exactly what they touch.
export const tasksQuery = () => queryOptions({ queryKey: ["tasks"], queryFn: () => listTasks({ data: {} }) });
export const taskQuery = (taskId: string) =>
  queryOptions({ queryKey: ["task", taskId], queryFn: () => getTask({ data: { taskId } }) });
export const milestonesQuery = () => queryOptions({ queryKey: ["milestones"], queryFn: () => listMilestones() });
export const workstreamsQuery = () => queryOptions({ queryKey: ["workstreams"], queryFn: () => listWorkstreams() });
export const stageGatesQuery = () => queryOptions({ queryKey: ["stage-gates"], queryFn: () => listStageGates() });
export const attentionQuery = () => queryOptions({ queryKey: ["attention-items"], queryFn: () => listAttentionItems() });
export const directoryQuery = () =>
  queryOptions({ queryKey: ["directory"], queryFn: () => directory(), staleTime: 60_000 });
export const activityQuery = (entityType: string, entityId: string, limit = 50) =>
  queryOptions({
    queryKey: ["activity", entityType, entityId, limit],
    queryFn: () => listActivityForEntity({ data: { entityType, entityId, limit } }),
  });
export const auditQuery = (filters: AuditFilters) =>
  queryOptions({ queryKey: ["audit", filters], queryFn: () => listAuditLog({ data: filters }) });
export const notificationsQuery = () =>
  queryOptions({ queryKey: ["notifications", "list"], queryFn: () => listNotifications() });
export const unreadQuery = () =>
  queryOptions({ queryKey: ["notifications", "unread"], queryFn: () => unreadNotificationCount() });
export const profileQuery = () => queryOptions({ queryKey: ["profile"], queryFn: () => getMyProfile() });
export const integrityQuery = () => queryOptions({ queryKey: ["integrity"], queryFn: () => dataIntegrity() });
export const usersQuery = () => queryOptions({ queryKey: ["users"], queryFn: () => listUsers() });
export const notificationsLogQuery = () =>
  queryOptions({ queryKey: ["notifications-log"], queryFn: () => adminNotificationsLog({ data: { limit: 100 } }) });
