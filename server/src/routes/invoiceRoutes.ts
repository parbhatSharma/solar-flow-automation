import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { assessEWayBill } from '../config/ewayBillRules.js';
import { authenticate, type AuthRequest } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { CompanyModel } from '../models/Company.js';
import { CustomerModel } from '../models/Customer.js';
import { InvoiceModel } from '../models/Invoice.js';
import type { InvoiceDocument } from '../models/Invoice.js';
import { ProductModel } from '../models/Product.js';

const router = Router();
const gstin = z.string().trim().max(15).refine(value => !value || /^[0-9A-Z]{15}$/.test(value), 'Enter a valid 15-character GSTIN.');
const stateCode = z.string().trim().max(2).refine(value => !value || /^\d{2}$/.test(value), 'Enter a two-digit GST state code.');
const invoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(1).max(40),
  invoiceDate: z.string().datetime(),
  customerId: z.string().refine(isValidObjectId, 'Select a valid customer.'),
  supplierName: z.string().trim().max(120).default(''),
  supplierGstin: gstin.default(''),
  supplierState: stateCode.default(''),
  supplierAddress: z.string().trim().max(500).default(''),
  recipientGstin: gstin.default(''),
  recipientState: stateCode.default(''),
  deliveryAddress: z.string().trim().max(500).default(''),
  lines: z.array(z.object({
    kind: z.enum(['goods', 'service']),
    productId: z.string().refine(isValidObjectId).optional(),
    description: z.string().trim().min(1).max(160),
    hsnSac: z.string().trim().max(30).default(''),
    quantity: z.number().finite().positive().max(1_000_000),
    unit: z.string().trim().max(30).default('pcs'),
    unitPrice: z.number().finite().nonnegative().max(1_000_000_000),
    gstRate: z.number().finite().min(0).max(100)
  })).min(1).max(100)
});
const dispatchSchema = z.object({
  challanNumber: z.string().trim().max(60).optional(),
  dispatchDate: z.string().datetime().nullable().optional(),
  supplierName: z.string().trim().max(120).optional(),
  supplierGstin: gstin.optional(),
  supplierState: stateCode.optional(),
  supplierAddress: z.string().trim().max(500).optional(),
  recipientName: z.string().trim().max(120).optional(),
  recipientGstin: gstin.optional(),
  recipientState: stateCode.optional(),
  dispatchAddress: z.string().trim().max(500).optional(),
  deliveryAddress: z.string().trim().max(500).optional(),
  movementReason: z.enum(['supply', 'other_than_supply', 'job_work', 'export', 'import', 'sez', 'exhibition', 'other']).optional(),
  transportMode: z.enum(['road', 'rail', 'air', 'ship', 'multimodal', 'non_motorised']).optional(),
  transporterId: z.string().trim().max(20).optional(),
  vehicleNumber: z.string().trim().max(20).optional(),
  transportDocumentNumber: z.string().trim().max(60).optional(),
  distanceKm: z.number().finite().min(0).max(4000).optional()
});
const externalBillSchema = z.object({
  ewayBillNumber: z.string().trim().regex(/^\d{12}$/, 'Enter the 12-digit E-Way Bill number issued by the portal.'),
  validUntil: z.string().datetime(),
  externalReference: z.string().trim().max(100).default('')
});

function assessInvoice(invoice: Pick<InvoiceDocument, 'lines' | 'dispatch' | 'goodsConsignmentValueInr'>) {
  return assessEWayBill({
    goodsValueInr: invoice.goodsConsignmentValueInr,
    goodsHsnCodes: invoice.lines.filter(line => line.kind === 'goods').map(line => line.hsnSac),
    supplierState: invoice.dispatch.supplierState ?? '',
    supplierGstin: invoice.dispatch.supplierGstin ?? '',
    recipientState: invoice.dispatch.recipientState ?? '',
    recipientGstin: invoice.dispatch.recipientGstin ?? '',
    dispatchAddress: invoice.dispatch.dispatchAddress ?? '',
    deliveryAddress: invoice.dispatch.deliveryAddress ?? '',
    movementReason: invoice.dispatch.movementReason ?? 'supply',
    transportMode: invoice.dispatch.transportMode ?? 'road',
    transporterId: invoice.dispatch.transporterId ?? '',
    vehicleNumber: invoice.dispatch.vehicleNumber ?? '',
    transportDocumentNumber: invoice.dispatch.transportDocumentNumber ?? '',
    distanceKm: invoice.dispatch.distanceKm ?? 0,
    ewayBillNumber: invoice.dispatch.ewayBillNumber ?? '',
    validUntil: invoice.dispatch.ewayBillValidUntil
  });
}

router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  const auth = (req as AuthRequest).auth!;
  const now = new Date();
  await InvoiceModel.updateMany(
    { companyId: auth.companyId, 'dispatch.status': 'Generated', 'dispatch.ewayBillValidUntil': { $lte: now } },
    { $set: { 'dispatch.status': 'Expired', 'dispatch.statusReasons': ['The recorded E-Way Bill validity has elapsed.'] } }
  );
  const invoices = await InvoiceModel.find({ companyId: auth.companyId }).sort({ createdAt: -1 }).limit(250).lean();
  res.json({ invoices });
}));

