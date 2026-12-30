import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';
import type { PaginatedData } from '@/types/api/api-response';
import type { AuditLogItem, ListSystemAuditLogsRequest } from '@/types/api/audit';

export const listSystemAuditLogs = (params?: ListSystemAuditLogsRequest) =>
  executeRequest<PaginatedData<AuditLogItem>>(() => apiClient.get('/admin/audit-logs', { params }));
