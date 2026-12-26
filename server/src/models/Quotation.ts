import { Schema, model, type InferSchemaType } from 'mongoose';

export const quotationStatuses = ['draft', 'sent', 'negotiation', 'approved', 'rejected'] as const;
export const discountTypes = ['amount', 'percentage'] as const;

const customerSnapshotSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, default: '' },
  phone: { type: String, default: '' },
  address: { type: String, default: '' }
}, { _id: false });

const assessmentSchema = new Schema({
  location: { type: String, trim: true, maxlength: 120, default: '' },
  annualGenerationKwh: { type: Number, min: 0 },
  monthlyGenerationKwh: { type: Number, min: 0 },
  annualBillSavings: { type: Number, min: 0 },
  electricityOffsetPercent: { type: Number, min: 0, max: 100 },
  panelCount: { type: Number, min: 0 },
  roofAreaSqFt: { type: Number, min: 0 }
}, { _id: false });

const quotationItemSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
  productName: { type: String, required: true, trim: true, maxlength: 120 },
  manufacturer: { type: String, trim: true, maxlength: 100, default: '' },
  model: { type: String, trim: true, maxlength: 100, default: '' },
  sku: { type: String, trim: true, maxlength: 60, default: '' },
  category: { type: String, required: true, trim: true, maxlength: 40 },
  quantity: { type: Number, required: true, min: 0.001 },
  unit: { type: String, required: true, trim: true, maxlength: 30 },
  unitPrice: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, required: true, min: 0, max: 100 },
  amount: { type: Number, required: true, min: 0 },
  discountAmount: { type: Number, required: true, min: 0, default: 0 },
  taxableAmount: { type: Number, required: true, min: 0 },
  gstAmount: { type: Number, required: true, min: 0 }
}, { _id: false });

const quotationSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  quotationNumber: { type: String, required: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
  customerSnapshot: { type: customerSnapshotSchema, required: true },
  systemSizeKw: { type: Number, required: true, min: 0.1, max: 100000 },
  assessment: { type: assessmentSchema, default: undefined },
  items: { type: [quotationItemSchema], required: true, validate: [(items: unknown[]) => items.length > 0, 'A quotation must contain at least one item.'] },
  subtotal: { type: Number, required: true, min: 0 },
  discountType: { type: String, enum: discountTypes, required: true, default: 'amount' },
  discountValue: { type: Number, required: true, min: 0, default: 0 },
  discount: { type: Number, required: true, min: 0 },
  taxableAmount: { type: Number, required: true, min: 0 },
  gstAmount: { type: Number, required: true, min: 0 },
  grandTotal: { type: Number, required: true, min: 0 },
  status: { type: String, enum: quotationStatuses, required: true, default: 'draft' },
  notes: { type: String, trim: true, maxlength: 2000, default: '' },
  validityDays: { type: Number, min: 1, max: 365, default: 30 },
  paymentTerms: { type: String, trim: true, maxlength: 1000, default: '' },
  deliveryTimeline: { type: String, trim: true, maxlength: 500, default: '' },
  installationTimeline: { type: String, trim: true, maxlength: 500, default: '' },
  warrantyNotes: { type: String, trim: true, maxlength: 1000, default: '' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true, versionKey: false });

quotationSchema.index({ companyId: 1, quotationNumber: 1 }, { unique: true });
quotationSchema.index({ companyId: 1, createdAt: -1 });
export type QuotationDocument = InferSchemaType<typeof quotationSchema>;
export const QuotationModel = model('Quotation', quotationSchema);
