import type { Response } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ProductModel, productCategories, productStatuses } from '../models/Product.js';
import type { ProductRequest } from '../middleware/productAccess.js';

const productValues = {
  name: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(60).default(''),
  category: z.enum(productCategories),
  manufacturer: z.string().trim().max(100).default(''),
  hsnSac: z.string().trim().max(30).default(''),
  model: z.string().trim().max(100).default(''),
  unit: z.string().trim().min(1).max(30).default('pcs'),
  purchasePrice: z.number().finite().min(0),
  sellingPrice: z.number().finite().min(0),
  gstRate: z.number().finite().min(0).max(100),
  warrantyMonths: z.number().int().min(0).max(1200),
  status: z.enum(productStatuses).default('active')
};
const createProductSchema = z.object(productValues);
const updateProductSchema = z.object({
  name: productValues.name.optional(),
  sku: productValues.sku.optional(),
  category: productValues.category.optional(),
  manufacturer: productValues.manufacturer.optional(),
  hsnSac: productValues.hsnSac.optional(),
  model: productValues.model.optional(),
  unit: productValues.unit.optional(),
  purchasePrice: productValues.purchasePrice.optional(),
  sellingPrice: productValues.sellingPrice.optional(),
  gstRate: productValues.gstRate.optional(),
  warrantyMonths: productValues.warrantyMonths.optional(),
  status: productValues.status.optional()
}).refine(values => Object.keys(values).length > 0, 'Provide at least one product field to update.');

export const listProducts = asyncHandler(async (req: ProductRequest, res: Response) => {
  const filter = {
    companyId: req.auth!.companyId,
    ...(!req.productCanManage ? { status: 'active' } : {})
  };
  const products = await ProductModel.find(filter).sort({ name: 1 }).lean();
  res.json({ products: products.map(product => {
    const result: Record<string, unknown> = { ...product, unit: product.unit || 'pcs', id: String(product._id) };
    if (!req.productCanManage) {
      delete result.purchasePrice;
      delete result.priceHistory;
    }
    return result;
  }) });
});

export const getProduct = asyncHandler(async (req: ProductRequest, res: Response) => {
  if (typeof req.params.productId !== 'string' || !Types.ObjectId.isValid(req.params.productId)) {
    res.status(404).json({ message: 'Active product not found.' });
    return;
  }
  const product = await ProductModel.findOne({
    _id: req.params.productId,
    companyId: req.auth!.companyId,
    status: 'active'
  }).lean();
  if (!product) {
    res.status(404).json({ message: 'Active product not found.' });
    return;
  }
  res.json({ product: {
    id: String(product._id),
    name: product.name,
    sku: product.sku,
    category: product.category,
    manufacturer: product.manufacturer,
    hsnSac: product.hsnSac ?? '',
    model: product.model,
    unit: product.unit || 'pcs',
    sellingPrice: product.sellingPrice,
    gstRate: product.gstRate,
    status: product.status,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt
  } });
});

export const createProduct = asyncHandler(async (req: ProductRequest, res: Response) => {
  const values = createProductSchema.parse(req.body);
  const product = await ProductModel.create({
    ...values,
    companyId: new Types.ObjectId(req.auth!.companyId),
    priceHistory: [{
      purchasePrice: values.purchasePrice,
      sellingPrice: values.sellingPrice,
      gstRate: values.gstRate,
      changedAt: new Date(),
      changedBy: req.productUserName ?? 'Workspace user'
    }]
  });
  res.status(201).json({ product: { ...product.toObject(), id: String(product._id) } });
});

export const updateProduct = asyncHandler(async (req: ProductRequest, res: Response) => {
  const values = updateProductSchema.parse(req.body);
  if (typeof req.params.productId !== 'string' || !Types.ObjectId.isValid(req.params.productId)) {
    res.status(404).json({ message: 'Product not found.' });
    return;
  }
  const product = await ProductModel.findOne({ _id: req.params.productId, companyId: req.auth!.companyId });
  if (!product) {
    res.status(404).json({ message: 'Product not found.' });
    return;
  }
  const priceChanged = (['purchasePrice', 'sellingPrice', 'gstRate'] as const)
    .some(field => values[field] !== undefined && values[field] !== product[field]);
  Object.assign(product, values);
  if (priceChanged) {
    product.priceHistory.push({
      purchasePrice: values.purchasePrice ?? product.purchasePrice,
      sellingPrice: values.sellingPrice ?? product.sellingPrice,
      gstRate: values.gstRate ?? product.gstRate,
      changedAt: new Date(),
      changedBy: req.productUserName ?? 'Workspace user'
    });
  }
  await product.save();
  res.json({ product: { ...product.toObject(), id: String(product._id) } });
});

export const deleteProduct = asyncHandler(async (req: ProductRequest, res: Response) => {
  if (typeof req.params.productId !== 'string' || !Types.ObjectId.isValid(req.params.productId)) {
    res.status(404).json({ message: 'Product not found.' });
    return;
  }
  const product = await ProductModel.findOneAndDelete({ _id: req.params.productId, companyId: req.auth!.companyId });
  if (!product) {
    res.status(404).json({ message: 'Product not found.' });
    return;
  }
  res.json({ message: 'Product deleted.' });
});

const bulkImportRequestSchema = z.object({
  mode: z.enum(['new', 'upsert']),
  products: z.array(z.unknown()).min(1).max(500)
});

