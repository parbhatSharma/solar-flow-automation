import { Schema, model, type InferSchemaType } from 'mongoose';
import { EWAY_BILL_RULES, type EWayBillMovementReason, type EWayBillStatus, type EWayBillTransportMode } from '../config/ewayBillRules.js';

const invoiceLineSchema = new Schema({
  kind: { type: String, enum: ['goods', 'service'], required: true },
  productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
  description: { type: String, required: true, trim: true, maxlength: 160 },
  hsnSac: { type: String, trim: true, maxlength: 30, default: '' },
  quantity: { type: Number, required: true, min: 0.001 },
  unit: { type: String, trim: true, maxlength: 30, default: 'pcs' },
  unitPrice: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, required: true, min: 0, max: 100 },
  taxableValueInr: { type: Number, required: true, min: 0 },
  gstValueInr: { type: Number, required: true, min: 0 }
}, { _id: false });

const dispatchSchema = new Schema({
  challanNumber: { type: String, trim: true, maxlength: 60, default: '' },
  dispatchDate: { type: Date, default: null },
  supplierName: { type: String, trim: true, maxlength: 120, default: '' },
  supplierGstin: { type: String, trim: true, uppercase: true, maxlength: 15, default: '' },
  supplierState: { type: String, trim: true, uppercase: true, maxlength: 2, default: '' },
  supplierAddress: { type: String, trim: true, maxlength: 500, default: '' },
  recipientName: { type: String, trim: true, maxlength: 120, default: '' },
  recipientGstin: { type: String, trim: true, uppercase: true, maxlength: 15, default: '' },
  recipientState: { type: String, trim: true, uppercase: true, maxlength: 2, default: '' },
  dispatchAddress: { type: String, trim: true, maxlength: 500, default: '' },
  deliveryAddress: { type: String, trim: true, maxlength: 500, default: '' },
  movementReason: { type: String, enum: ['supply', 'other_than_supply', 'job_work', 'export', 'import', 'sez', 'exhibition', 'other'] satisfies EWayBillMovementReason[], default: 'supply' },
  transportMode: { type: String, enum: ['road', 'rail', 'air', 'ship', 'multimodal', 'non_motorised'] satisfies EWayBillTransportMode[], default: 'road' },
  transporterId: { type: String, trim: true, uppercase: true, maxlength: 20, default: '' },
  vehicleNumber: { type: String, trim: true, uppercase: true, maxlength: 20, default: '' },
  transportDocumentNumber: { type: String, trim: true, maxlength: 60, default: '' },
  distanceKm: { type: Number, min: 0, max: 4000, default: 0 },
  ewayBillNumber: { type: String, trim: true, maxlength: 20, default: '' },
  ewayBillValidUntil: { type: Date, default: null },
  ewayBillRecordedAt: { type: Date, default: null },
  status: { type: String, enum: ['Not Required', 'Review Required', 'Ready to Generate', 'Generated', 'Expired'] satisfies EWayBillStatus[], default: 'Not Required' },
  statusReasons: { type: [String], default: [] },
  screeningThresholdInr: { type: Number, default: EWAY_BILL_RULES.consignmentValueThresholdInr },
  externalReference: { type: String, trim: true, maxlength: 100, default: '' }
}, { _id: false });

const invoiceSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  invoiceNumber: { type: String, required: true, trim: true, maxlength: 40 },
  invoiceDate: { type: Date, required: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
  customerName: { type: String, required: true, trim: true, maxlength: 120 },
  lines: { type: [invoiceLineSchema], required: true, validate: [(lines: unknown[]) => lines.length > 0, 'An invoice must contain at least one line.'] },
  goodsConsignmentValueInr: { type: Number, required: true, min: 0 },
  invoiceTotalInr: { type: Number, required: true, min: 0 },
  dispatch: { type: dispatchSchema, required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true, versionKey: false });

invoiceSchema.index({ companyId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ companyId: 1, createdAt: -1 });
export type InvoiceDocument = InferSchemaType<typeof invoiceSchema>;
export const InvoiceModel = model('Invoice', invoiceSchema);
