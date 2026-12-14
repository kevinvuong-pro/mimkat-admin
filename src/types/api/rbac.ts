import { RbacRole, RbacUser, PaginatedData, RbacPermission, SuccessResponse } from '../';

// Requests
interface SaveRoleRequest {
  id?: string;
  name: string;
  description: string;
  permissionIds: string[];
}

interface ListRolesRequest {
  page: number;
  limit: number;
  search?: string;
}

interface ListUsersRequest extends ListRolesRequest {
  isActive?: boolean;
}

interface DeleteRoleRequest {
  roleId: string;
}

interface SavePermissionRequest {
  id?: string;
  action: string;
  resource: string;
  description: string;
}

interface ListPermissionsRequest {
  page: number;
  limit: number;
  search?: string;
  resource?: string;
}

interface PermissionResourceOption {
  count: number;
  resource: string;
}

interface AssignUserRolesRequest {
  userId: string;
  roleIds: string[];
}

interface DeletePermissionRequest {
  permissionId: string;
}

// Responses
interface SaveRoleResponse extends SuccessResponse<RbacRole> {}

interface ListRolesResponse extends SuccessResponse<PaginatedData<RbacRole>> {}

interface ListUsersResponse extends SuccessResponse<PaginatedData<RbacUser>> {}

interface DeleteRoleResponse extends SuccessResponse<null> {}

interface SavePermissionResponse extends SuccessResponse<RbacPermission> {}

interface ListPermissionsResponse extends SuccessResponse<PaginatedData<RbacPermission>> {}

interface ListPermissionResourcesResponse extends SuccessResponse<PermissionResourceOption[]> {}

interface AssignedUserRole {
  roleId: string;
  userId: string;
  role: Pick<RbacRole, 'id' | 'name' | 'isSystem'>;
}

interface AssignUserRolesResponse extends SuccessResponse<null | AssignedUserRole[]> {}

interface DeletePermissionResponse extends SuccessResponse<null> {}

export type {
  // Requests
  SaveRoleRequest,
  ListRolesRequest,
  ListUsersRequest,
  DeleteRoleRequest,
  SavePermissionRequest,
  ListPermissionsRequest,
  AssignUserRolesRequest,
  DeletePermissionRequest,
  PermissionResourceOption,

  // Responses
  SaveRoleResponse,
  ListRolesResponse,
  ListUsersResponse,
  DeleteRoleResponse,
  SavePermissionResponse,
  ListPermissionsResponse,
  AssignUserRolesResponse,
  DeletePermissionResponse,
  ListPermissionResourcesResponse,
};
