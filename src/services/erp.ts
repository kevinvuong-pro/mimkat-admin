import type {
  ErpCustomer,
  ErpEmployee,
  ErpSupplier,
  CustomerType,
  ErpAccessory,
  ErpWarehouse,
  SupplierType,
  ErpDepartment,
  WarehouseType,
  ErpApprovalRule,
  ErpVehicleBrand,
  ErpVehicleModel,
  ErpVehicleVersion,
  ErpCustomerSegment,
} from '@/types/api/erp';
import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';
import type { PaginatedData } from '@/types/api/api-response';

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
}

// Organization
export const listDepartments = (params?: ListParams) =>
  executeRequest<PaginatedData<ErpDepartment>>(() =>
    apiClient.get('/erp/org/departments', { params }),
  );

export const createDepartment = (payload: { code: string; name: string; description?: string }) =>
  executeRequest<ErpDepartment>(() => apiClient.post('/erp/org/departments', payload));

export const listEmployees = (params?: ListParams & { departmentId?: string }) =>
  executeRequest<PaginatedData<ErpEmployee>>(() => apiClient.get('/erp/org/employees', { params }));

export const createEmployee = (payload: {
  userId: string;
  position?: string;
  departmentId?: string;
  employeeCode?: string;
}) => executeRequest<ErpEmployee>(() => apiClient.post('/erp/org/employees', payload));

export const listApprovalRules = () =>
  executeRequest<ErpApprovalRule[]>(() => apiClient.get('/erp/org/approval-rules'));

export const createApprovalRule = (payload: {
  code: string;
  name: string;
  description?: string;
  requiredRoleName: string;
  thresholdAmount?: number;
  thresholdPercent?: number;
  module: 'REPAIR_QUOTE' | 'PURCHASE_ORDER' | 'SALES_DISCOUNT' | 'INVENTORY_ADJUSTMENT';
}) => executeRequest<ErpApprovalRule>(() => apiClient.post('/erp/org/approval-rules', payload));

export const listRbacUsersForErp = () =>
  executeRequest<PaginatedData<{ id: string; email: string; fullName: null | string }>>(() =>
    apiClient.get('/admin/rbac/users', { params: { page: 1, limit: 100 } }),
  );

// Catalog
export const listVehicleBrands = (params?: ListParams) =>
  executeRequest<PaginatedData<ErpVehicleBrand>>(() =>
    apiClient.get('/erp/catalog/brands', { params }),
  );

export const createVehicleBrand = (payload: { code: string; name: string; country?: string }) =>
  executeRequest<ErpVehicleBrand>(() => apiClient.post('/erp/catalog/brands', payload));

export const listVehicleModels = (params?: ListParams & { brandId?: string }) =>
  executeRequest<PaginatedData<ErpVehicleModel>>(() =>
    apiClient.get('/erp/catalog/models', { params }),
  );

export const createVehicleModel = (payload: {
  code: string;
  name: string;
  brandId: string;
  segment?: string;
}) => executeRequest<ErpVehicleModel>(() => apiClient.post('/erp/catalog/models', payload));

export const listVehicleVersions = (params?: ListParams & { brandId?: string; modelId?: string }) =>
  executeRequest<PaginatedData<ErpVehicleVersion>>(() =>
    apiClient.get('/erp/catalog/versions', { params }),
  );

export const createVehicleVersion = (payload: {
  code: string;
  name: string;
  seats?: number;
  modelId: string;
  listPrice: number;
  modelYear: number;
  engineSpec?: string;
  promoPrice?: number;
  transmission: 'AT' | 'MT' | 'CVT' | 'DCT' | 'SINGLE_SPEED';
  fuelType: 'PHEV' | 'DIESEL' | 'HYBRID' | 'ELECTRIC' | 'GASOLINE';
}) => executeRequest<ErpVehicleVersion>(() => apiClient.post('/erp/catalog/versions', payload));

export const listAccessories = (params?: ListParams) =>
  executeRequest<PaginatedData<ErpAccessory>>(() =>
    apiClient.get('/erp/catalog/accessories', { params }),
  );

export const createAccessory = (payload: {
  code: string;
  name: string;
  category?: string;
  unitPrice: number;
  costPrice?: number;
}) => executeRequest<ErpAccessory>(() => apiClient.post('/erp/catalog/accessories', payload));

// Customers
export const listCustomerSegments = () =>
  executeRequest<ErpCustomerSegment[]>(() => apiClient.get('/erp/customers/segments'));

