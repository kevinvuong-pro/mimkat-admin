export interface ErpUserSummary {
  id: string;
  email: string;
  isActive?: boolean;
  avatar: null | string;
  fullName: null | string;
  username?: null | string;
  phoneNumber?: null | string;
}

export interface ErpDepartment {
  id: string;
  code: string;
  name: string;
  createdAt: string;
  isActive: boolean;
  managerId: null | string;
  description: null | string;
  _count: { employees: number };
  manager: null | ErpUserSummary;
}

export interface ErpEmployee {
  id: string;
  userId: string;
  isActive: boolean;
  employeeCode: string;
  hireDate: null | string;
  position: null | string;
  departmentId: null | string;
  department: null | { id: string; code: string; name: string };
  user: ErpUserSummary & {
    roles: { role: { id: string; name: string } }[];
  };
}

export type ApprovalModule =
  | 'REPAIR_QUOTE'
  | 'PURCHASE_ORDER'
  | 'SALES_DISCOUNT'
  | 'INVENTORY_ADJUSTMENT';

export interface ErpApprovalRule {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  module: ApprovalModule;
  requiredRoleName: string;
  description: null | string;
  thresholdAmount: null | number;
  thresholdPercent: null | number;
}

export interface ErpVehicleBrand {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  country: null | string;
  logoUrl: null | string;
  _count: { models: number };
}

export interface ErpVehicleModel {
  id: string;
  code: string;
  name: string;
  brandId: string;
  isActive: boolean;
  segment: null | string;
  description: null | string;
  _count: { versions: number; generations: number };
  brand: { id: string; code: string; name: string };
}

export interface ErpVehicleVersion {
  id: string;
  code: string;
  name: string;
  modelId: string;
  isActive: boolean;
  listPrice: number;
  modelYear: number;
  seats: null | number;
  drivetrain: null | string;
  engineSpec: null | string;
  horsepower: null | number;
  promoPrice: null | number;
  displacementCc: null | number;
  transmission: 'AT' | 'MT' | 'CVT' | 'DCT' | 'SINGLE_SPEED';
  fuelType: 'PHEV' | 'DIESEL' | 'HYBRID' | 'ELECTRIC' | 'GASOLINE';
  model: {
    id: string;
    code: string;
    name: string;
    segment: null | string;
    brand: { id: string; code: string; name: string };
  };
}

export interface ErpAccessory {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  unitPrice: number;
  category: null | string;
  costPrice: null | number;
  description: null | string;
}

export interface ErpCustomerSegment {
  id: string;
  code: string;
  name: string;
  description: null | string;
  _count?: { customers: number };
  discountPercent: null | number;
}

export type CustomerType = 'CORPORATE' | 'INDIVIDUAL';

export interface ErpCustomer {
  id: string;
  phone: string;
  fullName: string;
  createdAt: string;
  isActive: boolean;
  type: CustomerType;
  customerCode: string;
  email: null | string;
  notes: null | string;
  address: null | string;
  taxCode: null | string;
  province: null | string;
  segmentId: null | string;
  nationalId: null | string;
  companyName: null | string;
  assignedToId: null | string;
  assignedTo: null | ErpUserSummary;
  segment: null | ErpCustomerSegment;
}

export type SupplierType =
  | 'OTHER'
  | 'SPARE_PARTS'
  | 'VEHICLE_DISTRIBUTOR'
  | 'SERVICE_SUBCONTRACTOR';

export interface ErpSupplier {
  id: string;
  name: string;
  isActive: boolean;
  type: SupplierType;
  email: null | string;
  notes: null | string;
  phone: null | string;
  supplierCode: string;
  address: null | string;
  taxCode: null | string;
  bankName: null | string;
  paymentTermsDays: number;
  bankAccount: null | string;
  contactPerson: null | string;
}

export type WarehouseType = 'MIXED' | 'VEHICLE' | 'SPARE_PARTS';

export interface ErpWarehouse {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  type: WarehouseType;
  address: null | string;
  capacity: null | number;
  managerId: null | string;
  manager: null | ErpUserSummary;
}
