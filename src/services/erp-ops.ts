import type {
  ErpLead,
  LeadSource,
  LeadStatus,
  ErpQuotation,
  ErpTestDrive,
  ErpSalesOrder,
  VehicleStatus,
  ErpInventoryTx,
  ErpVehicleUnit,
  ErpPurchaseOrder,
} from '@/types/api/erp-ops';
import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';
import type { PaginatedData } from '@/types/api/api-response';

// CRM
export const listLeads = (params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: LeadStatus;
}) => executeRequest<PaginatedData<ErpLead>>(() => apiClient.get('/erp/crm/leads', { params }));

export const createLead = (payload: {
  phone: string;
  email?: string;
  notes?: string;
  fullName: string;
  source?: LeadSource;
  budgetAmount?: number;
  interestedModelText?: string;
}) => executeRequest<ErpLead>(() => apiClient.post('/erp/crm/leads', payload));

export const transitionLeadStatus = (id: string, status: LeadStatus, lostReason?: string) =>
  executeRequest<ErpLead>(() =>
    apiClient.patch(`/erp/crm/leads/${id}/status`, { status, lostReason }),
  );

export const convertLeadToCustomer = (id: string) =>
  executeRequest<{ lead: ErpLead }>(() => apiClient.post(`/erp/crm/leads/${id}/convert`));

export const listTestDrives = (params?: { page?: number; limit?: number }) =>
  executeRequest<PaginatedData<ErpTestDrive>>(() =>
    apiClient.get('/erp/crm/test-drives', { params }),
  );

export const createTestDrive = (payload: {
  leadId: string;
  scheduledAt: string;
  licenseNumber?: string;
  vehicleUnitId?: string;
}) => executeRequest<ErpTestDrive>(() => apiClient.post('/erp/crm/test-drives', payload));

export const updateTestDrive = (
  id: string,
  payload: { feedback?: string; status: 'NO_SHOW' | 'CANCELLED' | 'COMPLETED' | 'SCHEDULED' },
) => executeRequest<ErpTestDrive>(() => apiClient.patch(`/erp/crm/test-drives/${id}`, payload));

// Inventory
export const listVehicleUnits = (params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: VehicleStatus;
}) =>
  executeRequest<PaginatedData<ErpVehicleUnit>>(() =>
    apiClient.get('/erp/inventory/vehicles', { params }),
  );

export const receiveVehicleUnit = (payload: {
  vin: string;
  notes?: string;
  versionId: string;
  warehouseId: string;
  engineNumber?: string;
  purchasePrice: number;
  manufactureYear: number;
}) =>
  executeRequest<ErpVehicleUnit>(() => apiClient.post('/erp/inventory/vehicles/receive', payload));

export const listInventoryTransactions = (params?: { page?: number; limit?: number }) =>
  executeRequest<PaginatedData<ErpInventoryTx>>(() =>
    apiClient.get('/erp/inventory/transactions', { params }),
  );

export interface ErpVehicleTransfer {
  id: string;
  createdAt: string;
  transferCode: string;
  reason: null | string;
  toWarehouse: { id: string; code: string; name: string };
  fromWarehouse: { id: string; code: string; name: string };
  status: 'APPROVED' | 'CANCELLED' | 'COMPLETED' | 'REQUESTED' | 'IN_TRANSIT';
  vehicleUnit: {
    id: string;
    vin: string;
    status: VehicleStatus;
    version: { name: string; model: { name: string } };
  };
}

export const listVehicleTransfers = (params?: { page?: number; limit?: number }) =>
  executeRequest<PaginatedData<ErpVehicleTransfer>>(() =>
    apiClient.get('/erp/inventory/transfers', { params }),
  );

export const requestVehicleTransfer = (payload: {
  reason?: string;
  toWarehouseId: string;
  vehicleUnitId: string;
}) => executeRequest<ErpVehicleTransfer>(() => apiClient.post('/erp/inventory/transfers', payload));

export const approveVehicleTransfer = (id: string) =>
  executeRequest<ErpVehicleTransfer>(() =>
    apiClient.post(`/erp/inventory/transfers/${id}/approve`),
  );

export const dispatchVehicleTransfer = (id: string) =>
  executeRequest<ErpVehicleTransfer>(() =>
    apiClient.post(`/erp/inventory/transfers/${id}/dispatch`),
  );

export const receiveVehicleTransfer = (id: string) =>
  executeRequest<ErpVehicleTransfer>(() =>
    apiClient.post(`/erp/inventory/transfers/${id}/receive`),
  );

// Procurement
export const listPurchaseOrders = (params?: { page?: number; limit?: number }) =>
  executeRequest<PaginatedData<ErpPurchaseOrder>>(() =>
    apiClient.get('/erp/procurement/purchase-orders', { params }),
  );

export const createPurchaseOrder = (payload: {
  notes?: string;
  supplierId: string;
  expectedDate?: string;
  items: { quantity: number; unitCost: number; versionId: string }[];
}) =>
  executeRequest<ErpPurchaseOrder>(() =>
    apiClient.post('/erp/procurement/purchase-orders', payload),
  );

