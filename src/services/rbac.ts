import type {
  SaveRoleRequest,
  ListRolesRequest,
  ListUsersRequest,
  SaveRoleResponse,
  DeleteRoleRequest,
  ListRolesResponse,
  ListUsersResponse,
  DeleteRoleResponse,
  SavePermissionRequest,
  AssignUserRolesRequest,
  ListPermissionsRequest,
  SavePermissionResponse,
  AssignUserRolesResponse,
  DeletePermissionRequest,
  ListPermissionsResponse,
  DeletePermissionResponse,
  ListPermissionResourcesResponse,
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';

const saveRole = (data: SaveRoleRequest) => {
  const method = data.id ? 'PATCH' : 'POST';
  const body = {
    name: data.name,
    permissionIds: data.permissionIds,
    description: data.id ? (data.description ?? '') : data.description || undefined,
  };
  const url = data.id ? `/admin/rbac/roles/${encodeURIComponent(data.id)}` : '/admin/rbac/roles';
  return executeRequest<SaveRoleResponse['data']>(() =>
    apiClient.request({ url, method, data: body }),
  );
};

const listRoles = (data: ListRolesRequest) =>
  executeRequest<ListRolesResponse['data']>(() =>
    apiClient.get('/admin/rbac/roles', {
      params: { ...data, search: data.search || undefined },
    }),
  );

const listUsers = (data: ListUsersRequest) =>
  executeRequest<ListUsersResponse['data']>(() =>
    apiClient.get('/admin/rbac/users', {
      params: { ...data, search: data.search || undefined },
    }),
  );

const deleteRole = ({ roleId }: DeleteRoleRequest) =>
  executeRequest<DeleteRoleResponse['data']>(() =>
    apiClient.delete(`/admin/rbac/roles/${encodeURIComponent(roleId)}`),
  );

const savePermission = (data: SavePermissionRequest) => {
  const { id, ...body } = data;
  const method = id ? 'PATCH' : 'POST';
  const url = id ? `/admin/rbac/permissions/${encodeURIComponent(id)}` : '/admin/rbac/permissions';
  return executeRequest<SavePermissionResponse['data']>(() =>
    apiClient.request({ url, method, data: body }),
  );
};

const listPermissions = (data: ListPermissionsRequest) =>
  executeRequest<ListPermissionsResponse['data']>(() =>
    apiClient.get('/admin/rbac/permissions', {
      params: {
        ...data,
        search: data.search || undefined,
        resource: data.resource || undefined,
      },
    }),
  );

const listPermissionResources = () =>
  executeRequest<ListPermissionResourcesResponse['data']>(() =>
    apiClient.get('/admin/rbac/permissions/resources'),
  );

const assignUserRoles = ({ userId, roleIds }: AssignUserRolesRequest) =>
  executeRequest<AssignUserRolesResponse['data']>(() =>
    apiClient.put(`/admin/rbac/users/${encodeURIComponent(userId)}/roles`, { roleIds }),
  );

const deletePermission = ({ permissionId }: DeletePermissionRequest) =>
  executeRequest<DeletePermissionResponse['data']>(() =>
    apiClient.delete(`/admin/rbac/permissions/${encodeURIComponent(permissionId)}`),
  );

export {
  saveRole,
  listRoles,
  listUsers,
  deleteRole,
  savePermission,
  listPermissions,
  assignUserRoles,
  deletePermission,
  listPermissionResources,
};
