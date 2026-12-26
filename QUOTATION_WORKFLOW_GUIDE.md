# SolarFlow Quotation Builder - Complete Workflow Implementation Guide

## 📋 Overview
This document outlines the complete end-to-end quotation workflow in SolarFlow, integrating Customers, Products, Solar System Sizing, and the 5-step Quotation Builder.

## 🔄 Complete Workflow Steps

### 1. Solar Assessment → Quotation Creation
**Path**: Solar System Sizing → Create Quotation

**Data Flow**:
- User performs solar assessment (location, roof type, energy needs)
- System calculates recommended capacity (kW)
- User clicks "Create Quotation" button
- Assessment details passed via router state:
  ```typescript
  {
    customerName?: string;
    location?: string;
    systemSizeKw: number;
    assessment: {
      annualGenerationKwh: number;
      monthlyGenerationKwh: number;
      annualBillSavings: number;
      electricityOffsetPercent: number;
      panelCount: number;
    }
  }
  ```

### 2. Step 1: Customer Selection
**UI**: Wizard Step 1/5 - CUSTOMER

**Actions**:
- Search existing customers by name/email/phone
- Select customer (auto-matches if assessment had customerName)
- OR create new customer inline
- Shows compact customer summary card once selected

**Data Captured**:
- customerId (existing) OR customerDraft (new)
- Customer snapshot: name, email, phone, address

### 3. Step 2: Solar System Sizing
**UI**: Wizard Step 2/5 - SOLAR SYSTEM

**Auto-Population**:
- systemSizeKw pre-filled from assessment
- Panel count, annual generation, bill savings shown
- Electricity offset percentage displayed

**Actions**:
- Adjust system size via preset buttons (3, 5, 8, 10, 15, 20 kW) or custom input
- View assessment projections if available
- Continue to Materials

**Validation**: 0.1 kW ≤ systemSizeKw ≤ 100,000 kW

### 4. Step 3: Materials (BOM Generation)
**UI**: Wizard Step 3/5 - MATERIALS

**Auto-Generation**:
- BOM synthesized for calculated systemSizeKw using engineering rules:
  - Solar Panels: panelCount = ceil((kW × 1000) / panelWattage)
  - Inverter: Sized to match kW capacity
  - Mounting Structure: 1 per panel
  - DC Cable: ~12m per kW (min 30m)
  - AC Cable: ~5m per kW (min 20m)
  - DCDB & ACDB: 1 set each
  - Earthing Kit: Scaled by capacity
  - Installation: Base cost + kW-dependent
  - Transportation: Base cost + kW-dependent

**Data Retrieval**:
- Queries active Product Catalog for each component
- Retrieves current selling prices from Products module
- Uses industry defaults if catalog missing

**Material Management**:
- Group items by category (Panels, Inverter, Structure, Electrical, Services)
- Edit line items: quantity, unit, price (for non-catalog items), GST%
- Add additional catalog products or custom items
- Remove items
- View real-time totals: Materials, Services, Subtotal

**Key Feature**: Price snapshots not yet created at this stage

### 5. Step 4: Pricing & Commercial Terms
**UI**: Wizard Step 4/5 - PRICING

**Pricing Calculation**:
- Subtotal: Σ(quantity × unitPrice)
- Discount: Fixed amount OR percentage of subtotal
- Taxable Amount: Subtotal - Discount
- GST: Calculated per line based on gstRate
- Grand Total: Taxable Amount + GST

**Commercial Terms** (Dropdown Presets + Custom):
- Quotation Validity: 15, 30, 45, 60 days (or custom)
- Payment Terms: Standard (20/70/10), Milestone (30/50/20), 100% Advance, custom
- Delivery Timeline: 7–10 days, 3–5 days, 2–3 weeks, custom
- Installation Timeline: 3–5 days, 1–2 days, 5–7 days, custom
- Warranty: Standard package, Extended premium, custom

**Additional Notes**: Free-form text for exclusions, site-specific conditions

**Advanced Options**: Collapsible section for margin analysis, tax breakdown (hidden by default)

### 6. Step 5: Preview & Save
**UI**: Wizard Step 5/5 - PREVIEW

**Preview Display**:
- Professional quotation layout with SolarFlow branding
- Quotation number (allocated on save): QT-YYYY-XXXX
- Customer details (snapshot)
- System capacity and assessment summary
- BOM table: Component, Category, Qty, Unit Price, GST, Amount
- Totals section: Subtotal, Discount, GST, Grand Total
- Commercial terms card
- Assessment performance projections (if available)
- Additional notes and exclusions

