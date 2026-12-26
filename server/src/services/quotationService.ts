import { Types } from 'mongoose';
import { CustomerModel } from '../models/Customer.js';
import { ProductModel } from '../models/Product.js';
import { QuotationModel } from '../models/Quotation.js';
import { QuotationCounterModel } from '../models/QuotationCounter.js';
import type { quotationStatuses } from '../models/Quotation.js';

type CreateQuotationInput = {
  customerId: string;
  systemSizeKw: number;
  items: (
    | { kind: 'product'; productId: string; quantity: number; productName?: string; sku?: string; category?: string; unit?: string; unitPrice?: number; gstRate?: number }
    | { kind: 'service'; productName: string; category?: string; quantity: number; unit: string; unitPrice: number; gstRate: number }
    | { kind: 'custom'; productName: string; category?: string; sku?: string; quantity: number; unit: string; unitPrice: number; gstRate: number }
  )[];
  discountType: 'amount' | 'percentage';
  discountValue: number;
  notes: string;
  validityDays?: number;
  paymentTerms?: string;
  deliveryTimeline?: string;
  installationTimeline?: string;
  warrantyNotes?: string;
  assessment?: {
    location?: string;
    annualGenerationKwh?: number;
    monthlyGenerationKwh?: number;
    annualBillSavings?: number;
    electricityOffsetPercent?: number;
    panelCount?: number;
    roofAreaSqFt?: number;
  };
};

type QuoteStatus = typeof quotationStatuses[number];
const roundMoney = (amount: number) => Number(amount.toFixed(2));
function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

async function nextQuotationNumber(companyId: string, year: number) {
  const filter = { companyId: new Types.ObjectId(companyId), year };
  const incrementSequence = () => QuotationCounterModel.findOneAndUpdate(
    filter,
    { $inc: { sequence: 1 }, $setOnInsert: { companyId: filter.companyId, year } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  let counter;
  try {
    counter = await incrementSequence();
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      counter = await incrementSequence();
    } else {
      throw error;
    }
  }
  if (!counter) throw new Error('Unable to allocate a quotation number.');
  return `QT-${year}-${String(counter.sequence).padStart(4, '0')}`;
}

async function buildQuotationValues(companyId: string, input: CreateQuotationInput, preserveProductSnapshots = false) {
  const customer = await CustomerModel.findOne({
    _id: input.customerId,
    companyId: new Types.ObjectId(companyId)
  }).lean();
  if (!customer) throw httpError('Select a customer in your workspace.', 404);

  const productIds = [...new Set(input.items.filter((item): item is Extract<typeof item, { kind: 'product' }> => item.kind === 'product').map(item => item.productId))];
  const products = productIds.length ? await ProductModel.find({
    _id: { $in: productIds.map(id => new Types.ObjectId(id)) },
    companyId: new Types.ObjectId(companyId),
    ...(preserveProductSnapshots ? {} : { status: 'active' })
  }).lean() : [];
  const productById = new Map(products.map(product => [String(product._id), product]));
  if (products.length !== productIds.length) {
    throw httpError('A selected product is no longer active or is unavailable. Refresh the catalog and try again.', 400);
  }

  const items = input.items.map(item => {
    if (item.kind === 'product') {
      const product = productById.get(item.productId);
      if (!product) throw httpError('A selected product is no longer available.', 400);
      return {
        productId: product._id,
        productName: preserveProductSnapshots ? item.productName ?? product.name : product.name,
        manufacturer: product.manufacturer,
        model: product.model,
        sku: preserveProductSnapshots ? item.sku ?? product.sku : product.sku,
        category: preserveProductSnapshots ? item.category ?? product.category : product.category,
        quantity: item.quantity,
        unit: preserveProductSnapshots ? item.unit ?? product.unit : product.unit,
        unitPrice: preserveProductSnapshots ? item.unitPrice ?? product.sellingPrice : product.sellingPrice,
        gstRate: preserveProductSnapshots ? item.gstRate ?? product.gstRate : product.gstRate,
        amount: roundMoney(item.quantity * (preserveProductSnapshots ? item.unitPrice ?? product.sellingPrice : product.sellingPrice))
      };
    }
    return {
      productId: null,
      productName: item.productName,
      manufacturer: '',
      model: '',
      sku: 'sku' in item && item.sku ? item.sku : '',
      category: item.category || (item.kind === 'service' ? 'service' : 'other'),
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      gstRate: item.gstRate,
      amount: roundMoney(item.quantity * item.unitPrice)
    };
  });

  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.amount, 0));
  const discount = roundMoney(input.discountType === 'percentage' ? subtotal * input.discountValue / 100 : input.discountValue);
  if (discount > subtotal) throw httpError('Discount cannot exceed the subtotal.', 400);
  let remainingDiscount = discount;
  let remainingSubtotal = subtotal;
  const pricedItems = items.map((item, index) => {
    const discountAmount = index === items.length - 1
      ? remainingDiscount
      : remainingSubtotal === 0 ? 0 : Math.min(item.amount, remainingDiscount, roundMoney(remainingDiscount * item.amount / remainingSubtotal));
    remainingDiscount = roundMoney(remainingDiscount - discountAmount);
    remainingSubtotal = roundMoney(remainingSubtotal - item.amount);
    const taxableAmount = roundMoney(item.amount - discountAmount);
    return {
      ...item,
      discountAmount,
      taxableAmount,
      gstAmount: roundMoney(taxableAmount * item.gstRate / 100)
    };
  });
  const taxableAmount = roundMoney(subtotal - discount);
  const gstAmount = roundMoney(pricedItems.reduce((sum, item) => sum + item.gstAmount, 0));
  const grandTotal = roundMoney(taxableAmount + gstAmount);
  return {
    customerId: customer._id,
    customerSnapshot: {
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.address
    },
    systemSizeKw: input.systemSizeKw,
    ...(input.assessment ? { assessment: input.assessment } : {}),
    items: pricedItems,
    subtotal,
    discountType: input.discountType,
    discountValue: input.discountValue,
    discount,
    taxableAmount,
    gstAmount,
    grandTotal,
    status: 'draft' satisfies QuoteStatus,
    notes: input.notes,
    validityDays: input.validityDays ?? 30,
    paymentTerms: input.paymentTerms ?? '',
    deliveryTimeline: input.deliveryTimeline ?? '',
    installationTimeline: input.installationTimeline ?? '',
    warrantyNotes: input.warrantyNotes ?? ''
  };
}

export async function createQuotation(companyId: string, userId: string, input: CreateQuotationInput) {
  const values = await buildQuotationValues(companyId, input);
  const year = new Date().getFullYear();
  const quotationNumber = await nextQuotationNumber(companyId, year);
  return QuotationModel.create({
    companyId: new Types.ObjectId(companyId),
    quotationNumber,
    ...values,
    createdBy: new Types.ObjectId(userId)
  });
}

export async function updateQuotation(companyId: string, quotationId: string, input: CreateQuotationInput) {
  const quotation = await QuotationModel.findOne({ _id: quotationId, companyId: new Types.ObjectId(companyId) });
  if (!quotation) throw httpError('Quotation not found.', 404);
  const values = await buildQuotationValues(companyId, input, true);
  quotation.set({ ...values, status: quotation.status });
  await quotation.save();
  return quotation;
}
