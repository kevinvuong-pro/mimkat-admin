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
}

interface ListUsersRequest extends ListRolesRequest {
  search: string;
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

type ListPermissionsRequest = ListRolesRequest;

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

interface AssignUserRolesResponse extends SuccessResponse<null> {}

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

  // Responses
  SaveRoleResponse,
  ListRolesResponse,
  ListUsersResponse,
  DeleteRoleResponse,
  SavePermissionResponse,
  ListPermissionsResponse,
  AssignUserRolesResponse,
  DeletePermissionResponse,
};
