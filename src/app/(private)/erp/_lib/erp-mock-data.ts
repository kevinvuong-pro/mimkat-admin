export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';
export type OrderType = 'sales' | 'purchase';
export type OrderStatus = 'pending' | 'cancelled' | 'completed' | 'processing';
export type InvoiceStatus = 'paid' | 'overdue' | 'pending';
export type InvoiceDirection = 'income' | 'expense';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  unit: string;
  category: string;
  quantity: number;
  supplier: string;
  unitPrice: number;
  updatedAt: string;
  warehouse: string;
  reorderLevel: number;
}

export interface OrderLineItem {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface ErpOrder {
  id: string;
  code: string;
  notes?: string;
  partner: string;
  type: OrderType;
  orderDate: string;
  warehouse: string;
  status: OrderStatus;
  contactEmail: string;
  expectedDate: string;
  items: OrderLineItem[];
}

export interface ErpInvoice {
  id: string;
  code: string;
  amount: number;
  dueDate: string;
  partner: string;
  category: string;
  issueDate: string;
  paymentMethod: string;
  status: InvoiceStatus;
  referenceOrder?: string;
  direction: InvoiceDirection;
}

export interface MonthlyCashflow {
  month: string;
  income: number;
  expense: number;
}

export function getStockStatus(quantity: number, reorderLevel: number): StockStatus {
  if (quantity <= 0) return 'out_of_stock';
  if (quantity <= reorderLevel) return 'low_stock';
  return 'in_stock';
}

export function getOrderTotal(order: ErpOrder): number {
  return order.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
}

export function createErpId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatCurrencyVnd(value: number, locale: string): string {
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  if (locale === 'vi') {
    return new Intl.NumberFormat(intlLocale, {
      currency: 'VND',
      style: 'currency',
      maximumFractionDigits: 0,
    }).format(value);
  }
  return new Intl.NumberFormat(intlLocale, {
    currency: 'USD',
    style: 'currency',
    maximumFractionDigits: 0,
  }).format(Math.round(value / 25000));
}

export const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'inv-1',
    unit: 'pcs',
    quantity: 84,
    reorderLevel: 20,
    sku: 'MK-EL-1042',
    unitPrice: 2850000,
    warehouse: 'WH-HCM-01',
    category: 'Electronics',
    updatedAt: '2026-12-30',
    supplier: 'VinaTech Hardware',
    name: 'Industrial Barcode Scanner Pro',
  },
  {
    id: 'inv-2',
    unit: 'box',
    quantity: 1450,
    unitPrice: 18500,
    reorderLevel: 500,
    sku: 'MK-PK-2018',
    category: 'Packaging',
    warehouse: 'WH-HN-02',
    updatedAt: '2026-12-29',
    supplier: 'Saigon Pack Co.',
    name: 'Corrugated Shipping Box (L)',
  },
  {
    id: 'inv-3',
    unit: 'pcs',
    quantity: 11,
    reorderLevel: 15,
    sku: 'MK-IT-3081',
    unitPrice: 1950000,
    warehouse: 'WH-HCM-01',
    category: 'Electronics',
    updatedAt: '2026-12-28',
    supplier: 'Delta POS Supply',
    name: 'Thermal Receipt Printer 80mm',
  },
  {
    id: 'inv-4',
    quantity: 0,
    unit: 'pcs',
    unitPrice: 42000,
    reorderLevel: 100,
    sku: 'MK-RM-4120',
    warehouse: 'WH-DN-01',
    updatedAt: '2026-12-27',
    category: 'Raw Materials',
    supplier: 'Central Metal Works',
    name: 'Stainless Steel Bracket 40x40',
  },
  {
    id: 'inv-5',
    quantity: 36,
    unit: 'unit',
    reorderLevel: 12,
    sku: 'MK-OF-5092',
    category: 'Office',
    unitPrice: 3400000,
    warehouse: 'WH-HN-02',
    updatedAt: '2026-12-26',
    supplier: 'HoaPhat Interior',
    name: 'Ergonomic Office Chair Mesh',
  },
  {
    id: 'inv-6',
    quantity: 18,
    unit: 'roll',
    reorderLevel: 25,
    sku: 'MK-PK-2099',
    unitPrice: 310000,
    category: 'Packaging',
    warehouse: 'WH-HCM-01',
    updatedAt: '2026-12-25',
    supplier: 'Saigon Pack Co.',
    name: 'Anti-static Bubble Wrap Roll 100m',
  },
  {
    id: 'inv-7',
    quantity: 62,
    unit: 'pack',
    reorderLevel: 20,
    sku: 'MK-EL-1105',
    unitPrice: 680000,
    warehouse: 'WH-DN-01',
    category: 'Electronics',
    updatedAt: '2026-12-24',
    supplier: 'VinaTech Hardware',
    name: 'RFID Inventory Tag (Pack of 100)',
  },
];