router.post('/', asyncHandler(async (req, res) => {
  const auth = (req as AuthRequest).auth!;
  const input = invoiceSchema.parse(req.body);
  const [customer, company] = await Promise.all([
    CustomerModel.findOne({ _id: input.customerId, companyId: auth.companyId }).lean(),
    CompanyModel.findById(auth.companyId).lean()
  ]);
  if (!customer) { res.status(404).json({ message: 'Select a customer in your workspace.' }); return; }
  const productIds = [...new Set(input.lines.flatMap(line => line.productId ? [line.productId] : []))];
  const products = productIds.length
    ? await ProductModel.find({ _id: { $in: productIds }, companyId: auth.companyId }).lean()
    : [];
  if (products.length !== productIds.length) { res.status(400).json({ message: 'One or more invoice products are not available in your workspace.' }); return; }
  const byId = new Map(products.map(product => [String(product._id), product]));
  const lines = input.lines.map(line => {
    const product = line.productId ? byId.get(line.productId) : undefined;
    const kind = product ? (product.category === 'service' ? 'service' : 'goods') : line.kind;
    const description = product?.name ?? line.description;
    const hsnSac = product?.hsnSac || line.hsnSac;
    const unit = product?.unit || line.unit;
    const taxableValueInr = Math.round(line.quantity * line.unitPrice * 100) / 100;
    const gstValueInr = Math.round(taxableValueInr * line.gstRate) / 100;
    return { kind, productId: product?._id ?? null, description, hsnSac, quantity: line.quantity, unit, unitPrice: line.unitPrice, gstRate: line.gstRate, taxableValueInr, gstValueInr };
  });
  const goodsConsignmentValueInr = lines.filter(line => line.kind === 'goods').reduce((sum, line) => sum + line.taxableValueInr + line.gstValueInr, 0);
  const invoiceTotalInr = lines.reduce((sum, line) => sum + line.taxableValueInr + line.gstValueInr, 0);
  const supplier = {
    supplierName: input.supplierName || company?.name || '',
    supplierGstin: input.supplierGstin || company?.gstin || '',
    supplierState: input.supplierState.toUpperCase(),
    supplierAddress: input.supplierAddress,
    recipientName: customer.name,
    recipientGstin: input.recipientGstin,
    recipientState: input.recipientState.toUpperCase(),
    dispatchAddress: input.supplierAddress,
    deliveryAddress: input.deliveryAddress || customer.address || '',
    movementReason: 'supply' as const,
    transportMode: 'road' as const,
    distanceKm: 0
  };
  const invoice = new InvoiceModel({
    companyId: auth.companyId,
    invoiceNumber: input.invoiceNumber,
    invoiceDate: new Date(input.invoiceDate),
    customerId: input.customerId,
    customerName: customer.name,
    lines,
    goodsConsignmentValueInr,
    invoiceTotalInr,
    dispatch: supplier,
    createdBy: auth.userId
  });
  const assessment = assessInvoice(invoice);
  invoice.dispatch.status = assessment.status;
  invoice.dispatch.statusReasons = assessment.reasons;
  invoice.dispatch.screeningThresholdInr = assessment.thresholdInr;
  await invoice.save();
  res.status(201).json({ invoice });
}));

router.get('/:invoiceId', asyncHandler(async (req, res) => {
  const auth = (req as AuthRequest).auth!;
  if (!isValidObjectId(req.params.invoiceId)) { res.status(404).json({ message: 'Invoice not found.' }); return; }
  const invoice = await InvoiceModel.findOne({ _id: req.params.invoiceId, companyId: auth.companyId }).lean();
  if (!invoice) { res.status(404).json({ message: 'Invoice not found.' }); return; }
  res.json({ invoice });
}));

router.patch('/:invoiceId/dispatch', asyncHandler(async (req, res) => {
  const auth = (req as AuthRequest).auth!;
  if (!isValidObjectId(req.params.invoiceId)) { res.status(404).json({ message: 'Invoice not found.' }); return; }
  const input = dispatchSchema.parse(req.body);
  const invoice = await InvoiceModel.findOne({ _id: req.params.invoiceId, companyId: auth.companyId });
  if (!invoice) { res.status(404).json({ message: 'Invoice not found.' }); return; }
  Object.assign(invoice.dispatch, input);
  const assessment = assessInvoice(invoice);
  invoice.dispatch.status = assessment.status;
  invoice.dispatch.statusReasons = assessment.reasons;
  invoice.dispatch.screeningThresholdInr = assessment.thresholdInr;
  await invoice.save();
  res.json({ invoice });
}));

router.post('/:invoiceId/eway-bill/external', asyncHandler(async (req, res) => {
  const auth = (req as AuthRequest).auth!;
  if (!isValidObjectId(req.params.invoiceId)) { res.status(404).json({ message: 'Invoice not found.' }); return; }
  const input = externalBillSchema.parse(req.body);
  const validUntil = new Date(input.validUntil);
  if (validUntil.getTime() <= Date.now()) { res.status(400).json({ message: 'Enter a future E-Way Bill validity date and time.' }); return; }
  const invoice = await InvoiceModel.findOne({ _id: req.params.invoiceId, companyId: auth.companyId });
  if (!invoice) { res.status(404).json({ message: 'Invoice not found.' }); return; }
  if (invoice.goodsConsignmentValueInr <= 0) { res.status(409).json({ message: 'An E-Way Bill cannot be recorded for an invoice containing only services or labour.' }); return; }
  invoice.dispatch.ewayBillNumber = input.ewayBillNumber;
  invoice.dispatch.ewayBillValidUntil = validUntil;
  invoice.dispatch.ewayBillRecordedAt = new Date();
  invoice.dispatch.externalReference = input.externalReference;
  const assessment = assessInvoice(invoice);
  invoice.dispatch.status = assessment.status;
  invoice.dispatch.statusReasons = assessment.reasons;
  invoice.dispatch.screeningThresholdInr = assessment.thresholdInr;
  await invoice.save();
  res.json({ invoice, message: 'Externally issued E-Way Bill details recorded. SolarFlow did not generate this bill.' });
}));

export default router;
