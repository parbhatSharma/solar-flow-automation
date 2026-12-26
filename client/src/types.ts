export interface User { id: string; name: string; email: string; companyName: string; role: 'superadmin' | 'owner' | 'admin' | 'sales' | 'member'; avatarUrl?: string }
export interface Company { id: string; name: string; gstin?: string; currency: 'INR'; timezone: string; subscriptionPackage: string; subscriptionStartDate: string | null; subscriptionEndDate: string | null }
export interface CompanyProfile { id: string; name: string; gstin: string; address: string; mobile: string; email: string; website: string; pan: string; contactName: string; logo: string | null; bankName: string; bankAccountName: string; bankAccountNumber: string; bankIfsc: string; bankBranch: string; upiId: string; authorizedSignatory: string }
export type CompanyProfileInput = Omit<CompanyProfile, 'id'>;
export type LeadStage = 'new' | 'survey' | 'quotation' | 'negotiation' | 'won' | 'lost';
export interface Lead { id: string; name: string; email: string; phone: string; source: string; stage: LeadStage; systemSizeKw?: number; estimatedValue?: number; ownerId: string; createdAt: string }
export interface Customer { id: string; name: string; email: string; phone: string; address?: string; companyId: string; leadId?: string; createdAt?: string; updatedAt?: string }
export interface SiteSurvey { id: string; customerId: string; scheduledAt: string; status: 'scheduled' | 'in_progress' | 'complete'; roofType?: string; usableAreaSqFt?: number }
export type ProductCategory = 'panel' | 'inverter' | 'battery' | 'mounting' | 'service' | 'other';
export type ProductStatus = 'active' | 'inactive';
export interface ProductPriceSnapshot { purchasePrice: number; sellingPrice: number; gstRate: number; changedAt: string; changedBy: string }
export interface Product { id: string; name: string; sku: string; category: ProductCategory; manufacturer: string; hsnSac?: string; model: string; unit: string; purchasePrice?: number; sellingPrice: number; gstRate: number; warrantyMonths: number; status: ProductStatus; priceHistory?: ProductPriceSnapshot[]; createdAt: string; updatedAt: string }
export interface QuotationItem { productId?: string; description: string; quantity: number; unitPrice: number; taxRate: number }
export type QuotationStatus = 'draft' | 'sent' | 'viewed' | 'negotiation' | 'accepted' | 'rejected' | 'expired';
export interface Quotation { id: string; quotationNumber: string; customerId: string; systemSizeKw: number; items: QuotationItem[]; subtotal: number; taxTotal: number; total: number; status: QuotationStatus; validUntil: string; createdAt: string }
export type SavedQuotationStatus = 'draft' | 'sent' | 'negotiation' | 'approved' | 'rejected';
export interface QuotationAssessment { location?: string; annualGenerationKwh?: number; monthlyGenerationKwh?: number; annualBillSavings?: number; electricityOffsetPercent?: number; panelCount?: number; roofAreaSqFt?: number }
export interface QuotationCustomerSnapshot { name: string; email: string; phone: string; address: string }
export interface QuotationLineSnapshot { productId: string | null; productName: string; manufacturer?: string; model?: string; sku: string; category: string; quantity: number; unit: string; unitPrice: number; gstRate: number; amount: number; discountAmount: number; taxableAmount: number; gstAmount: number }
export interface SavedQuotation { id: string; quotationNumber: string; customerId: string; customerSnapshot: QuotationCustomerSnapshot; systemSizeKw: number; assessment?: QuotationAssessment; items: QuotationLineSnapshot[]; subtotal: number; discountType: 'amount' | 'percentage'; discountValue: number; discount: number; taxableAmount: number; gstAmount: number; grandTotal: number; status: SavedQuotationStatus; notes: string; validityDays?: number; paymentTerms?: string; deliveryTimeline?: string; installationTimeline?: string; warrantyNotes?: string; createdAt: string; updatedAt: string }
export interface Project { id: string; customerId: string; quotationId: string; name: string; systemSizeKw: number; status: 'planning' | 'procurement' | 'installation' | 'commissioning' | 'complete'; progress: number; targetDate: string }
export interface InventoryItem { id: string; productId: string; warehouse: string; quantityOnHand: number; reorderLevel: number; reserved: number }
export interface Invoice { id: string; invoiceNumber: string; projectId: string; customerId: string; total: number; amountPaid: number; dueDate: string; status: 'draft' | 'sent' | 'overdue' | 'paid' }
export interface Payment { id: string; invoiceId: string; amount: number; method: 'upi' | 'bank_transfer' | 'cash' | 'card'; receivedAt: string; reference?: string }
export interface FollowUp { id: string; leadId: string; scheduledAt: string; channel: 'call' | 'whatsapp' | 'email'; note?: string; completedAt?: string }
