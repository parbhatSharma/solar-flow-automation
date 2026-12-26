import { Schema, model, type InferSchemaType } from 'mongoose';

const customerSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  phone: { type: String, trim: true, maxlength: 30, default: '' },
  address: { type: String, trim: true, maxlength: 500, default: '' }
}, { timestamps: true, versionKey: false });

customerSchema.index({ companyId: 1, name: 1 });
export type CustomerDocument = InferSchemaType<typeof customerSchema>;
export const CustomerModel = model('Customer', customerSchema);
