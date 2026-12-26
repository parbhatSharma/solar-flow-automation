import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, type AuthRequest } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { CustomerModel } from '../models/Customer.js';
import { InvoiceModel } from '../models/Invoice.js';
import { QuotationModel } from '../models/Quotation.js';

const router = Router();
const periodSchema = z.enum(['month', 'last-month', 'year']).default('month');
const timezone = 'Asia/Kolkata';

function indiaDateStart(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day) - 330 * 60_000);
}

function getPeriodBounds(period: 'month' | 'last-month' | 'year', now: Date) {
  const indiaNow = new Date(now.getTime() + 330 * 60_000);
  const year = indiaNow.getUTCFullYear();
  const month = indiaNow.getUTCMonth();
  if (period === 'year') {
    return { start: indiaDateStart(year, 0, 1), end: indiaDateStart(year + 1, 0, 1), grouping: 'month' as const, year, month };
  }
  if (period === 'last-month') {
    const start = indiaDateStart(year, month - 1, 1);
    const end = indiaDateStart(year, month, 1);
    const previous = new Date(start.getTime() + 330 * 60_000);
    return { start, end, grouping: 'day' as const, year: previous.getUTCFullYear(), month: previous.getUTCMonth() };
  }
  return { start: indiaDateStart(year, month, 1), end: indiaDateStart(year, month + 1, 1), grouping: 'day' as const, year, month };
}

function makeBuckets(period: 'month' | 'last-month' | 'year', year: number, month: number) {
  if (period === 'year') {
    return Array.from({ length: 12 }, (_, index) => ({
      key: `${year}-${String(index + 1).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: timezone }).format(new Date(Date.UTC(year, index, 1)))
    }));
  }
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Array.from({ length: days }, (_, index) => ({
    key: `${year}-${String(month + 1).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`,
    label: String(index + 1)
  }));
}

router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  const auth = (req as AuthRequest).auth!;
  const companyId = new Types.ObjectId(auth.companyId);
  const period = periodSchema.parse(req.query.period);
  const { start, end, grouping, year, month } = getPeriodBounds(period, new Date());
  const [quotationStats, customerCount, invoiceCount, trendRows, recentQuotations] = await Promise.all([
    QuotationModel.aggregate([
      { $match: { companyId } },
      { $group: {
        _id: null,
        total: { $sum: 1 },
        pending: { $sum: { $cond: [{ $in: ['$status', ['draft', 'sent', 'negotiation']] }, 1, 0] } },
        approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
        approvedValueInr: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, '$grandTotal', 0] } }
      } }
    ]),
    CustomerModel.countDocuments({ companyId: auth.companyId }),
    InvoiceModel.countDocuments({ companyId: auth.companyId }),
    QuotationModel.aggregate([
      { $match: { companyId, createdAt: { $gte: start, $lt: end } } },
      { $group: {
        _id: { $dateToString: { format: grouping === 'month' ? '%Y-%m' : '%Y-%m-%d', date: '$createdAt', timezone } },
        quotations: { $sum: 1 }
      } }
    ]),
    QuotationModel.find({ companyId: auth.companyId })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('quotationNumber customerSnapshot systemSizeKw assessment items status grandTotal createdAt')
      .lean()
  ]);
  const counts = quotationStats[0] ?? { total: 0, pending: 0, approved: 0, approvedValueInr: 0 };
  const trendByKey = new Map<string, number>(trendRows.map(row => [row._id, row.quotations]));
  const trend = makeBuckets(period, year, month).map(bucket => ({
    day: bucket.label,
    quotations: trendByKey.get(bucket.key) ?? 0
  }));
  res.json({
    period,
    summary: {
      totalQuotations: counts.total,
      pendingQuotations: counts.pending,
      approvedQuotations: counts.approved,
      approvedValueInr: counts.approvedValueInr,
      customers: customerCount,
      invoices: invoiceCount
    },
    trend,
    recentQuotations: recentQuotations.map(quotation => ({
      ...quotation,
      id: String(quotation._id)
    }))
  });
}));

export default router;
