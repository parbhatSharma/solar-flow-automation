import { Schema, model, type InferSchemaType } from 'mongoose';

const obstacleSchema = new Schema({
  id: { type: String, required: true },
  name: { type: String, required: true, trim: true },
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  width: { type: Number, required: true },
  height: { type: Number, required: true }
}, { _id: false });

const placedPanelSchema = new Schema({
  id: { type: String, required: true },
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  width: { type: Number, required: true },
  height: { type: Number, required: true }
}, { _id: false });

const rooftopDesignSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  roof: {
    length: { type: Number, required: true, min: 1, max: 200 },
    width: { type: Number, required: true, min: 1, max: 200 },
    pitch: { type: Number, default: 15 },
    setback: { type: Number, default: 0.5 }
  },
  obstacles: { type: [obstacleSchema], default: [] },
  panel: {
    wattage: { type: Number, default: 500 },
    length: { type: Number, default: 2.27 },
    width: { type: Number, default: 1.13 },
    spacing: { type: Number, default: 0.05 }
  },
  placedPanels: { type: [placedPanelSchema], default: [] },
  metrics: {
    panelCount: { type: Number, default: 0 },
    totalKw: { type: Number, default: 0 },
    estimatedAnnualGenerationKwh: { type: Number, default: 0 }
  }
}, { timestamps: true, versionKey: false });

export type RooftopDesignDocument = InferSchemaType<typeof rooftopDesignSchema>;
export const RooftopDesignModel = model('RooftopDesign', rooftopDesignSchema);
