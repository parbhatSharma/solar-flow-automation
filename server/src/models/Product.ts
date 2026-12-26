import { Schema, model, type InferSchemaType } from 'mongoose';

export const productCategories = ['panel', 'inverter', 'battery', 'mounting', 'service', 'other'] as const;
export const productStatuses = ['active', 'inactive'] as const;

const priceSnapshotSchema = new Schema({
  purchasePrice: { type: Number, required: true, min: 0 },
  sellingPrice: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, required: true, min: 0, max: 100 },
  changedAt: { type: Date, required: true },
  changedBy: { type: String, required: true, trim: true }
}, { _id: false });

const productSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  sku: { type: String, trim: true, maxlength: 60, default: '' },
  category: { type: String, enum: productCategories, required: true },
  manufacturer: { type: String, trim: true, maxlength: 100, default: '' },
  hsnSac: { type: String, trim: true, maxlength: 30, default: '' },
  model: { type: String, trim: true, maxlength: 100, default: '' },
  unit: { type: String, trim: true, maxlength: 30, default: 'pcs' },
  purchasePrice: { type: Number, required: true, min: 0 },
  sellingPrice: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, required: true, min: 0, max: 100 },
  warrantyMonths: { type: Number, required: true, min: 0, max: 1200 },
  status: { type: String, enum: productStatuses, required: true, default: 'active' },
  priceHistory: { type: [priceSnapshotSchema], default: [] }
}, { timestamps: true, versionKey: false });

export type ProductDocument = InferSchemaType<typeof productSchema>;
export const ProductModel = model('Product', productSchema);
