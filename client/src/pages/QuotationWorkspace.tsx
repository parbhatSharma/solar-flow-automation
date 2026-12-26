import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, ArrowRight, BadgeCheck, Building2, ChevronRight, CircleHelp,
  FileText, MapPin, Pencil, Plus, ReceiptText, RefreshCw, ShieldCheck, Sparkles,
  Sun, Truck, UserRound, Users, Wrench, X
} from 'lucide-react';
import { Modal } from '../components/Modal';
import {
  authApi, customersApi, productsApi, quotationsApi,
  type CustomerInput, type QuotationInput
} from '../lib/api';
import type { Notice } from '../App';
import type { ProductCategory, QuotationAssessment } from '../types';
import { calculateTotals, generateRecommendedBom, QuotationPreview } from './QuotationsPage';
import './QuotationWorkspace.css';

interface AssessmentSeed {
  customerName?: string;
  location?: string;
  systemSizeKw?: number;
  assessment?: QuotationAssessment;
}
type DraftLines = ReturnType<typeof generateRecommendedBom>;
type DraftLine = DraftLines[number];
type DiscountType = 'amount' | 'percentage';

const categories: Record<ProductCategory, string> = {
  panel: 'Solar panel', inverter: 'Inverter', battery: 'Battery',
  mounting: 'Structure', service: 'Service', other: 'Other'
};
const money = (value: number) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const roundMoney = (value: number) => Number(value.toFixed(2));
const makeKey = () => crypto.randomUUID();
const initialPaymentTerms = '20% advance booking, 70% before dispatch of materials, 10% upon final testing & commissioning';
const initialDeliveryTimeline = 'Within 7–10 working days upon receipt of advance payment';
const initialInstallationTimeline = 'Within 3–5 working days following material delivery at site';
const initialWarrantyNotes = '25-year solar panel performance warranty, 5-year inverter warranty, 1-year comprehensive installation warranty';