**Action Buttons**:
- ← Back (return to Step 4 to edit)
- Save Draft (saves quotation as status: 'draft')
- Save & Preview (shows full-screen PDF-style preview)
- Send Quotation (marks as status: 'sent', ready for customer)

### 7. Immutable Price Snapshot Creation
**Database Operation**: On Save (Step 5 → MongoDB)

**What is Saved** (Each line item):
```typescript
{
  productId: ObjectId | null,           // Original catalog product reference
  productName: string,                  // Snapshot of name at time of save
  sku: string,                          // Snapshot of SKU
  category: string,                     // Snapshot of category
  quantity: number,                     // Final quantity in quotation
  unit: string,                         // Snapshot of unit
  unitPrice: number,                    // ⭐ LOCKED: Selling price at save time
  gstRate: number,                      // ⭐ LOCKED: GST rate at save time
  amount: number,                       // ⭐ LOCKED: quantity × unitPrice
  discountAmount: number,               // ⭐ LOCKED: Line's proportional discount
  taxableAmount: number,                // ⭐ LOCKED: amount - discountAmount
  gstAmount: number                     // ⭐ LOCKED: taxableAmount × gstRate / 100
}
```

**Key Guarantee**: If a Product's selling price changes AFTER quotation save:
- The saved quotation's line items remain unchanged
- The quotation's grand total remains unchanged
- This is verified in test workflow below

## 📊 Data Models

### Quotation Collection (MongoDB)
```
{
  _id: ObjectId,
  companyId: ObjectId,                  // Tenant isolation
  quotationNumber: string,              // Unique per company: QT-YYYY-XXXX
  customerId: ObjectId,                 // Reference to Customer
  customerSnapshot: {                   // Immutable customer data at save
    name: string,
    email: string,
    phone: string,
    address: string
  },
  systemSizeKw: number,                 // System capacity (0.1 - 100,000 kW)
  assessment: {                         // Optional Solar Assessment snapshot
    location: string,
    annualGenerationKwh: number,
    monthlyGenerationKwh: number,
    annualBillSavings: number,
    electricityOffsetPercent: number,
    panelCount: number
  },
  items: [                              // ⭐ Immutable line items array
    {
      productId: ObjectId | null,
      productName: string,
      sku: string,
      category: string,
      quantity: number,
      unit: string,
      unitPrice: number,
      gstRate: number,
      amount: number,
      discountAmount: number,
      taxableAmount: number,
      gstAmount: number
    }
  ],
  subtotal: number,                     // ⭐ LOCKED at save
  discountType: 'amount' | 'percentage',
  discountValue: number,
  discount: number,                     // ⭐ LOCKED at save
  taxableAmount: number,                // ⭐ LOCKED at save
  gstAmount: number,                    // ⭐ LOCKED at save
  grandTotal: number,                   // ⭐ LOCKED at save
  status: 'draft' | 'sent' | 'negotiation' | 'approved' | 'rejected',
  notes: string,
  validityDays: number,
  paymentTerms: string,
  deliveryTimeline: string,
  installationTimeline: string,
  warrantyNotes: string,
  createdBy: ObjectId,                  // User who created quotation
  createdAt: Date,                      // ⭐ Timestamp of save
  updatedAt: Date
}
```

## ✅ Status Tracking & Revisions

### Quotation Lifecycle
1. **Draft**: Created, not yet sent to customer
2. **Sent**: Transmitted to customer, awaiting response
3. **Negotiation**: Customer requested changes/clarifications
4. **Approved**: Customer accepted quotation
5. **Rejected**: Customer declined quotation

### Creating Revised Quotation
- User cannot edit saved quotation directly
- Instead: Open saved quotation → "Create Revision" → New quotation created
- New quotation references original via `revisedFrom: ObjectId`
- Original quotation remains unchanged (immutable)
- Both quotations visible in quotation list with revision tracking

## 🧪 Complete Workflow Test

### Test Scenario: Price Change After Save
This test verifies the core promise of SolarFlow: quotation prices are locked at save time.

#### Phase 1: Setup
1. Create test product in Products module:
   - Name: "Test Solar Panel 540W"
   - SKU: "TSP-540W"
   - Category: panel
   - Selling Price: ₹13,500
   - GST: 12%

2. Create test customer:
   - Name: "Test Customer"
   - Email: "test@example.com"
   - Phone: "+91 9999999999"

