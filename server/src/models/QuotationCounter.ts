import { Schema, model, type InferSchemaType } from 'mongoose';

const quotationCounterSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
  year: { type: Number, required: true },
  sequence: { type: Number, required: true, default: 0 }
}, { versionKey: false });

quotationCounterSchema.index({ companyId: 1, year: 1 }, { unique: true });
export type QuotationCounterDocument = InferSchemaType<typeof quotationCounterSchema>;
export const QuotationCounterModel = model('QuotationCounter', quotationCounterSchema);
