import type { Response } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { RooftopDesignModel } from '../models/RooftopDesign.js';
import type { AuthRequest } from '../middleware/authenticate.js';

const designSchema = z.object({
  name: z.string().trim().min(1).max(120),
  roof: z.object({
    length: z.number().positive().max(200),
    width: z.number().positive().max(200),
    pitch: z.number().min(0).max(60).default(15),
    setback: z.number().min(0).max(5).default(0.5)
  }),
  obstacles: z.array(z.object({
    id: z.string(),
    name: z.string(),
    x: z.number(),
    y: z.number(),
    width: z.number().positive(),
    height: z.number().positive()
  })).default([]),
  panel: z.object({
    wattage: z.number().positive().max(1000),
    length: z.number().positive(),
    width: z.number().positive(),
    spacing: z.number().min(0).max(1)
  }),
  placedPanels: z.array(z.object({
    id: z.string(),
    x: z.number(),
    y: z.number(),
    width: z.number().positive(),
    height: z.number().positive()
  })).default([]),
  metrics: z.object({
    panelCount: z.number().int().nonnegative(),
    totalKw: z.number().nonnegative(),
    estimatedAnnualGenerationKwh: z.number().nonnegative()
  })
});

const updateDesignSchema = designSchema.partial();

export const listRooftopDesigns = asyncHandler(async (req: AuthRequest, res: Response) => {
  const designs = await RooftopDesignModel.find({ companyId: String(req.auth!.companyId) }).sort({ updatedAt: -1 }).lean();
  res.json({
    designs: designs.map(d => ({
      ...d,
      id: String(d._id)
    }))
  });
});

export const getRooftopDesign = asyncHandler(async (req: AuthRequest, res: Response) => {
  const designId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!Types.ObjectId.isValid(designId)) {
    res.status(404).json({ message: 'Design not found.' });
    return;
  }
  const design = await RooftopDesignModel.findOne({ _id: designId, companyId: String(req.auth!.companyId) }).lean();
  if (!design) {
    res.status(404).json({ message: 'Design not found.' });
    return;
  }
  res.json({ design: { ...design, id: String(design._id) } });
});

export const createRooftopDesign = asyncHandler(async (req: AuthRequest, res: Response) => {
  const values = designSchema.parse(req.body);
  const design = await RooftopDesignModel.create({
    ...values,
    companyId: new Types.ObjectId(String(req.auth!.companyId)),
    userId: new Types.ObjectId(String(req.auth!.userId))
  });
  res.status(201).json({ design: { ...design.toObject(), id: String(design._id) } });
});

export const updateRooftopDesign = asyncHandler(async (req: AuthRequest, res: Response) => {
  const designId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!Types.ObjectId.isValid(designId)) {
    res.status(404).json({ message: 'Design not found.' });
    return;
  }
  const values = updateDesignSchema.parse(req.body);
  const design = await RooftopDesignModel.findOneAndUpdate(
    { _id: designId, companyId: String(req.auth!.companyId) },
    { $set: values },
    { new: true }
  );
  if (!design) {
    res.status(404).json({ message: 'Design not found.' });
    return;
  }
  res.json({ design: { ...design.toObject(), id: String(design._id) } });
});

export const deleteRooftopDesign = asyncHandler(async (req: AuthRequest, res: Response) => {
  const designId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!Types.ObjectId.isValid(designId)) {
    res.status(404).json({ message: 'Design not found.' });
    return;
  }
  const design = await RooftopDesignModel.findOneAndDelete({ _id: designId, companyId: String(req.auth!.companyId) });
  if (!design) {
    res.status(404).json({ message: 'Design not found.' });
    return;
  }
  res.json({ message: 'Rooftop design deleted successfully.' });
});