#### Phase 2: Create Quotation with Original Price
1. Navigate to Quotations → Create New
2. Step 1: Select "Test Customer"
3. Step 2: Set system size to 5 kW
4. Step 3: BOM should include Test Solar Panel at ₹13,500
   - Quantity: 10 panels (5000W ÷ 540W)
   - Line total: 10 × ₹13,500 = ₹1,35,000
5. Step 4: Keep default pricing (no discount)
   - Subtotal: (should include ₹1,35,000)
   - Grand Total: X
6. Step 5: Save Quotation
   - **Record Grand Total from saved quotation**

#### Phase 3: Change Product Price
1. Navigate to Products → Products & Pricing
2. Find "Test Solar Panel 540W"
3. Update Selling Price: ₹15,000 (increase from ₹13,500)
4. Save product change

#### Phase 4: Verify Quotation Immutability
1. Navigate to Quotations → Open saved quotation from Phase 2
2. **Verify**:
   - Panel unit price still shows ₹13,500 (NOT ₹15,000)
   - Line total still shows 10 × ₹13,500 = ₹1,35,000
   - Quotation Grand Total = X (same as saved)
3. **Check Database**:
   - Query MongoDB: `db.quotations.findOne({quotationNumber: "QT-2026-XXXX"})`
   - Verify `items[0].unitPrice === 13500` (original price preserved)

#### Phase 5: Create New Quotation with Updated Price
1. Navigate to Quotations → Create New
2. Step 1: Select "Test Customer"
3. Step 2: Set system size to 5 kW
4. Step 3: BOM should include Test Solar Panel at ₹15,000 (NEW price)
   - Quantity: 10 panels
   - Line total: 10 × ₹15,000 = ₹1,50,000
   - Subtotal difference: ₹15,000 higher
5. Step 5: Save New Quotation
   - **Record Grand Total** (should be ₹15,000 higher than Phase 2)

#### Expected Results
✅ Original quotation preserves ₹13,500 unit price  
✅ New quotation shows ₹15,000 unit price  
✅ Both quotations coexist unchanged  
✅ Price change affects only new quotations, not existing ones  

## 📄 PDF Export Feature

### Customer-Facing PDF
- Professional SolarFlow header with company details
- Quotation number and date
- Customer details and system capacity
- Detailed BOM table with all line items
- Totals section with all calculations
- Commercial terms summary
- Payment terms and warranties
- Notes and exclusions
- Footer with validity date calculation

### Implementation
- Server-side generation (Node.js + pdfkit or puppeteer)
- Client-side download trigger
- No changes to quotation data after PDF export
- PDF timestamp matches quotation save time

## 🔐 Integration Points

### With Products Module
- Query active products in catalog
- Retrieve current prices for BOM synthesis
- Reference product specs (wattage, category)
- Lock prices into snapshots at save time

### With Customers Module
- Search and select existing customers
- Create new customers inline
- Store customer snapshot in quotation

### With Solar System Sizing Module
- Receive assessment data via router state
- Auto-populate system size
- Display performance projections
- Link assessment to quotation for reference

### With Authentication
- User identification for quotation creator
- Workspace (company) isolation
- Role-based access (sales can create, admin can view all)

## 🚀 Implementation Checklist

### Backend (Node.js + Express + MongoDB)
- ✅ Quotation model with price snapshots
- ✅ Quotation service (create, read, update status)
- ✅ Quotation controller (API routes)
- ✅ Quotation counter (sequential numbering: QT-YYYY-XXXX)
- ⏳ PDF generation endpoint
- ⏳ Revision tracking (optional for MVP)

### Frontend (React + TypeScript)
- ✅ 5-step wizard UI
- ✅ Customer selection/creation (Step 1)
- ✅ System sizing (Step 2)
- ✅ BOM generation and management (Step 3)
- ✅ Pricing and terms (Step 4)
- ✅ Preview and save (Step 5)
- ⏳ PDF preview modal
- ⏳ Quotation list with status tracking
- ⏳ Revision creation workflow

### Testing
- ⏳ End-to-end workflow test
- ⏳ Price snapshot immutability test
- ⏳ Customer data snapshot test
- ⏳ Tax calculation verification
- ⏳ Discount distribution verification
- ⏳ PDF export test

## 📝 Notes
- Quotations are READ-ONLY after save (no direct editing)
- Changes require creating a new quotation or revision
- All prices locked at save time to prevent disputes
- Assessment data optional (backward compatible for manual entry)
- Draft quotations can be saved and reopened
- Conversion: Draft → Sent → Negotiation → Approved/Rejected

---

**Last Updated**: 2026-10-11  
**Status**: Implementation Guide Complete  
**Next Step**: Execute Phase 1 & Phase 2 of Workflow Test
