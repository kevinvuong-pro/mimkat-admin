import { z } from 'zod';

import type { Messages } from '@/types/i18n';

export const RBAC_CATALOG_PAGE_SIZE = 100;

export const errorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error) return error.message;
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return fallback;
};

export const formatRoleName = (name: string, messages: Messages['accessControl']) => {
  const builtInNames: Record<string, string> = {
    user: messages.roleUser,
    admin: messages.roleAdmin,
    'system-admin': messages.roleSystemAdmin,
  };
  return builtInNames[name] ?? name;
};

export const getUserInitials = (label: string) => {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return label.trim().slice(0, 2).toUpperCase() || '?';
};

export const createPermissionSchema = (messages: Messages['accessControl']) =>
  z.object({
    description: z.string().max(200, messages.descriptionMax),
    action: z
      .string()
      .min(1, messages.actionRequired)
      .max(50, messages.actionMax)
      .regex(/^[a-z][a-z0-9_-]*$/, messages.identifierPattern),
    resource: z
      .string()
      .min(1, messages.resourceRequired)
      .max(50, messages.resourceMax)
      .regex(/^[a-z][a-z0-9_-]*$/, messages.identifierPattern),
  });

export const createRoleSchema = (messages: Messages['accessControl']) =>
  z.object({
    description: z.string().max(200, messages.descriptionMax),
    name: z.string().trim().min(2, messages.roleNameMin).max(50, messages.roleNameMax),
  });

export type RoleFormValues = z.infer<ReturnType<typeof createRoleSchema>>;
export type PermissionFormValues = z.infer<ReturnType<typeof createPermissionSchema>>;

export type DeleteTarget =
  | null
  | { id: string; label: string; type: 'permission' }
  | { id: string; type: 'role'; label: string; userCount: number };
