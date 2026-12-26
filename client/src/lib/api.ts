import type { CompanyProfile, CompanyProfileInput, Customer, Product, ProductCategory, ProductStatus, QuotationAssessment, SavedQuotation, SavedQuotationStatus } from '../types';
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }
export interface MemberRecord { id: string; name: string; email: string; companyId: string | null; companyName: string; subscriptionPackage: string; subscriptionStartDate: string | null; subscriptionEndDate: string | null }
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('solarflow_token');
  const response = await fetch(`${API_URL}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(body.message ?? 'Something went wrong. Please try again.', response.status);
  return body as T;
}
export interface DemoRequestInput { name: string; companyName: string; phone: string; city: string; }
export const authApi = {
  login: (payload: object) => request<{ token: string; user: Record<string, string> }>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  forgotPassword: (email: string) => request<{ message: string; resetToken?: string }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (token: string, password: string) => request<{ message: string }>('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) }),
  scheduleDemo: (payload: DemoRequestInput) => request<{ message: string }>('/auth/demo', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request<{ user: Record<string, string> }>('/auth/me')
};
export const companyApi = {
  getProfile: () => request<{ profile: CompanyProfile }>('/company/profile'),
  updateProfile: (profile: CompanyProfileInput) => request<{ profile: CompanyProfile }>('/company/profile', { method: 'PATCH', body: JSON.stringify(profile) })
};
export interface InviteMemberInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: 'admin' | 'sales' | 'member';
}
export const adminApi = {
  listMembers: () => request<{ members: MemberRecord[] }>('/auth/members'),
  inviteMember: (payload: InviteMemberInput) => request<{ message: string; member: MemberRecord }>('/auth/members', { method: 'POST', body: JSON.stringify(payload) }),
  updateSubscription: (companyId: string, subscription: { package: string; startDate: string | null; endDate: string | null }) =>
    request<{ message: string }>(`/auth/companies/${encodeURIComponent(companyId)}/subscription`, { method: 'PATCH', body: JSON.stringify(subscription) })
};
export interface ProductInput {
  name: string;
  sku: string;
  category: ProductCategory;
  manufacturer: string;
  hsnSac?: string;
  model: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  gstRate: number;
  warrantyMonths: number;
  status: ProductStatus;
}
export const productsApi = {
  list: () => request<{ products: Product[] }>('/products'),
  getCurrent: (id: string) => request<{ product: Product }>(`/products/${encodeURIComponent(id)}`),
  create: (product: ProductInput) => request<{ product: Product }>('/products', { method: 'POST', body: JSON.stringify(product) }),
  update: (id: string, product: ProductInput) => request<{ product: Product }>(`/products/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(product) }),
  delete: (id: string) => request<{ message: string }>(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  bulkImport: (payload: { mode: 'new' | 'upsert'; products: { rowNumber: number; product: ProductInput }[] }) =>
    request<{ summary: { imported: number; updated: number; skipped: number; invalid: number }; results: { rowNumber: number; sku: string; name: string; status: 'imported' | 'updated' | 'skipped' | 'invalid'; message?: string }[] }>('/products/bulk-import', { method: 'POST', body: JSON.stringify(payload) })
};
export interface CustomerInput { name: string; email: string; phone: string; address: string }
export const customersApi = {
  list: () => request<{ customers: Customer[] }>('/customers'),
  create: (customer: CustomerInput) => request<{ customer: Customer }>('/customers', { method: 'POST', body: JSON.stringify(customer) }),
  update: (id: string, customer: CustomerInput) => request<{ customer: Customer }>(`/customers/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(customer) }),
  delete: (id: string) => request<{ message: string }>(`/customers/${encodeURIComponent(id)}`, { method: 'DELETE' })
};
export type QuotationItemInput =
  | { kind: 'product'; productId: string; quantity: number; productName?: string; sku?: string; category?: string; unit?: string; unitPrice?: number; gstRate?: number }
  | { kind: 'service'; productName: string; category?: string; quantity: number; unit: string; unitPrice: number; gstRate: number }
  | { kind: 'custom'; productName: string; category?: string; sku?: string; quantity: number; unit: string; unitPrice: number; gstRate: number };
export interface QuotationInput {
  customerId: string;
  systemSizeKw: number;
  items: QuotationItemInput[];
  discountType: 'amount' | 'percentage';
  discountValue: number;
  notes: string;
  validityDays?: number;
  paymentTerms?: string;
  deliveryTimeline?: string;
  installationTimeline?: string;
  warrantyNotes?: string;
  assessment?: QuotationAssessment;
}
export const quotationsApi = {
  list: () => request<{ quotations: SavedQuotation[] }>('/quotations'),
  create: (quotation: QuotationInput) => request<{ quotation: SavedQuotation }>('/quotations', { method: 'POST', body: JSON.stringify(quotation) }),
  update: (id: string, quotation: QuotationInput) => request<{ quotation: SavedQuotation }>(`/quotations/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(quotation) }),
  updateStatus: (id: string, status: SavedQuotationStatus) => request<{ quotation: SavedQuotation }>(`/quotations/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
};
export type EWayBillStatus = 'Not Required' | 'Review Required' | 'Ready to Generate' | 'Generated' | 'Expired';
export interface InvoiceLineInput {
  kind: 'goods' | 'service';
  productId?: string;
  description: string;
  hsnSac: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstRate: number;
}
export interface InvoiceDispatch {
  challanNumber: string;
  dispatchDate: string | null;
  supplierName: string;
  supplierGstin: string;
  supplierState: string;
  supplierAddress: string;
  recipientName: string;
  recipientGstin: string;
  recipientState: string;
  dispatchAddress: string;
  deliveryAddress: string;
  movementReason: 'supply' | 'other_than_supply' | 'job_work' | 'export' | 'import' | 'sez' | 'exhibition' | 'other';
  transportMode: 'road' | 'rail' | 'air' | 'ship' | 'multimodal' | 'non_motorised';
  transporterId: string;
  vehicleNumber: string;
  transportDocumentNumber: string;
  distanceKm: number;
  ewayBillNumber: string;
  ewayBillValidUntil: string | null;
  ewayBillRecordedAt: string | null;
  status: EWayBillStatus;
  statusReasons: string[];
  screeningThresholdInr: number;
  externalReference: string;
}
export interface Invoice {
  id?: string;
  _id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerId: string;
  customerName: string;
  lines: (InvoiceLineInput & { taxableValueInr: number; gstValueInr: number })[];
  goodsConsignmentValueInr: number;
  invoiceTotalInr: number;
  dispatch: InvoiceDispatch;
  createdAt: string;
}
export interface InvoiceCreateInput {
  invoiceNumber: string;
  invoiceDate: string;
  customerId: string;
  supplierName: string;
  supplierGstin: string;
  supplierState: string;
  supplierAddress: string;
  recipientGstin: string;
  recipientState: string;
  deliveryAddress: string;
  lines: InvoiceLineInput[];
}
export interface InvoiceDispatchInput extends Partial<Omit<InvoiceDispatch, 'ewayBillNumber' | 'ewayBillValidUntil' | 'ewayBillRecordedAt' | 'status' | 'statusReasons' | 'screeningThresholdInr' | 'externalReference'>> {}
export const invoicesApi = {
  list: () => request<{ invoices: Invoice[] }>('/invoices'),
  create: (invoice: InvoiceCreateInput) => request<{ invoice: Invoice }>('/invoices', { method: 'POST', body: JSON.stringify(invoice) }),
  updateDispatch: (id: string, dispatch: InvoiceDispatchInput) => request<{ invoice: Invoice }>(`/invoices/${encodeURIComponent(id)}/dispatch`, { method: 'PATCH', body: JSON.stringify(dispatch) }),
  recordExternalEWayBill: (id: string, payload: { ewayBillNumber: string; validUntil: string; externalReference: string }) =>
    request<{ invoice: Invoice; message: string }>(`/invoices/${encodeURIComponent(id)}/eway-bill/external`, { method: 'POST', body: JSON.stringify(payload) })
};
export type DashboardPeriod = 'month' | 'last-month' | 'year';
export interface DashboardQuotation {
  id: string;
  quotationNumber: string;
  customerSnapshot: { name: string };
  systemSizeKw: number;
  assessment?: { location?: string };
  items: { productName: string; quantity: number; unit: string; unitPrice: number; taxableAmount: number; gstAmount: number }[];
  status: SavedQuotationStatus;
  grandTotal: number;
  createdAt: string;
}
export interface DashboardOverview {
  summary: {
    totalQuotations: number;
    pendingQuotations: number;
    approvedQuotations: number;
    approvedValueInr: number;
    customers: number;
    invoices: number;
  };
  trend: { day: string; quotations: number }[];
  recentQuotations: DashboardQuotation[];
}
export const dashboardApi = {
  overview: (period: DashboardPeriod) => request<DashboardOverview>(`/dashboard?period=${encodeURIComponent(period)}`)
};

export interface RooftopObstacle {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlacedPanel {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RooftopDesign {
  id: string;
  name: string;
  roof: {
    length: number;
    width: number;
    pitch: number;
    setback: number;
  };
  obstacles: RooftopObstacle[];
  panel: {
    wattage: number;
    length: number;
    width: number;
    spacing: number;
  };
  placedPanels: PlacedPanel[];
  metrics: {
    panelCount: number;
    totalKw: number;
    estimatedAnnualGenerationKwh: number;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface RooftopDesignInput {
  name: string;
  roof: {
    length: number;
    width: number;
    pitch: number;
    setback: number;
  };
  obstacles: RooftopObstacle[];
  panel: {
    wattage: number;
    length: number;
    width: number;
    spacing: number;
  };
  placedPanels: PlacedPanel[];
  metrics: {
    panelCount: number;
    totalKw: number;
    estimatedAnnualGenerationKwh: number;
  };
}

export const rooftopApi = {
  list: () => request<{ designs: RooftopDesign[] }>('/rooftop-designs'),
  get: (id: string) => request<{ design: RooftopDesign }>(`/rooftop-designs/${encodeURIComponent(id)}`),
  create: (design: RooftopDesignInput) => request<{ design: RooftopDesign }>('/rooftop-designs', { method: 'POST', body: JSON.stringify(design) }),
  update: (id: string, design: RooftopDesignInput) => request<{ design: RooftopDesign }>(`/rooftop-designs/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(design) }),
  delete: (id: string) => request<{ message: string }>(`/rooftop-designs/${encodeURIComponent(id)}`, { method: 'DELETE' })
};