export const listCustomers = (params?: ListParams & { segmentId?: string; type?: CustomerType }) =>
  executeRequest<PaginatedData<ErpCustomer>>(() => apiClient.get('/erp/customers', { params }));

export const createCustomer = (payload: {
  phone: string;
  email?: string;
  notes?: string;
  address?: string;
  fullName: string;
  taxCode?: string;
  province?: string;
  segmentId?: string;
  type: CustomerType;
  nationalId?: string;
  companyName?: string;
}) => executeRequest<ErpCustomer>(() => apiClient.post('/erp/customers', payload));

// Suppliers
export const listSuppliers = (params?: ListParams & { type?: SupplierType }) =>
  executeRequest<PaginatedData<ErpSupplier>>(() => apiClient.get('/erp/suppliers', { params }));

export const createSupplier = (payload: {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  taxCode?: string;
  type: SupplierType;
  contactPerson?: string;
  paymentTermsDays?: number;
}) => executeRequest<ErpSupplier>(() => apiClient.post('/erp/suppliers', payload));

// Warehouses
export const listWarehouses = (params?: ListParams & { type?: WarehouseType }) =>
  executeRequest<PaginatedData<ErpWarehouse>>(() => apiClient.get('/erp/warehouses', { params }));

export const createWarehouse = (payload: {
  code: string;
  name: string;
  address?: string;
  capacity?: number;
  type: WarehouseType;
}) => executeRequest<ErpWarehouse>(() => apiClient.post('/erp/warehouses', payload));

// Update & Soft-Deactivate helpers (ERP preserves audit/ledger integrity)
export const updateDepartment = (
  id: string,
  payload: { name?: string; isActive?: boolean; description?: string },
) => executeRequest<ErpDepartment>(() => apiClient.patch(`/erp/org/departments/${id}`, payload));

export const updateEmployee = (
  id: string,
  payload: { position?: string; isActive?: boolean; departmentId?: null | string },
) => executeRequest<ErpEmployee>(() => apiClient.patch(`/erp/org/employees/${id}`, payload));

export const updateApprovalRule = (
  id: string,
  payload: {
    name?: string;
    isActive?: boolean;
    requiredRoleName?: string;
    thresholdAmount?: null | number;
    thresholdPercent?: null | number;
  },
) =>
  executeRequest<ErpApprovalRule>(() => apiClient.patch(`/erp/org/approval-rules/${id}`, payload));

export const updateVehicleBrand = (
  id: string,
  payload: { name?: string; country?: string; isActive?: boolean },
) => executeRequest<ErpVehicleBrand>(() => apiClient.patch(`/erp/catalog/brands/${id}`, payload));

export const updateVehicleModel = (
  id: string,
  payload: { name?: string; segment?: string; isActive?: boolean },
) => executeRequest<ErpVehicleModel>(() => apiClient.patch(`/erp/catalog/models/${id}`, payload));

export const updateVehicleVersion = (
  id: string,
  payload: {
    name?: string;
    isActive?: boolean;
    listPrice?: number;
    modelYear?: number;
    promoPrice?: null | number;
  },
) =>
  executeRequest<ErpVehicleVersion>(() => apiClient.patch(`/erp/catalog/versions/${id}`, payload));

export const updateAccessory = (
  id: string,
  payload: { name?: string; category?: string; isActive?: boolean; unitPrice?: number },
) => executeRequest<ErpAccessory>(() => apiClient.patch(`/erp/catalog/accessories/${id}`, payload));

export const updateCustomer = (
  id: string,
  payload: {
    email?: string;
    phone?: string;
    address?: string;
    fullName?: string;
    province?: string;
    isActive?: boolean;
    segmentId?: null | string;
  },
) => executeRequest<ErpCustomer>(() => apiClient.patch(`/erp/customers/${id}`, payload));

export const updateSupplier = (
  id: string,
  payload: {
    name?: string;
    phone?: string;
    address?: string;
    taxCode?: string;
    isActive?: boolean;
    contactPerson?: string;
    paymentTermsDays?: number;
  },
) => executeRequest<ErpSupplier>(() => apiClient.patch(`/erp/suppliers/${id}`, payload));

export const updateWarehouse = (
  id: string,
  payload: { name?: string; address?: string; capacity?: number; isActive?: boolean },
) => executeRequest<ErpWarehouse>(() => apiClient.patch(`/erp/warehouses/${id}`, payload));
