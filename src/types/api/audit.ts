import type { PaginatedData, SuccessResponse } from './api-response';

export type AuditScope = 'SYSTEM' | 'GENEALOGY';

export interface AuditActorSummary {
  id: string;
  email?: string;
  avatar?: null | string;
  fullName: null | string;
  username: null | string;
}

export interface AuditLogItem {
  id: string;
  action: string;
  createdAt: string;
  scope: AuditScope;
  entityType: string;
  actorId: null | string;
  entityId: null | string;
  ipAddress?: null | string;
  userAgent?: null | string;
  genealogyId: null | string;
  actor: null | AuditActorSummary;
  metadata: null | Record<string, unknown>;
}

export interface ListSystemAuditLogsRequest {
  page?: number;
  limit?: number;
  action?: string;
  actorId?: string;
  entityType?: string;
}

export type ListSystemAuditLogsResponse = SuccessResponse<PaginatedData<AuditLogItem>>;
