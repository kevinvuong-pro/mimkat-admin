export type LeadStatus = 'NEW' | 'WON' | 'LOST' | 'CONTACTED' | 'QUALIFIED' | 'OPPORTUNITY';
export type LeadSource =
  | 'ZALO'
  | 'EVENT'
  | 'OTHER'
  | 'PHONE'
  | 'WEBSITE'
  | 'FACEBOOK'
  | 'REFERRAL'
  | 'SHOWROOM';

export interface ErpLead {
  id: string;
  phone: string;
  fullName: string;
  leadCode: string;
  source: LeadSource;
  status: LeadStatus;
  email: null | string;
  budgetAmount: null | number;
  interestedModelText: null | string;
  _count?: { testDrives: number; interactions: number };
  assignedTo: null | { id: string; email: string; fullName: null | string };
  convertedCustomer: null | { id: string; fullName: string; customerCode: string };
}

export interface ErpTestDrive {
  id: string;
  scheduledAt: string;
  testDriveCode: string;
  feedback: null | string;
  status: 'NO_SHOW' | 'CANCELLED' | 'COMPLETED' | 'SCHEDULED';
  lead: { id: string; phone: string; fullName: string; leadCode: string };
  vehicleUnit: null | {
    id: string;
    vin: string;
    version: { name: string; model: { name: string; brand: { name: string } } };
  };
}

export type VehicleStatus =
  | 'SOLD'
  | 'IN_STOCK'
  | 'RESERVED'
  | 'DELIVERED'
  | 'IN_TRANSIT'
  | 'PRE_DELIVERY';

export interface ErpVehicleUnit {
  id: string;
  vin: string;
  purchasePrice: number;
  status: VehicleStatus;
  manufactureYear: number;
  engineNumber: null | string;
  reservedByOrder: null | string;
  warehouse: { id: string; code: string; name: string };
  exteriorColor: null | { id: string; name: string; hexCode: null | string };
  version: {
    id: string;
    code: string;
    name: string;
    listPrice: number;
    modelYear: number;
    model: { name: string; brand: { name: string } };
  };
}

export interface ErpInventoryTx {
  id: string;
  type: string;
  createdAt: string;
  note: null | string;
  transactionCode: string;
  referenceType: null | string;
  toStatus: null | VehicleStatus;
  fromStatus: null | VehicleStatus;
  vehicleUnit: { id: string; vin: string };
  warehouse: { id: string; code: string; name: string };
}

export interface ErpPurchaseOrder {
  id: string;
  orderCode: string;
  totalAmount: number;
  notes: null | string;
  expectedDate: null | string;
  supplier: { id: string; name: string; supplierCode: string };
  status:
    | 'APPROVAL'
    | 'CANCELLED'
    | 'COMPLETED'
    | 'RECEIVING'
    | 'PURCHASE_ORDER'
    | 'PURCHASE_REQUEST';
  items: {
    id: string;
    quantity: number;
    unitCost: number;
    lineTotal: number;
    receivedQuantity: number;
    version: { name: string; model: { name: string; brand: { name: string } } };
  }[];
}

export interface ErpQuotation {
  id: string;
  vatAmount: number;
  totalAmount: number;
  vehiclePrice: number;
  quotationCode: string;
  discountAmount: number;
  discountPercent: number;
  accessoriesTotal: number;
  requiresApproval: boolean;
  version: { name: string; model: { name: string; brand: { name: string } } };
  customer: { id: string; phone: string; fullName: string; customerCode: string };
  status: 'DRAFT' | 'EXPIRED' | 'APPROVED' | 'REJECTED' | 'CONVERTED' | 'PENDING_APPROVAL';
}

export interface ErpSalesOrder {
  id: string;
  orderCode: string;
  paidAmount: number;
  totalAmount: number;
  discountPercent: number;
  remainingAmount: number;
  contractNumber: null | string;
  customer: { id: string; phone: string; fullName: string; customerCode: string };
  vehicleUnit: null | {
    id: string;
    vin: string;
    status: VehicleStatus;
    version: { name: string; model: { name: string; brand: { name: string } } };
  };
  status:
    | 'PAID'
    | 'DRAFT'
    | 'APPROVED'
    | 'RESERVED'
    | 'CANCELLED'
    | 'DELIVERED'
    | 'CONTRACTED'
    | 'PARTIALLY_PAID'
    | 'PENDING_APPROVAL';
}