const bulkProductRowSchema = z.object({
  rowNumber: z.number().int().min(2).max(1_000_000),
  product: createProductSchema
});

type BulkImportResult = {
  rowNumber: number;
  sku: string;
  name: string;
  status: 'imported' | 'updated' | 'skipped' | 'invalid';
  message?: string;
};

export const bulkImportProducts = asyncHandler(async (req: ProductRequest, res: Response) => {
  const { mode, products } = bulkImportRequestSchema.parse(req.body);
  const results: BulkImportResult[] = [];
  const parsedRows: { rowNumber: number; values: z.infer<typeof createProductSchema> }[] = [];

  for (const input of products) {
    const parsed = bulkProductRowSchema.safeParse(input);
    if (!parsed.success) {
      const rowNumber = typeof input === 'object' && input !== null && 'rowNumber' in input && typeof input.rowNumber === 'number'
        ? input.rowNumber
        : 0;
      results.push({
        rowNumber,
        sku: '',
        name: '',
        status: 'invalid',
        message: parsed.error.issues.map(issue => `${issue.path.slice(1).join('.') || 'row'}: ${issue.message}`).join('; ')
      });
      continue;
    }
    parsedRows.push({ rowNumber: parsed.data.rowNumber, values: parsed.data.product });
  }

  const skuCounts = new Map<string, number>();
  for (const row of parsedRows) {
    const sku = row.values.sku.trim().toUpperCase();
    if (sku) skuCounts.set(sku, (skuCounts.get(sku) ?? 0) + 1);
  }
  const duplicatedSkus = new Set([...skuCounts].filter(([, count]) => count > 1).map(([sku]) => sku));
  const companyId = new Types.ObjectId(req.auth!.companyId);
  const incomingSkus = [...skuCounts.keys()];
  const skuPatterns = incomingSkus.map(sku => new RegExp(`^${sku.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
  const existingProducts = incomingSkus.length
    ? await ProductModel.find({ companyId, sku: { $in: skuPatterns } })
      .select('_id sku name purchasePrice sellingPrice gstRate')
      .lean()
    : [];
  const existingBySku = new Map<string, typeof existingProducts>();
  for (const product of existingProducts) {
    const sku = product.sku.trim().toUpperCase();
    existingBySku.set(sku, [...(existingBySku.get(sku) ?? []), product]);
  }

  const operations: Parameters<typeof ProductModel.bulkWrite>[0] = [];
  const changedBy = req.productUserName ?? 'Workspace user';
  const changedAt = new Date();

  for (const row of parsedRows) {
    const { values } = row;
    const sku = values.sku.trim().toUpperCase();
    if (sku && duplicatedSkus.has(sku)) {
      results.push({ rowNumber: row.rowNumber, sku: values.sku, name: values.name, status: 'invalid', message: 'This SKU appears more than once in the uploaded file.' });
      continue;
    }
    const matches = sku ? existingBySku.get(sku) ?? [] : [];
    if (matches.length > 1) {
      results.push({ rowNumber: row.rowNumber, sku: values.sku, name: values.name, status: 'invalid', message: 'This SKU matches multiple products in your catalog. Resolve the duplicate catalog SKUs first.' });
      continue;
    }
    const existing = matches[0];
    if (existing && mode === 'new') {
      results.push({ rowNumber: row.rowNumber, sku: values.sku, name: values.name, status: 'skipped', message: 'SKU already exists. Choose “Update existing by SKU” to replace its catalog details.' });
      continue;
    }

    if (existing) {
      const priceChanged = existing.purchasePrice !== values.purchasePrice
        || existing.sellingPrice !== values.sellingPrice
        || existing.gstRate !== values.gstRate;
      const update: Record<string, unknown> = { $set: values };
      if (priceChanged) {
        update.$push = {
          priceHistory: {
            purchasePrice: values.purchasePrice,
            sellingPrice: values.sellingPrice,
            gstRate: values.gstRate,
            changedAt,
            changedBy
          }
        };
      }
      operations.push({
        updateOne: {
          filter: { _id: existing._id, companyId },
          update
        }
      });
      results.push({ rowNumber: row.rowNumber, sku: values.sku, name: values.name, status: 'updated' });
      continue;
    }

    const product = {
      ...values,
      companyId,
      priceHistory: [{ purchasePrice: values.purchasePrice, sellingPrice: values.sellingPrice, gstRate: values.gstRate, changedAt, changedBy }]
    };
    if (values.sku) {
      operations.push({
        updateOne: {
          filter: { companyId, sku: values.sku },
          update: { $setOnInsert: product },
          upsert: true
        }
      });
    } else {
      operations.push({ insertOne: { document: product } });
    }
    results.push({ rowNumber: row.rowNumber, sku: values.sku, name: values.name, status: 'imported' });
  }

  if (operations.length) {
    await ProductModel.bulkWrite(operations, { ordered: true });
  }

  res.json({
    summary: {
      imported: results.filter(result => result.status === 'imported').length,
      updated: results.filter(result => result.status === 'updated').length,
      skipped: results.filter(result => result.status === 'skipped').length,
      invalid: results.filter(result => result.status === 'invalid').length
    },
    results: results.sort((left, right) => left.rowNumber - right.rowNumber)
  });
});