export const INITIAL_ORDERS: ErpOrder[] = [
  {
    id: 'ord-1',
    type: 'sales',
    code: 'SO-2026-0412',
    status: 'processing',
    warehouse: 'WH-HCM-01',
    orderDate: '2026-12-29',
    expectedDate: '2027-01-04',
    partner: 'FPT Retail Logistics',
    notes: 'Deliver before 16:00 at Gate B2.',
    contactEmail: 'procurement@fptretail.example',
    items: [
      {
        quantity: 12,
        sku: 'MK-EL-1042',
        unitPrice: 3250000,
        name: 'Industrial Barcode Scanner Pro',
      },
      { quantity: 8, sku: 'MK-IT-3081', unitPrice: 2350000, name: 'Thermal Receipt Printer 80mm' },
    ],
  },
  {
    id: 'ord-2',
    type: 'purchase',
    status: 'pending',
    code: 'PO-2026-0198',
    warehouse: 'WH-DN-01',
    orderDate: '2026-12-28',
    expectedDate: '2027-01-05',
    partner: 'Central Metal Works',
    contactEmail: 'sales@centralmetal.example',
    notes: 'Urgent restock for out-of-stock brackets.',
    items: [
      { quantity: 350, unitPrice: 42000, sku: 'MK-RM-4120', name: 'Stainless Steel Bracket 40x40' },
      {
        quantity: 20,
        sku: 'MK-EL-1105',
        unitPrice: 680000,
        name: 'RFID Inventory Tag (Pack of 100)',
      },
    ],
  },
  {
    id: 'ord-3',
    type: 'sales',
    status: 'completed',
    code: 'SO-2026-0409',
    warehouse: 'WH-HN-02',
    orderDate: '2026-12-24',
    expectedDate: '2026-12-29',
    partner: 'Mekong Distribution JSC',
    contactEmail: 'orders@mekongdist.example',
    items: [
      { quantity: 15, sku: 'MK-OF-5092', unitPrice: 3950000, name: 'Ergonomic Office Chair Mesh' },
      { quantity: 300, unitPrice: 24000, sku: 'MK-PK-2018', name: 'Corrugated Shipping Box (L)' },
    ],
  },
  {
    id: 'ord-4',
    type: 'sales',
    status: 'pending',
    code: 'SO-2026-0405',
    warehouse: 'WH-HCM-01',
    orderDate: '2026-12-22',
    expectedDate: '2026-12-27',
    partner: 'VietCore Manufacturing',
    contactEmail: 'supply@vietcore.example',
    items: [
      {
        quantity: 40,
        sku: 'MK-PK-2099',
        unitPrice: 390000,
        name: 'Anti-static Bubble Wrap Roll 100m',
      },
    ],
  },
  {
    id: 'ord-5',
    type: 'purchase',
    status: 'completed',
    code: 'PO-2026-0192',
    warehouse: 'WH-HN-02',
    orderDate: '2026-12-19',
    expectedDate: '2026-12-23',
    partner: 'Saigon Pack Co.',
    contactEmail: 'billing@saigonpack.example',
    items: [
      { quantity: 1000, unitPrice: 18500, sku: 'MK-PK-2018', name: 'Corrugated Shipping Box (L)' },
      {
        quantity: 30,
        sku: 'MK-PK-2099',
        unitPrice: 310000,
        name: 'Anti-static Bubble Wrap Roll 100m',
      },
    ],
  },
  {
    id: 'ord-6',
    type: 'sales',
    status: 'cancelled',
    code: 'SO-2026-0401',
    warehouse: 'WH-DN-01',
    orderDate: '2026-12-15',
    expectedDate: '2026-12-20',
    partner: 'Alpha Retail Group',
    contactEmail: 'ops@alpharetail.example',
    notes: 'Cancelled due to schedule change by customer.',
    items: [
      {
        quantity: 5,
        sku: 'MK-EL-1042',
        unitPrice: 3250000,
        name: 'Industrial Barcode Scanner Pro',
      },
    ],
  },
];

