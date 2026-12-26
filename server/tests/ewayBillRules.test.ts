import assert from 'node:assert/strict';
import test from 'node:test';
import { assessEWayBill, type EWayBillAssessmentInput, type EWayBillRuleConfig } from '../src/config/ewayBillRules.js';

const rules: EWayBillRuleConfig = {
  consignmentValueThresholdInr: 50_000,
  lowerStateThresholdsInr: { '27': 40_000 },
  exemptHsnPrefixes: ['EXEMPT'],
  reviewMovementReasons: ['other_than_supply', 'job_work', 'export', 'import', 'sez', 'exhibition', 'other'],
  reviewModes: ['rail', 'air', 'ship', 'multimodal']
};
const complete: EWayBillAssessmentInput = {
  goodsValueInr: 60_000,
  goodsHsnCodes: ['8541'],
  supplierState: '27',
  supplierGstin: '27ABCDE1234F1Z5',
  recipientState: '29',
  recipientGstin: '29ABCDE1234F1Z5',
  dispatchAddress: 'Dispatch warehouse',
  deliveryAddress: 'Customer location',
  movementReason: 'supply',
  transportMode: 'road',
  transporterId: '',
  vehicleNumber: 'MH01AB1234',
  transportDocumentNumber: '',
  distanceKm: 50,
  ewayBillNumber: ''
};

test('excludes service-only consignments from E-Way Bill screening', () => {
  const result = assessEWayBill({ ...complete, goodsValueInr: 0, goodsHsnCodes: [] }, rules);
  assert.equal(result.status, 'Not Required');
  assert.equal(result.required, false);
});

test('applies the lower configured state threshold to goods value', () => {
  const result = assessEWayBill({ ...complete, goodsValueInr: 45_000, recipientState: '27', recipientGstin: '27ABCDE1234F1Z5' }, rules);
  assert.equal(result.thresholdInr, 40_000);
  assert.equal(result.status, 'Ready to Generate');
});

test('flags incomplete dispatch and special movement for review', () => {
  const missingVehicle = assessEWayBill({ ...complete, vehicleNumber: '', transporterId: '', distanceKm: 0 }, rules);
  assert.equal(missingVehicle.status, 'Review Required');
  assert.match(missingVehicle.reasons[0], /vehicle number or transporter ID/);
  const specialMovement = assessEWayBill({ ...complete, movementReason: 'job_work' }, rules);
  assert.equal(specialMovement.status, 'Review Required');
});

test('does not require an E-Way Bill at or below the configured threshold', () => {
  const result = assessEWayBill({ ...complete, goodsValueInr: 50_000 }, rules);
  assert.equal(result.status, 'Not Required');
  assert.equal(result.required, false);
});

test('routes configured exempt HSNs to review rather than silently deciding', () => {
  const result = assessEWayBill({ ...complete, goodsHsnCodes: ['EXEMPT01'] }, rules);
  assert.equal(result.status, 'Review Required');
  assert.equal(result.required, true);
});

test('routes movement exceptions to review even below the general threshold', () => {
  const result = assessEWayBill({ ...complete, goodsValueInr: 10_000, movementReason: 'job_work' }, rules);
  assert.equal(result.status, 'Review Required');
});

test('routes supplier/recipient state mismatches and non-motorised transport to review', () => {
  const supplierMismatch = assessEWayBill({ ...complete, supplierState: '29' }, rules);
  assert.equal(supplierMismatch.status, 'Review Required');
  const conveyanceReview = assessEWayBill({ ...complete, transportMode: 'non_motorised' }, rules);
  assert.equal(conveyanceReview.status, 'Review Required');
});

test('marks an externally recorded bill expired when its validity has passed', () => {
  const result = assessEWayBill({
    ...complete,
    ewayBillNumber: '123456789012',
    validUntil: '2025-01-01T00:00:00.000Z',
    now: new Date('2025-01-02T00:00:00.000Z')
  }, rules);
  assert.equal(result.status, 'Expired');
});
