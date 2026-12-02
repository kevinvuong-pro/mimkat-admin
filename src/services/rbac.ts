import { apiClient } from '@/lib/api/api-client';
import { handleApiError } from '@/lib/api/error-handler';
import type { RbacRole, RbacUser, RbacPermission } from '@/types/rbac';

interface SuccessResponse<T> {
  data: T;
}

const request = async <T>(operation: () => Promise<SuccessResponse<T>>): Promise<T> => {
  try {
    const response = await operation();
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const listRoles = () => request<RbacRole[]>(() => apiClient.get('/admin/rbac/roles'));

const saveRole = (data: {
  id?: string;
  name: string;
  description: string;
  permissionIds: string[];
}) =>
  request<RbacRole>(() =>
    data.id
      ? apiClient.patch(`/admin/rbac/roles/${data.id}`, {
          name: data.name,
          description: data.description || undefined,
          permissionIds: data.permissionIds,
        })
      : apiClient.post('/admin/rbac/roles', {
          name: data.name,
          description: data.description || undefined,
          permissionIds: data.permissionIds,
        }),
  );

const deleteRole = (roleId: string) =>
  request<null>(() => apiClient.delete(`/admin/rbac/roles/${roleId}`));

const listPermissions = () =>
  request<RbacPermission[]>(() => apiClient.get('/admin/rbac/permissions'));

const savePermission = (data: {
  id?: string;
  resource: string;
  action: string;
  description: string;
}) =>
  request<RbacPermission>(() =>
    data.id
      ? apiClient.patch(`/admin/rbac/permissions/${data.id}`, data)
      : apiClient.post('/admin/rbac/permissions', data),
  );

const deletePermission = (permissionId: string) =>
  request<null>(() => apiClient.delete(`/admin/rbac/permissions/${permissionId}`));

const listUsers = (search: string) =>
  request<RbacUser[]>(() =>
    apiClient.get('/admin/rbac/users', { params: search ? { search } : undefined }),
  );

const assignUserRoles = (userId: string, roleIds: string[]) =>
  request(() => apiClient.put(`/admin/rbac/users/${userId}/roles`, { roleIds }));

export {
  listRoles,
  saveRole,
  deleteRole,
  listPermissions,
  savePermission,
  deletePermission,
  listUsers,
  assignUserRoles,
};