export const INITIAL_INVOICES: ErpInvoice[] = [
  {
    id: 'fin-1',
    status: 'paid',
    amount: 66450000,
    direction: 'income',
    code: 'INV-2026-0881',
    dueDate: '2027-01-09',
    issueDate: '2026-12-25',
    category: 'Product Sales',
    paymentMethod: 'Bank Transfer',
    referenceOrder: 'SO-2026-0409',
    partner: 'Mekong Distribution JSC',
  },
  {
    id: 'fin-2',
    status: 'paid',
    amount: 27800000,
    direction: 'expense',
    dueDate: '2027-01-04',
    code: 'BILL-2026-0314',
    issueDate: '2026-12-20',
    partner: 'Saigon Pack Co.',
    category: 'Inventory Purchase',
    paymentMethod: 'Bank Transfer',
    referenceOrder: 'PO-2026-0192',
  },
  {
    id: 'fin-3',
    amount: 57800000,
    status: 'pending',
    direction: 'income',
    code: 'INV-2026-0884',
    dueDate: '2027-01-13',
    issueDate: '2026-12-29',
    category: 'Product Sales',
    paymentMethod: 'Bank Transfer',
    referenceOrder: 'SO-2026-0412',
    partner: 'FPT Retail Logistics',
  },
  {
    id: 'fin-4',
    amount: 32000000,
    status: 'overdue',
    direction: 'expense',
    dueDate: '2026-12-15',
    code: 'BILL-2026-0318',
    issueDate: '2026-12-01',
    category: 'Warehouse Lease',
    paymentMethod: 'Corporate Card',
    partner: 'Ho Chi Minh Logistics Hub',
  },
  {
    id: 'fin-5',
    amount: 15600000,
    status: 'overdue',
    direction: 'income',
    code: 'INV-2026-0872',
    dueDate: '2026-12-24',
    issueDate: '2026-12-10',
    category: 'Product Sales',
    paymentMethod: 'Bank Transfer',
    referenceOrder: 'SO-2026-0405',
    partner: 'VietCore Manufacturing',
  },
  {
    id: 'fin-6',
    amount: 14500000,
    status: 'pending',
    direction: 'expense',
    dueDate: '2027-01-10',
    code: 'BILL-2026-0321',
    issueDate: '2026-12-27',
    partner: 'VinaTech Hardware',
    paymentMethod: 'Bank Transfer',
    category: 'Equipment Maintenance',
  },
];

export const MONTHLY_CASHFLOW: MonthlyCashflow[] = [
  { month: 'Jul', expense: 92000000, income: 148000000 },
  { month: 'Aug', income: 162000000, expense: 105000000 },
  { month: 'Sep', expense: 98000000, income: 154000000 },
  { month: 'Oct', income: 189000000, expense: 112000000 },
  { month: 'Nov', income: 205000000, expense: 121000000 },
  { month: 'Dec', income: 224000000, expense: 134000000 },
];