export const submitPurchaseOrder = (id: string) =>
  executeRequest<ErpPurchaseOrder>(() =>
    apiClient.post(`/erp/procurement/purchase-orders/${id}/submit`),
  );

export const approvePurchaseOrder = (id: string) =>
  executeRequest<ErpPurchaseOrder>(() =>
    apiClient.post(`/erp/procurement/purchase-orders/${id}/approve`),
  );

export const receivePurchaseOrderVehicles = (
  id: string,
  vehicles: {
    vin: string;
    warehouseId: string;
    engineNumber?: string;
    manufactureYear: number;
    purchaseOrderItemId: string;
  }[],
) =>
  executeRequest<ErpPurchaseOrder>(() =>
    apiClient.post(`/erp/procurement/purchase-orders/${id}/receive`, { vehicles }),
  );

// Sales
export const listQuotations = (params?: { page?: number; limit?: number }) =>
  executeRequest<PaginatedData<ErpQuotation>>(() =>
    apiClient.get('/erp/sales/quotations', { params }),
  );

export const createQuotation = (payload: {
  notes?: string;
  versionId: string;
  customerId: string;
  otherFees?: number;
  discountPercent?: number;
  registrationFee?: number;
  accessories?: { quantity: number; accessoryId: string }[];
}) => executeRequest<ErpQuotation>(() => apiClient.post('/erp/sales/quotations', payload));

export const approveQuotation = (id: string) =>
  executeRequest<ErpQuotation>(() => apiClient.post(`/erp/sales/quotations/${id}/approve`));

export const convertQuotationToOrder = (id: string) =>
  executeRequest<ErpSalesOrder>(() => apiClient.post(`/erp/sales/quotations/${id}/convert`));

export const listSalesOrders = (params?: { page?: number; limit?: number }) =>
  executeRequest<PaginatedData<ErpSalesOrder>>(() =>
    apiClient.get('/erp/sales/orders', { params }),
  );

export const reserveVehicleForOrder = (orderId: string, vehicleUnitId: string) =>
  executeRequest<ErpSalesOrder>(() =>
    apiClient.post(`/erp/sales/orders/${orderId}/reserve`, { vehicleUnitId }),
  );

export const createSalesContract = (id: string) =>
  executeRequest<ErpSalesOrder>(() => apiClient.post(`/erp/sales/orders/${id}/contract`));

export const deliverSalesOrder = (id: string) =>
  executeRequest<ErpSalesOrder>(() => apiClient.post(`/erp/sales/orders/${id}/deliver`));

export const cancelSalesOrder = (id: string, reason: string) =>
  executeRequest<ErpSalesOrder>(() => apiClient.post(`/erp/sales/orders/${id}/cancel`, { reason }));

// Parts
export const createSparePart = (payload: {
  sku: string;
  name: string;
  unit?: string;
  costPrice: number;
  unitPrice: number;
  minStockLevel?: number;
}) => executeRequest(() => apiClient.post('/erp/parts', payload));

export const receivePartStock = (payload: {
  note?: string;
  partId: string;
  quantity: number;
  warehouseId: string;
}) => executeRequest(() => apiClient.post('/erp/parts/receive', payload));

export const issuePartStock = (payload: {
  note?: string;
  partId: string;
  quantity: number;
  warehouseId: string;
}) => executeRequest(() => apiClient.post('/erp/parts/issue', payload));

// Service
export const createServiceAppointment = (payload: {
  notes?: string;
  customerId: string;
  plateNumber: string;
  scheduledAt: string;
  serviceType: string;
  vehicleInfo: string;
}) => executeRequest(() => apiClient.post('/erp/service/appointments', payload));

export const createRepairOrder = (payload: {
  complaint?: string;
  customerId: string;
  mileageKm?: number;
  plateNumber: string;
  vehicleInfo: string;
}) => executeRequest(() => apiClient.post('/erp/service/repair-orders', payload));

export const addRepairOrderItem = (
  repairOrderId: string,
  payload: {
    partId?: string;
    quantity: number;
    unitPrice: number;
    description: string;
    warehouseId?: string;
    type: 'PART' | 'LABOR';
  },
) =>
  executeRequest(() =>
    apiClient.post(`/erp/service/repair-orders/${repairOrderId}/items`, payload),
  );

export const transitionRepairOrderStatus = (
  repairOrderId: string,
  status: string,
  inspectionNotes?: string,
) =>
  executeRequest(() =>
    apiClient.patch(`/erp/service/repair-orders/${repairOrderId}/status`, {
      status,
      inspectionNotes,
    }),
  );

// Finance
export const recordFinanceTransaction = (payload: {
  note?: string;
  amount: number;
  salesOrderId?: string;
  referenceCode?: string;
  repairOrderId?: string;
  purchaseOrderId?: string;
  type: 'PAYMENT' | 'RECEIPT';
  method: 'CARD' | 'CASH' | 'BANK_TRANSFER';
  category: 'OTHER' | 'PROCUREMENT' | 'VEHICLE_SALE' | 'SERVICE_REPAIR' | 'OPERATING_EXPENSE';
}) => executeRequest(() => apiClient.post('/erp/finance/transactions', payload));
