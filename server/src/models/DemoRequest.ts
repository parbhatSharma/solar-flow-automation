import { Schema, model, type InferSchemaType } from 'mongoose';

const demoRequestSchema = new Schema({
  name: { type: String, required: true, trim: true },
  companyName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true }
}, { timestamps: true, versionKey: false });

export type DemoRequestDocument = InferSchemaType<typeof demoRequestSchema>;
export const DemoRequestModel = model('DemoRequest', demoRequestSchema);