export function QuotationWorkspace({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { quotationId } = useParams();
  const queryClient = useQueryClient();
  const isEditing = Boolean(quotationId);
  const seed = location.state as AssessmentSeed | null;
  const [customerId, setCustomerId] = useState('');
  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>(seed?.customerName ? 'new' : 'existing');
  const [customerDraft, setCustomerDraft] = useState<CustomerInput>({
    name: seed?.customerName ?? '', email: '', phone: '', address: ''
  });
  const [systemSizeKw, setSystemSizeKw] = useState(seed?.systemSizeKw ?? 5);
  const [lastBomCapacity, setLastBomCapacity] = useState(seed?.systemSizeKw ?? 5);
  const [lines, setLines] = useState<DraftLines>([]);
  const bomInitialized = useRef(false);
  const [discountType, setDiscountType] = useState<DiscountType>('amount');
  const [discountValue, setDiscountValue] = useState(0);
  const [validityDays, setValidityDays] = useState(30);
  const [paymentTerms, setPaymentTerms] = useState(initialPaymentTerms);
  const [deliveryTimeline, setDeliveryTimeline] = useState(initialDeliveryTimeline);
  const [installationTimeline, setInstallationTimeline] = useState(initialInstallationTimeline);
  const [warrantyNotes, setWarrantyNotes] = useState(initialWarrantyNotes);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [commercialModalOpen, setCommercialModalOpen] = useState(false);
  const [addLineModalOpen, setAddLineModalOpen] = useState(false);
  const [lineDraft, setLineDraft] = useState<DraftLine | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedCatalogProduct, setSelectedCatalogProduct] = useState('');
  const [serviceType, setServiceType] = useState('Installation');
  const [addLineError, setAddLineError] = useState('');

  const authQuery = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me, retry: false });
  const userId = authQuery.data?.user.id;
  const customersQuery = useQuery({ queryKey: ['customers', userId], queryFn: customersApi.list, enabled: Boolean(userId), retry: false });
  const productsQuery = useQuery({ queryKey: ['quotation-products', userId], queryFn: productsApi.list, enabled: Boolean(userId), retry: false, refetchOnMount: 'always' });
  const quotationsQuery = useQuery({ queryKey: ['quotations', userId], queryFn: quotationsApi.list, enabled: Boolean(userId && isEditing), retry: false });
  const customers = customersQuery.data?.customers ?? [];
  const products = (productsQuery.data?.products ?? []).filter(product => product.status === 'active');
  const quotationBeingEdited = quotationsQuery.data?.quotations.find(quotation => quotation.id === quotationId);
  const assessment = quotationBeingEdited?.assessment ?? seed?.assessment;
  const selectedCustomer = customers.find(customer => customer.id === customerId) ?? null;
  const totals = useMemo(() => calculateTotals(lines, discountType, discountValue), [lines, discountType, discountValue]);
  const currentKw = Math.max(0.1, Number(systemSizeKw) || 0.1);
  const hasCapacityChanged = Math.abs(currentKw - lastBomCapacity) > 0.05;
  const panelItem = lines.find(line => line.category === 'Solar panel' || /panel/i.test(line.productName));
  const linesWithGst = lines.reduce((sum, line) => sum + roundMoney(line.quantity * line.unitPrice * (1 + line.gstRate / 100)), 0);
  const previewCustomer = customerMode === 'new'
    ? { name: customerDraft.name, email: customerDraft.email, phone: customerDraft.phone, address: customerDraft.address }
    : selectedCustomer
      ? { name: selectedCustomer.name, email: selectedCustomer.email, phone: selectedCustomer.phone, address: selectedCustomer.address ?? '' }
      : null;
  const panelCountForCapacity = (capacity: number) =>
    seed?.assessment?.panelCount && Math.abs(capacity - (seed.systemSizeKw ?? capacity)) <= 0.05
      ? seed.assessment.panelCount
      : undefined;

  useEffect(() => {
    if (!seed?.customerName || !customersQuery.isSuccess || customerId) return;
    const match = customers.find(customer => customer.name.trim().toLowerCase() === seed.customerName!.trim().toLowerCase());
    if (match) {
      setCustomerId(match.id);
      setCustomerMode('existing');
    } else {
      setCustomerDraft(current => ({ ...current, name: seed.customerName ?? current.name }));
    }
  }, [seed?.customerName, customers, customersQuery.isSuccess, customerId]);

  useEffect(() => {
    if (!isEditing || !quotationBeingEdited || bomInitialized.current) return;
    const quote = quotationBeingEdited;
    setCustomerId(quote.customerId);
    setCustomerMode('existing');
    setCustomerDraft({ ...quote.customerSnapshot });
    setSystemSizeKw(quote.systemSizeKw);
    setLastBomCapacity(quote.systemSizeKw);
    setDiscountType(quote.discountType);
    setDiscountValue(quote.discountValue);
    setValidityDays(quote.validityDays ?? 30);
    setPaymentTerms(quote.paymentTerms ?? '');
    setDeliveryTimeline(quote.deliveryTimeline ?? '');
    setInstallationTimeline(quote.installationTimeline ?? '');
    setWarrantyNotes(quote.warrantyNotes ?? '');
    setNotes(quote.notes);
    setLines(quote.items.map((item, index) => {
      const base = {
        key: `${quote.id}-${index}-${makeKey()}`,
        productName: item.productName,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        gstRate: item.gstRate
      };
      if (item.productId) {
        return {
          ...base,
          kind: 'product' as const,
          productId: item.productId,
          sku: item.sku
        };
      }
      if (item.category.toLowerCase() === 'service') {
        return { ...base, kind: 'service' as const, category: 'service' };
      }
      return { ...base, kind: 'custom' as const, sku: item.sku };
    }));
    bomInitialized.current = true;
  }, [isEditing, quotationBeingEdited]);

  useEffect(() => {
    if (isEditing || bomInitialized.current || (!productsQuery.isSuccess && !productsQuery.isError)) return;
    const recommended = Math.max(0.1, Number(systemSizeKw) || 5);
    setLines(generateRecommendedBom(recommended, panelCountForCapacity(recommended), products));
    setLastBomCapacity(recommended);
    bomInitialized.current = true;
  }, [isEditing, productsQuery.isSuccess, productsQuery.isError, products, systemSizeKw, seed?.assessment?.panelCount, seed?.systemSizeKw]);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!lines.length) throw new Error('Add at least one product or service before saving.');
      if (discountValue > (discountType === 'percentage' ? 100 : totals.subtotal)) {
        throw new Error(discountType === 'percentage' ? 'Discount cannot exceed 100%.' : 'Discount cannot exceed subtotal.');
      }
      let selectedId = customerId;
      if (!selectedId && customerMode === 'new') {
        if (!customerDraft.name.trim()) throw new Error('Enter a customer name before saving.');
        const response = await customersApi.create({
          ...customerDraft,
          name: customerDraft.name.trim(),
          email: customerDraft.email.trim(),
          phone: customerDraft.phone.trim(),
          address: customerDraft.address.trim()
        });
        selectedId = response.customer.id;
      }
      if (!selectedId) throw new Error('Select or add a customer before saving.');

      const payload: QuotationInput = {
        customerId: selectedId,
        systemSizeKw: currentKw,
        items: lines.map(line => {
          if (line.kind === 'product') return {
            kind: 'product', productId: line.productId, quantity: line.quantity,
            ...(isEditing ? {
              productName: line.productName, sku: line.sku, category: line.category,
              unit: line.unit, unitPrice: line.unitPrice, gstRate: line.gstRate
            } : {})
          };
          if (line.kind === 'custom') {
            return {
              kind: 'custom', productName: line.productName.trim(), category: line.category.trim(),
              sku: line.sku?.trim(), quantity: line.quantity, unit: line.unit.trim(),
              unitPrice: line.unitPrice, gstRate: line.gstRate
            };
          }
          return {
            kind: 'service', productName: line.productName.trim(), category: line.category,
            quantity: line.quantity, unit: line.unit.trim(), unitPrice: line.unitPrice, gstRate: line.gstRate
          };
        }),
        discountType, discountValue, notes: notes.trim(), validityDays,
        paymentTerms: paymentTerms.trim(), deliveryTimeline: deliveryTimeline.trim(),
        installationTimeline: installationTimeline.trim(), warrantyNotes: warrantyNotes.trim(),
        ...(assessment ? { assessment: { ...assessment, location: seed?.location ?? assessment.location } } : {})
      };
      if (isEditing && quotationId) return quotationsApi.update(quotationId, {
        ...payload,
        assessment: quotationBeingEdited?.assessment
      });
      return quotationsApi.create(payload);
    },
    onSuccess: async ({ quotation }) => {
      await queryClient.invalidateQueries({ queryKey: ['quotations'] });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      notify(`${quotation.quotationNumber} ${isEditing ? 'updated' : 'saved'} with locked catalog price snapshots.`);
      navigate('/quotations', { replace: true, state: { savedQuotation: quotation } });
    }
  });

  const regenerateBom = (capacity = currentKw) => {
    setLines(generateRecommendedBom(capacity, panelCountForCapacity(capacity), products));
    setLastBomCapacity(capacity);
    setSystemSizeKw(capacity);
    notify(`Recommended materials refreshed for ${capacity} kW.`);
  };

  const openPreview = async () => {
    setFormError('');
    if (!lines.length) {
      setFormError('Add at least one product or service before previewing the proposal.');
      return;
    }
    if (discountValue > (discountType === 'percentage' ? 100 : totals.subtotal)) {
      setFormError(discountType === 'percentage' ? 'Discount cannot exceed 100%.' : 'Discount cannot exceed subtotal.');
      return;
    }
    if (!previewCustomer?.name.trim()) {
      setCustomerModalOpen(true);
      setFormError('Choose or add a customer to continue.');
      return;
    }
    const productIds = [...new Set(lines.filter((line): line is Extract<DraftLine, { kind: 'product' }> => line.kind === 'product').map(line => line.productId))];
    try {
      if (productIds.length && !isEditing) {
        const latest = await Promise.all(productIds.map(async id => (await productsApi.getCurrent(id)).product));
        const byId = new Map(latest.map(product => [product.id, product]));
        setLines(current => current.map(line => {
          if (line.kind !== 'product') return line;
          const product = byId.get(line.productId);
          return product ? {
            ...line, productName: product.name, sku: product.sku,
            category: categories[product.category] ?? line.category,
            unit: product.unit || line.unit, unitPrice: product.sellingPrice, gstRate: product.gstRate
          } : line;
        }));
      }
      setPreviewOpen(true);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not refresh catalog prices. Try again.');
    }
  };

  const addCatalogProduct = async () => {
    if (!selectedCatalogProduct) return;
    setAddLineError('');
    try {
      const product = (await productsApi.getCurrent(selectedCatalogProduct)).product;
      setLines(current => [...current, {
        key: makeKey(), kind: 'product', productId: product.id, productName: product.name,
        sku: product.sku, category: categories[product.category] ?? 'Other', quantity: 1,
        unit: product.unit || 'pcs', unitPrice: product.sellingPrice, gstRate: product.gstRate
      }]);
      setSelectedCatalogProduct('');
      setAddLineModalOpen(false);
    } catch (error) {
      setAddLineError(error instanceof Error ? error.message : 'Could not load current catalog pricing.');
    }
  };

  const addService = () => {
    const kw = currentKw;
    const priceByType: Record<string, { price: number; unit: string }> = {
      Installation: { price: roundMoney(Math.max(12000, kw * 3800)), unit: 'job' },
      Transportation: { price: roundMoney(Math.max(2500, 2000 + kw * 300)), unit: 'trip' },
      'Site Survey': { price: 1500, unit: 'visit' },
      'Annual Maintenance (AMC)': { price: roundMoney(Math.max(3000, kw * 600)), unit: 'year' },
      'Other service': { price: 0, unit: 'job' }
    };
    const service = priceByType[serviceType];
    setLines(current => [...current, {
      key: makeKey(), kind: 'service', productName: serviceType, category: 'service',
      quantity: 1, unit: service.unit, unitPrice: service.price, gstRate: 18
    }]);
    setAddLineModalOpen(false);
  };

  const addCustomLine = () => {
    setLines(current => [...current, {
      key: makeKey(), kind: 'custom', productName: 'Custom Solar Equipment',
      sku: 'CUSTOM-BOS', category: 'Other', quantity: 1, unit: 'nos',
      unitPrice: 1000, gstRate: 18
    }]);
    setAddLineModalOpen(false);
  };

  const saveLineDraft = (event: React.FormEvent) => {
    event.preventDefault();
    if (!lineDraft) return;
    setLines(current => current.map(line => line.key === lineDraft.key ? lineDraft : line));
    setLineDraft(null);
  };

  if (isEditing && quotationsQuery.isPending) {
    return <main className="page-content">Loading quotation…</main>;
  }
  if (isEditing && (quotationsQuery.isError || !quotationBeingEdited)) {
    return <main className="page-content" role="alert">{quotationsQuery.error instanceof Error ? quotationsQuery.error.message : 'Quotation not found.'}<button className="qw-text-button" onClick={() => navigate('/quotations')}>Back to quotations</button></main>;
  }

  return <div className="quotation-workspace">
    <header className="qw-header">
      <div>
        <button className="qw-back" onClick={() => navigate('/quotations')}><ArrowLeft size={15} /> All proposals</button>
        <div className="qw-kicker"><span><Sun size={13} /></span> BHASKRON · PROPOSAL STUDIO</div>
        <h1>{isEditing ? 'Edit quotation' : 'Build a solar proposal'}</h1>
        <p>{isEditing ? `Update the saved details for ${quotationBeingEdited?.quotationNumber}.` : 'Review the recommended system and materials, then send a tailored proposal.'}</p>
      </div>
      <div className="qw-draft-state"><span /> {isEditing ? `${quotationBeingEdited?.quotationNumber} · editing` : 'Draft · not saved'}</div>
    </header>

    {seed?.assessment && <section className="qw-sizing-banner">
      <span className="qw-banner-icon"><Sparkles size={17} /></span>
      <div><strong>Sizing recommendation applied</strong><p>{seed.customerName || 'Customer'}{seed.location || seed.assessment.location ? ` · ${seed.location ?? seed.assessment.location}` : ''} · {currentKw} kW recommended system</p></div>
      <div className="qw-banner-metric"><small>Estimated annual savings</small><b>{money(seed.assessment.annualBillSavings ?? 0)}</b></div>
    </section>}

    <div className="qw-layout">
      <main className="qw-main">
        <section className="qw-card qw-customer-card">
          <div className="qw-section-heading"><span className="qw-section-icon"><Users size={17} /></span><div><h2>Customer</h2><p>Who is this solar proposal for?</p></div><button className="qw-edit-button" onClick={() => setCustomerModalOpen(true)}><Pencil size={14} /> {previewCustomer?.name ? 'Change' : 'Select customer'}</button></div>
          {previewCustomer?.name ? <div className="qw-customer-profile">
            <span className="qw-customer-avatar">{previewCustomer.name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span>
            <div className="qw-customer-identity"><strong>{previewCustomer.name}</strong><small>{previewCustomer.email || previewCustomer.phone || (customerMode === 'new' ? 'New customer · added when quotation is saved' : 'Customer')}</small></div>
            {previewCustomer.address && <span className="qw-customer-address"><MapPin size={14} />{previewCustomer.address}</span>}
            <BadgeCheck size={18} className="qw-customer-verified" />
          </div> : <button className="qw-add-customer" onClick={() => setCustomerModalOpen(true)}><UserRound size={18} /><span><strong>Select a customer</strong><small>Choose a saved contact or create one for this proposal</small></span><ChevronRight size={17} /></button>}
        </section>

        <section className="qw-card">
          <div className="qw-section-heading"><span className="qw-section-icon qw-icon-sun"><Sun size={17} /></span><div><h2>Solar system</h2><p>Recommended configuration from your system sizing estimate.</p></div><button className="qw-edit-button" onClick={() => document.getElementById('qw-system-size')?.focus()}><Pencil size={14} /> Adjust</button></div>
          <div className="qw-system-overview">
            <div className="qw-capacity"><strong>{currentKw.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</strong><span>kW</span><small>Recommended capacity</small></div>
            <div className="qw-system-metrics">
              <div><small>Solar panels</small><b>{panelItem ? `${panelItem.quantity} ${panelItem.unit}` : `${seed?.assessment?.panelCount ?? '—'} modules`}</b></div>
              <div><small>Location</small><b>{seed?.location ?? seed?.assessment?.location ?? 'Not specified'}</b></div>
              {seed?.assessment?.annualGenerationKwh !== undefined && <div><small>Annual generation</small><b>{Math.round(seed.assessment.annualGenerationKwh).toLocaleString('en-IN')} kWh</b></div>}
              {seed?.assessment?.electricityOffsetPercent !== undefined && <div><small>Energy offset</small><b>{seed.assessment.electricityOffsetPercent.toFixed(1)}%</b></div>}
            </div>
          </div>
          <div className="qw-system-adjust">
            <label htmlFor="qw-system-size">System size</label><div><input id="qw-system-size" type="number" min="0.1" max="100000" step="0.1" value={systemSizeKw} onChange={event => setSystemSizeKw(Math.max(0.1, Number(event.target.value) || 0.1))} /><span>kW</span></div>
            {hasCapacityChanged && <button className="qw-sync-button" onClick={() => regenerateBom()}><RefreshCw size={13} /> Update materials for {currentKw} kW</button>}
          </div>
        </section>

        <section className="qw-card qw-bom-card">
          <div className="qw-section-heading"><span className="qw-section-icon qw-icon-bom"><ReceiptText size={17} /></span><div><h2>Recommended materials</h2><p>System-matched equipment from your product catalog.</p></div><span className="qw-item-count">{lines.length} items</span></div>
          <div className="qw-bom-notice"><Sparkles size={15} /><span><strong>Recommendation generated</strong> from system size and active catalog pricing.</span><button onClick={() => regenerateBom()} aria-label="Regenerate recommended bill of materials" title="Regenerate recommendation"><RefreshCw size={14} /></button></div>
          {productsQuery.isError && <p className="qw-inline-error" role="alert">{productsQuery.error instanceof Error ? productsQuery.error.message : 'Could not load product catalog.'} Standard solar specifications are being used where possible.</p>}
          {productsQuery.isPending && <p className="qw-loading">Loading catalog recommendations…</p>}
          {lines.length ? <div className="qw-bom-list">{lines.map((line, index) => <article className="qw-bom-row" key={line.key}>
            <span className={`qw-bom-symbol qw-bom-symbol-${index % 4}`}>{line.kind === 'product' ? <Building2 size={16} /> : line.category.toLowerCase().includes('service') ? <Wrench size={16} /> : <Sun size={16} />}</span>
            <div className="qw-bom-description"><strong>{line.productName}</strong><small>{line.category}{line.kind === 'product' && line.sku ? ` · ${line.sku}` : ''} · {line.quantity} {line.unit}</small></div>
            <div className="qw-bom-price"><strong>{money(roundMoney(line.quantity * line.unitPrice))}</strong><small>{money(line.unitPrice)} / {line.unit}</small></div>
            <button className="qw-row-action" onClick={() => setLineDraft({ ...line })} aria-label={`Edit ${line.productName}`} title="Edit item"><Pencil size={14} /></button>
            <button className="qw-row-action qw-remove-action" onClick={() => setLines(current => current.filter(item => item.key !== line.key))} aria-label={`Remove ${line.productName}`} title="Remove item"><X size={15} /></button>
          </article>)}</div> : <div className="qw-empty-bom"><ReceiptText size={19} /><span>No materials yet. Generate a recommendation or add catalog items.</span><button className="qw-text-button" onClick={() => regenerateBom()}>Generate BOM</button></div>}
          <button className="qw-add-line" onClick={() => { setFormError(''); setAddLineError(''); setAddLineModalOpen(true); }}><Plus size={15} /> Add product or service</button>
          <div className="qw-catalog-footnote"><ShieldCheck size={13} /> Live catalog prices are refreshed before proposal preview and saved as price snapshots.</div>
        </section>

        <section className="qw-card qw-commercial-card">
          <div className="qw-section-heading"><span className="qw-section-icon qw-icon-terms"><FileText size={17} /></span><div><h2>Commercial terms</h2><p>Delivery, payment, warranty and proposal validity.</p></div><button className="qw-edit-button" onClick={() => setCommercialModalOpen(true)}><Pencil size={14} /> Edit terms</button></div>
          <div className="qw-terms-preview">
            <div><span><ReceiptText size={14} /> Payment</span><strong>{paymentTerms}</strong></div>
            <div><span><Truck size={14} /> Delivery</span><strong>{deliveryTimeline}</strong></div>
            <div><span><Wrench size={14} /> Installation</span><strong>{installationTimeline}</strong></div>
            <div><span><ShieldCheck size={14} /> Warranty</span><strong>{warrantyNotes}</strong></div>
            <div><span><CircleHelp size={14} /> Valid for</span><strong>{validityDays} days</strong></div>
            {notes && <div className="qw-notes-summary"><span>Notes</span><strong>{notes}</strong></div>}
          </div>
        </section>
      </main>

      <aside className="qw-summary-column">
        <section className="qw-summary-card">
          <div className="qw-summary-title"><span className="qw-summary-icon"><ReceiptText size={17} /></span><div><strong>Quotation summary</strong><small>Updates as you build</small></div></div>
          {previewCustomer?.name && <div className="qw-summary-customer"><span>{previewCustomer.name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span><div><small>PREPARED FOR</small><b>{previewCustomer.name}</b></div></div>}
          <div className="qw-summary-lines">
            <div><span>Subtotal <small>{lines.length} line items</small></span><b>{money(totals.subtotal)}</b></div>
            <div className="qw-discount-row"><span>Discount</span><div className="qw-discount-controls"><select value={discountType} onChange={event => setDiscountType(event.target.value as DiscountType)} aria-label="Discount type"><option value="amount">₹</option><option value="percentage">%</option></select><input type="number" min="0" step={discountType === 'percentage' ? '0.1' : '1'} max={discountType === 'percentage' ? 100 : totals.subtotal} value={discountValue} onChange={event => setDiscountValue(Math.max(0, Number(event.target.value) || 0))} aria-label="Discount amount" /></div></div>
            {totals.discount > 0 && <div className="qw-discount-applied"><span>Discount applied</span><b>−{money(totals.discount)}</b></div>}
            <div><span>Taxable amount</span><b>{money(totals.taxableAmount)}</b></div>
            <div><span>GST <small>by material tax rate</small></span><b>{money(totals.gstAmount)}</b></div>
          </div>
          <div className="qw-total"><span>Final quotation amount</span><strong>{money(totals.grandTotal)}</strong><small>Includes applicable GST · {money(linesWithGst)} before discount</small></div>
          {formError && <p className="qw-error" role="alert">{formError}</p>}
          {createMutation.error instanceof Error && <p className="qw-error" role="alert">{createMutation.error.message}</p>}
          <button className="qw-preview-button" onClick={() => void openPreview()} disabled={createMutation.isPending}><FileText size={16} /> {isEditing ? 'Review & save changes' : 'Review & save proposal'} <ArrowRight size={15} /></button>
          <p className="qw-snapshot-note"><ShieldCheck size={13} /> Catalog price snapshots are preserved when saved.</p>
        </section>
        <div className="qw-trust-note"><BadgeCheck size={15} /><span>Your proposal totals are calculated from catalog pricing and line-level GST.</span></div>
      </aside>
    </div>

    {customerModalOpen && <Modal title="Choose a customer" eyebrow="PROPOSAL DETAILS" onClose={() => setCustomerModalOpen(false)}>
      <div className="qw-modal-body">
        <div className="qw-mode-switch"><button className={customerMode === 'existing' ? 'active' : ''} onClick={() => { if (customerMode !== 'existing') setCustomerId(''); setCustomerMode('existing'); }}><Users size={14} /> Saved customers</button><button className={customerMode === 'new' ? 'active' : ''} onClick={() => { if (customerMode !== 'new') setCustomerId(''); setCustomerMode('new'); }}><Plus size={14} /> New customer</button></div>
        {customerMode === 'existing' ? <label className="qw-modal-field">Customer<select value={customerId} onChange={event => setCustomerId(event.target.value)}><option value="">Choose a customer…</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}{customer.email ? ` · ${customer.email}` : ''}</option>)}</select></label> : <div className="qw-modal-grid">
          <label className="qw-modal-field qw-field-full">Customer name <i>*</i><input autoFocus required maxLength={120} value={customerDraft.name} onChange={event => setCustomerDraft(current => ({ ...current, name: event.target.value }))} placeholder="e.g. Aanya Mehta" /></label>
          <label className="qw-modal-field">Email<input type="email" maxLength={254} value={customerDraft.email} onChange={event => setCustomerDraft(current => ({ ...current, email: event.target.value }))} placeholder="name@company.com" /></label>
          <label className="qw-modal-field">Phone<input type="tel" maxLength={30} value={customerDraft.phone} onChange={event => setCustomerDraft(current => ({ ...current, phone: event.target.value }))} placeholder="+91 98765 43210" /></label>
          <label className="qw-modal-field qw-field-full">Address<input maxLength={500} value={customerDraft.address} onChange={event => setCustomerDraft(current => ({ ...current, address: event.target.value }))} placeholder="Street, city, state" /></label>
        </div>}
        {customersQuery.isError && <p className="qw-inline-error">{customersQuery.error instanceof Error ? customersQuery.error.message : 'Could not load customers.'}</p>}
        {formError && <p className="qw-inline-error" role="alert">{formError}</p>}
        <div className="qw-modal-actions"><button className="button button-secondary" onClick={() => setCustomerModalOpen(false)}>Cancel</button><button className="button button-primary" onClick={() => {
          if (customerMode === 'new' && !customerDraft.name.trim()) { setFormError('Enter a customer name to continue.'); return; }
          if (customerMode === 'existing' && !customerId) { setFormError('Select a customer to continue.'); return; }
          setFormError('');
          setCustomerModalOpen(false);
        }}>Use customer</button></div>
      </div>
    </Modal>}

    {commercialModalOpen && <Modal title="Commercial terms" eyebrow="PROPOSAL DETAILS" onClose={() => setCommercialModalOpen(false)}>
      <div className="qw-modal-body qw-commercial-editor">
        <label className="qw-modal-field">Quotation validity <span className="qw-inline-input"><input type="number" min="1" max="365" value={validityDays} onChange={event => setValidityDays(Math.max(1, Math.min(365, parseInt(event.target.value, 10) || 1)))} /><b>days</b></span></label>
        <label className="qw-modal-field">Payment terms<textarea maxLength={1000} rows={2} value={paymentTerms} onChange={event => setPaymentTerms(event.target.value)} /></label>
        <label className="qw-modal-field">Delivery timeline<input maxLength={500} value={deliveryTimeline} onChange={event => setDeliveryTimeline(event.target.value)} /></label>
        <label className="qw-modal-field">Installation timeline<input maxLength={500} value={installationTimeline} onChange={event => setInstallationTimeline(event.target.value)} /></label>
        <label className="qw-modal-field">Warranty notes<textarea maxLength={1000} rows={2} value={warrantyNotes} onChange={event => setWarrantyNotes(event.target.value)} /></label>
        <label className="qw-modal-field">Notes & exclusions<textarea maxLength={2000} rows={2} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Add site-specific instructions or exclusions" /></label>
        <div className="qw-modal-actions"><button className="button button-primary" onClick={() => setCommercialModalOpen(false)}>Done</button></div>
      </div>
    </Modal>}

    {addLineModalOpen && <Modal title="Add to materials" eyebrow="PRODUCT CATALOG" onClose={() => setAddLineModalOpen(false)}>
      <div className="qw-modal-body">
        <label className="qw-modal-field">Active catalog product<select value={selectedCatalogProduct} onChange={event => setSelectedCatalogProduct(event.target.value)}><option value="">Select a catalog product…</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}{product.sku ? ` · ${product.sku}` : ''} — {money(product.sellingPrice)}</option>)}</select></label>
        {addLineError && <p className="qw-inline-error" role="alert">{addLineError}</p>}
        {products.length === 0 && <p className="qw-modal-hint">No active catalog products are available. Recommended standard components remain available in the BOM.</p>}
        <button className="button button-primary qw-modal-wide-button" disabled={!selectedCatalogProduct} onClick={() => void addCatalogProduct()}><Plus size={15} /> Add catalog product</button>
        <div className="qw-modal-divider"><span>OR ADD A SERVICE</span></div>
        <label className="qw-modal-field">Service<select value={serviceType} onChange={event => setServiceType(event.target.value)}><option>Installation</option><option>Transportation</option><option>Annual Maintenance (AMC)</option><option>Site Survey</option><option>Other service</option></select></label>
        <button className="button button-secondary qw-modal-wide-button" onClick={addService}><Plus size={15} /> Add service</button>
        <button className="button button-ghost qw-modal-wide-button" onClick={addCustomLine}><Plus size={15} /> Add custom item</button>
      </div>
    </Modal>}

    {lineDraft && <Modal title="Edit material" eyebrow="BILL OF MATERIALS" onClose={() => setLineDraft(null)}>
      <form className="qw-modal-body" onSubmit={saveLineDraft}>
        <div className="qw-line-edit-product"><span className="qw-section-icon"><Pencil size={16} /></span><div><strong>{lineDraft.productName}</strong><small>{lineDraft.kind === 'product' ? 'Catalog item · price and tax synced from catalog' : 'Custom proposal line'}</small></div></div>
        <div className="qw-modal-grid">
          {lineDraft.kind !== 'product' && <label className="qw-modal-field qw-field-full">Description<input required maxLength={120} value={lineDraft.productName} onChange={event => setLineDraft({ ...lineDraft, productName: event.target.value })} /></label>}
          <label className="qw-modal-field">Quantity<input type="number" required min="0.001" step="0.001" value={lineDraft.quantity} onChange={event => setLineDraft({ ...lineDraft, quantity: Math.max(0.001, Number(event.target.value) || 0.001) })} /></label>
          <label className="qw-modal-field">Unit<input value={lineDraft.unit} onChange={event => setLineDraft({ ...lineDraft, unit: event.target.value })} /></label>
          {lineDraft.kind !== 'product' && <><label className="qw-modal-field">Unit price (₹)<input type="number" min="0" step="0.01" value={lineDraft.unitPrice} onChange={event => setLineDraft({ ...lineDraft, unitPrice: Math.max(0, Number(event.target.value) || 0) })} /></label><label className="qw-modal-field">GST (%)<input type="number" min="0" max="100" step="0.01" value={lineDraft.gstRate} onChange={event => setLineDraft({ ...lineDraft, gstRate: Math.min(100, Math.max(0, Number(event.target.value) || 0)) })} /></label></>}
        </div>
        <div className="qw-edit-line-total"><span>Line total before GST</span><strong>{money(roundMoney(lineDraft.quantity * lineDraft.unitPrice))}</strong></div>
        <div className="qw-modal-actions"><button type="button" className="button button-secondary" onClick={() => setLineDraft(null)}>Cancel</button><button type="submit" className="button button-primary">Save changes</button></div>
      </form>
    </Modal>}

    {previewOpen && <Modal title="Proposal preview" eyebrow="READY FOR REVIEW" onClose={() => setPreviewOpen(false)}>
      <div className="qw-preview-wrap"><QuotationPreview
        number={quotationBeingEdited?.quotationNumber ?? null}
        customer={previewCustomer}
        systemSizeKw={currentKw}
        lines={lines}
        totals={totals}
        notes={notes}
        validityDays={validityDays}
        paymentTerms={paymentTerms}
        deliveryTimeline={deliveryTimeline}
        installationTimeline={installationTimeline}
        warrantyNotes={warrantyNotes}
        assessment={assessment}
        status={quotationBeingEdited?.status ?? 'draft'}
      /></div>
      <div className="qw-modal-actions qw-preview-actions"><button className="button button-secondary" onClick={() => setPreviewOpen(false)}>Keep editing</button><button className="button button-primary" onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>{createMutation.isPending ? 'Saving…' : 'Save quotation'}</button></div>
      {createMutation.error instanceof Error && <p className="qw-error qw-preview-error" role="alert">{createMutation.error.message}</p>}
    </Modal>}
  </div>;
}
