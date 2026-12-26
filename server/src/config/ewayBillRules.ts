import { env } from './env.js';

export interface EWayBillRuleConfig {
  consignmentValueThresholdInr: number;
  lowerStateThresholdsInr: Record<string, number>;
  exemptHsnPrefixes: string[];
  reviewMovementReasons: string[];
  reviewModes: string[];
}

export const EWAY_BILL_RULES: EWayBillRuleConfig = {
  consignmentValueThresholdInr: env.EWAY_BILL_THRESHOLD_INR,
  lowerStateThresholdsInr: env.EWAY_BILL_LOWER_STATE_THRESHOLDS,
  exemptHsnPrefixes: env.EWAY_BILL_EXEMPT_HSN_PREFIXES,
  reviewMovementReasons: ['other_than_supply', 'job_work', 'export', 'import', 'sez', 'exhibition', 'other'],
  reviewModes: ['rail', 'air', 'ship', 'multimodal']
};

export type EWayBillStatus = 'Not Required' | 'Review Required' | 'Ready to Generate' | 'Generated' | 'Expired';
export type EWayBillMovementReason = 'supply' | 'other_than_supply' | 'job_work' | 'export' | 'import' | 'sez' | 'exhibition' | 'other';
export type EWayBillTransportMode = 'road' | 'rail' | 'air' | 'ship' | 'multimodal' | 'non_motorised';

export interface EWayBillAssessmentInput {
  goodsValueInr: number;
  goodsHsnCodes: string[];
  supplierState: string;
  supplierGstin: string;
  recipientState: string;
  recipientGstin: string;
  dispatchAddress: string;
  deliveryAddress: string;
  movementReason: EWayBillMovementReason;
  transportMode: EWayBillTransportMode;
  transporterId: string;
  vehicleNumber: string;
  transportDocumentNumber: string;
  distanceKm: number;
  ewayBillNumber: string;
  validUntil?: Date | string | null;
  now?: Date;
}

export interface EWayBillAssessment {
  status: EWayBillStatus;
  required: boolean;
  thresholdInr: number;
  reasons: string[];
}

export function assessEWayBill(
  input: EWayBillAssessmentInput,
  rules: EWayBillRuleConfig = EWAY_BILL_RULES
): EWayBillAssessment {
  const state = input.recipientState.trim().toUpperCase();
  const thresholdInr = Math.min(
    rules.consignmentValueThresholdInr,
    rules.lowerStateThresholdsInr[state] ?? rules.consignmentValueThresholdInr
  );
  const exemptGoods = input.goodsHsnCodes.some(hsn =>
    rules.exemptHsnPrefixes.some(prefix => hsn.startsWith(prefix))
  );
  const validUntil = input.validUntil ? new Date(input.validUntil) : null;
  if (input.ewayBillNumber.trim() && validUntil && !Number.isNaN(validUntil.getTime()) && validUntil.getTime() <= (input.now ?? new Date()).getTime()) {
    return { status: 'Expired', required: true, thresholdInr, reasons: ['The recorded E-Way Bill validity has elapsed.'] };
  }
  if (input.ewayBillNumber.trim()) {
    if (!validUntil || Number.isNaN(validUntil.getTime())) {
      return { status: 'Review Required', required: true, thresholdInr, reasons: ['An E-Way Bill number is recorded but its validity date is missing or invalid.'] };
    }
    return { status: 'Generated', required: true, thresholdInr, reasons: ['An externally issued E-Way Bill number has been recorded.'] };
  }
  if (input.goodsValueInr <= 0) {
    return { status: 'Not Required', required: false, thresholdInr, reasons: ['No goods are included in this dispatch; service and labour charges are excluded.'] };
  }
  if (exemptGoods) {
    return { status: 'Review Required', required: true, thresholdInr, reasons: ['One or more HSN codes match the configured exempt-goods list. Confirm the current exemption and consignment valuation before dispatch.'] };
  }
  if (rules.reviewMovementReasons.includes(input.movementReason)) {
    return { status: 'Review Required', required: true, thresholdInr, reasons: ['This movement type may be subject to a special rule or an exception to the usual threshold. Confirm current GST requirements before dispatch.'] };
  }
  if (input.transportMode === 'non_motorised') {
    return { status: 'Review Required', required: true, thresholdInr, reasons: ['Non-motorised conveyance has special treatment; confirm the applicable rule before dispatch.'] };
  }
  if (input.supplierGstin.trim() && input.supplierState.trim() && !input.supplierGstin.startsWith(input.supplierState)) {
    return { status: 'Review Required', required: true, thresholdInr, reasons: ['Supplier GSTIN state code does not match the selected supplier state.'] };
  }
  if (input.recipientGstin.trim() && state && !input.recipientGstin.startsWith(state)) {
    return { status: 'Review Required', required: true, thresholdInr, reasons: ['Recipient GSTIN state code does not match the selected recipient state.'] };
  }
  if (input.goodsValueInr <= thresholdInr) {
    return { status: 'Not Required', required: false, thresholdInr, reasons: [`Goods consignment value does not exceed the configured ₹${thresholdInr.toLocaleString('en-IN')} screening threshold.`] };
  }

  const missing: string[] = [];
  if (!input.supplierState.trim() || !state) missing.push('supplier and recipient state');
  if (!input.supplierGstin.trim() || !input.recipientGstin.trim()) missing.push('supplier and recipient GSTIN where applicable');
  if (!input.dispatchAddress.trim() || !input.deliveryAddress.trim()) missing.push('dispatch and delivery addresses');
  if (!input.movementReason) missing.push('movement reason');
  if (input.distanceKm <= 0) missing.push('estimated transport distance');
  if (input.transportMode === 'road' && !input.vehicleNumber.trim() && !input.transporterId.trim()) missing.push('vehicle number or transporter ID');
  if (input.transportMode !== 'road' && !input.transportDocumentNumber.trim()) missing.push('transport document number');
  if (rules.reviewModes.includes(input.transportMode)) missing.push('mode-specific GST rule review');
  if (missing.length) {
    return { status: 'Review Required', required: true, thresholdInr, reasons: [`Goods consignment exceeds the screening threshold; complete or review: ${[...new Set(missing)].join(', ')}.`] };
  }
  return { status: 'Ready to Generate', required: true, thresholdInr, reasons: ['Goods consignment exceeds the configured screening threshold and the dispatch details are complete. Confirm any applicable exemption or special rule before generation.'] };
}
