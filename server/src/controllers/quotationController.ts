import type { Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { QuotationModel, quotationStatuses } from '../models/Quotation.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type { AuthRequest } from '../middleware/authenticate.js';
import { createQuotation, updateQuotation } from '../services/quotationService.js';

const quantity = z.number().finite().positive().max(1_000_000);
const quotationItemSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('product'),
    productId: z.string().regex(/^[a-f\d]{24}$/i),
    quantity,
    productName: z.string().trim().min(1).max(120).optional(),
    sku: z.string().trim().max(60).optional(),
    category: z.string().trim().max(40).optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    unitPrice: z.number().finite().min(0).optional(),
    gstRate: z.number().finite().min(0).max(100).optional()
  }),
  z.object({
    kind: z.literal('service'),
    productName: z.string().trim().min(1).max(120),
    category: z.string().trim().max(40).optional(),
    quantity,
    unit: z.string().trim().min(1).max(30),
    unitPrice: z.number().finite().min(0),
    gstRate: z.number().finite().min(0).max(100)
  }),
  z.object({
    kind: z.literal('custom'),
    productName: z.string().trim().min(1).max(120),
    category: z.string().trim().max(40).optional(),
    sku: z.string().trim().max(60).optional(),
    quantity,
    unit: z.string().trim().min(1).max(30),
    unitPrice: z.number().finite().min(0),
    gstRate: z.number().finite().min(0).max(100)
  })
]);
const createQuotationSchema = z.object({
  customerId: z.string().regex(/^[a-f\d]{24}$/i),
  systemSizeKw: z.number().finite().min(0.1).max(100_000),
  items: z.array(quotationItemSchema).min(1).max(100),
  discountType: z.enum(['amount', 'percentage']).default('amount'),
  discountValue: z.number().finite().min(0).max(100_000_000).default(0),
  notes: z.string().trim().max(2000).default(''),
  validityDays: z.number().int().min(1).max(365).default(30),
  paymentTerms: z.string().trim().max(1000).default(''),
  deliveryTimeline: z.string().trim().max(500).default(''),
  installationTimeline: z.string().trim().max(500).default(''),
  warrantyNotes: z.string().trim().max(1000).default(''),
  assessment: z.object({
    location: z.string().trim().max(120).optional(),
    annualGenerationKwh: z.number().finite().min(0).optional(),
    monthlyGenerationKwh: z.number().finite().min(0).optional(),
    annualBillSavings: z.number().finite().min(0).optional(),
    electricityOffsetPercent: z.number().finite().min(0).max(100).optional(),
    panelCount: z.number().int().min(0).optional(),
    roofAreaSqFt: z.number().finite().min(0).optional()
  }).optional()
}).refine(values => values.discountType !== 'percentage' || values.discountValue <= 100, {
  path: ['discountValue'],
  message: 'Percentage discount cannot exceed 100%.'
});
const statusSchema = z.object({ status: z.enum(quotationStatuses) });

export const listQuotations = asyncHandler(async (req: AuthRequest, res: Response) => {
  const quotations = await QuotationModel.find({ companyId: req.auth!.companyId }).sort({ createdAt: -1 }).lean();
  res.json({ quotations: quotations.map(quotation => ({ ...quotation, id: String(quotation._id) })) });
});

export const createQuotationRecord = asyncHandler(async (req: AuthRequest, res: Response) => {
  const input = createQuotationSchema.parse(req.body);
  const quotation = await createQuotation(req.auth!.companyId, req.auth!.userId, input);
  res.status(201).json({ quotation: { ...quotation.toObject(), id: String(quotation._id) } });
});

export const updateQuotationRecord = asyncHandler(async (req: AuthRequest, res: Response) => {
  const input = createQuotationSchema.parse(req.body);
  if (typeof req.params.quotationId !== 'string' || !Types.ObjectId.isValid(req.params.quotationId)) {
    res.status(404).json({ message: 'Quotation not found.' });
    return;
  }
  const quotation = await updateQuotation(req.auth!.companyId, req.params.quotationId, input);
  res.json({ quotation: { ...quotation.toObject(), id: String(quotation._id) } });
});

export const updateQuotationStatus = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { status } = statusSchema.parse(req.body);
  if (typeof req.params.quotationId !== 'string' || !Types.ObjectId.isValid(req.params.quotationId)) {
    res.status(404).json({ message: 'Quotation not found.' });
    return;
  }
  const quotation = await QuotationModel.findOneAndUpdate(
    { _id: req.params.quotationId, companyId: req.auth!.companyId },
    { status },
    { new: true, runValidators: true }
  );
  if (!quotation) {
    res.status(404).json({ message: 'Quotation not found.' });
    return;
  }
  res.json({ quotation: { ...quotation.toObject(), id: String(quotation._id) } });
});
