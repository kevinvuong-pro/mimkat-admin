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
import { handleApiError } from '@/lib/api/error-handler';

const saveRole = async (data: SaveRoleRequest) => {
  try {
    const method = data.id ? 'PATCH' : 'POST';
    const body = {
      name: data.name,
      permissionIds: data.permissionIds,
      description: data.id ? (data.description ?? '') : data.description || undefined,
    };
    const endpoint = data.id ? `/admin/rbac/roles/${data.id}` : '/admin/rbac/roles';

    const response: SaveRoleResponse = await apiClient.request({
      method,
      data: body,
      url: endpoint,
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const listRoles = async (data: ListRolesRequest) => {
  try {
    const endpoint = '/admin/rbac/roles';

    const response: ListRolesResponse = await apiClient.get(endpoint, {
      params: { ...data, search: data.search || undefined },
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const listUsers = async (data: ListUsersRequest) => {
  try {
    const endpoint = '/admin/rbac/users';

    const response: ListUsersResponse = await apiClient.get(endpoint, {
      params: { ...data, search: data.search || undefined },
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const deleteRole = async ({ roleId }: DeleteRoleRequest) => {
  try {
    const endpoint = `/admin/rbac/roles/${roleId}`;

    const response: DeleteRoleResponse = await apiClient.delete(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const savePermission = async (data: SavePermissionRequest) => {
  try {
    const { id, ...body } = data;
    const method = id ? 'PATCH' : 'POST';
    const endpoint = id ? `/admin/rbac/permissions/${id}` : '/admin/rbac/permissions';

    const response: SavePermissionResponse = await apiClient.request({
      method,
      data: body,
      url: endpoint,
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const listPermissions = async (data: ListPermissionsRequest) => {
  try {
    const endpoint = '/admin/rbac/permissions';

    const response: ListPermissionsResponse = await apiClient.get(endpoint, {
      params: {
        ...data,
        search: data.search || undefined,
        resource: data.resource || undefined,
      },
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const listPermissionResources = async () => {
  try {
    const endpoint = '/admin/rbac/permissions/resources';

    const response: ListPermissionResourcesResponse = await apiClient.get(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const assignUserRoles = async ({ userId, roleIds }: AssignUserRolesRequest) => {
  try {
    const endpoint = `/admin/rbac/users/${userId}/roles`;

    const response: AssignUserRolesResponse = await apiClient.put(endpoint, { roleIds });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const deletePermission = async ({ permissionId }: DeletePermissionRequest) => {
  try {
    const endpoint = `/admin/rbac/permissions/${permissionId}`;

    const response: DeletePermissionResponse = await apiClient.delete(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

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
