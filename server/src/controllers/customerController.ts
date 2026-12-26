import type { Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/authenticate.js';
import { CustomerModel } from '../models/Customer.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const email = z.string().trim().max(254).email().or(z.literal('')).optional();
const customerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email,
  phone: z.string().trim().max(30).optional().default(''),
  address: z.string().trim().max(500).optional().default('')
});
const updateCustomerSchema = customerSchema.partial()
  .refine(values => Object.keys(values).length > 0, 'Provide at least one customer field to update.');

export const listCustomers = asyncHandler(async (req: AuthRequest, res: Response) => {
  const customers = await CustomerModel.find({ companyId: req.auth!.companyId }).sort({ name: 1 }).lean();
  res.json({ customers: customers.map(customer => ({ ...customer, id: String(customer._id) })) });
});

export const createCustomer = asyncHandler(async (req: AuthRequest, res: Response) => {
  const values = customerSchema.parse(req.body);
  const customer = await CustomerModel.create({
    ...values,
    companyId: new Types.ObjectId(req.auth!.companyId)
  });
  res.status(201).json({ customer: { ...customer.toObject(), id: String(customer._id) } });
});

export const updateCustomer = asyncHandler(async (req: AuthRequest, res: Response) => {
  const values = updateCustomerSchema.parse(req.body);
  if (typeof req.params.customerId !== 'string' || !Types.ObjectId.isValid(req.params.customerId)) {
    res.status(404).json({ message: 'Customer not found.' });
    return;
  }
  const customer = await CustomerModel.findOne({ _id: req.params.customerId, companyId: req.auth!.companyId });
  if (!customer) {
    res.status(404).json({ message: 'Customer not found.' });
    return;
  }
  Object.assign(customer, values);
  await customer.save();
  res.json({ customer: { ...customer.toObject(), id: String(customer._id) } });
});

export const deleteCustomer = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (typeof req.params.customerId !== 'string' || !Types.ObjectId.isValid(req.params.customerId)) {
    res.status(404).json({ message: 'Customer not found.' });
    return;
  }
  const customer = await CustomerModel.findOneAndDelete({ _id: req.params.customerId, companyId: req.auth!.companyId });
  if (!customer) {
    res.status(404).json({ message: 'Customer not found.' });
    return;
  }
  res.json({ message: 'Customer deleted.' });
});
