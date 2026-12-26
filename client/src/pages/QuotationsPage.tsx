import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Clock, Download, FileText, Pencil, Plus, RefreshCw, Search, ShieldCheck, Sparkles, Trash2, Truck, UserRoundPlus, Wrench } from 'lucide-react';
import {
  Box,
  Button,
  Card,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
  CircularProgress,
  Alert,
  FormHelperText,
  InputAdornment,
} from '@mui/material';
import { Modal } from '../components/Modal';
import { authApi, companyApi, customersApi, productsApi, quotationsApi, type CustomerInput, type QuotationInput } from '../lib/api';
import type { Notice } from '../App';
import type { CompanyProfile, Product, ProductCategory, QuotationAssessment, QuotationLineSnapshot, SavedQuotation, SavedQuotationStatus } from '../types';
import './QuotationsPage.css';

interface AssessmentSeed {
  customerName?: string;
  location?: string;
  systemSizeKw?: number;
  assessment?: QuotationAssessment;
}

type ProductDraftLine = {
  key: string;
  kind: 'product';
  productId: string;
  productName: string;
  sku: string;
  category: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstRate: number;
};

type ServiceDraftLine = {
  key: string;
  kind: 'service';
  productName: string;
  category: 'service' | string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstRate: number;
};

type CustomDraftLine = {
  key: string;
  kind: 'custom';
  productName: string;
  sku: string;
  category: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstRate: number;
};

type DraftLine = ProductDraftLine | ServiceDraftLine | CustomDraftLine;
type DiscountType = 'amount' | 'percentage';

const quotationStatuses: SavedQuotationStatus[] = ['draft', 'sent', 'negotiation', 'approved', 'rejected'];

const categories: Record<ProductCategory, string> = {
  panel: 'Solar panel',
  inverter: 'Inverter',
  battery: 'Battery',
  mounting: 'Structure',
  service: 'Service',
  other: 'Other'
};

const money = (value: number) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const roundMoney = (value: number) => Number(value.toFixed(2));
const makeKey = () => crypto.randomUUID();
const statusLabel = (status: SavedQuotationStatus) => status.charAt(0).toUpperCase() + status.slice(1);
const formatDate = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));

export function QuotationsPage({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const seed = location.state as AssessmentSeed | null;
  const isCreating = location.pathname.endsWith('/new');

  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [search, setSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>(seed?.customerName ? 'new' : 'existing');
  const [seedCustomerMatchChecked, setSeedCustomerMatchChecked] = useState(false);
  const [customerDraft, setCustomerDraft] = useState<CustomerInput>({
    name: seed?.customerName ?? '',
    email: '',
    phone: '',
    address: ''
  });

  const [systemSizeKw, setSystemSizeKw] = useState(seed?.systemSizeKw ? String(seed.systemSizeKw) : '5');
  const [lastBomCapacity, setLastBomCapacity] = useState<number>(seed?.systemSizeKw ?? 5);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const bomInitializedRef = useRef(false);

  const [productToAdd, setProductToAdd] = useState('');
  const [serviceToAdd, setServiceToAdd] = useState<'Installation' | 'Transportation' | 'Annual Maintenance (AMC)' | 'Site Survey' | 'Other service'>('Installation');
  const [addingProduct, setAddingProduct] = useState(false);
  const [addProductError, setAddProductError] = useState('');

  const [discountType, setDiscountType] = useState<DiscountType>('amount');
  const [discountValue, setDiscountValue] = useState(0);

  // Quotation Details
  const [validityDays, setValidityDays] = useState(30);
  const [paymentTerms, setPaymentTerms] = useState('20% advance booking, 70% before dispatch of materials, 10% upon final testing & commissioning');
  const [deliveryTimeline, setDeliveryTimeline] = useState('Within 7–10 working days upon receipt of advance payment');
  const [installationTimeline, setInstallationTimeline] = useState('Within 3–5 working days following material delivery at site');
  const [warrantyNotes, setWarrantyNotes] = useState('25-year solar panel performance warranty, 5-year inverter warranty, 1-year comprehensive installation warranty');
  const [notes, setNotes] = useState('');

  const [savingCustomer, setSavingCustomer] = useState(false);
  const [formError, setFormError] = useState('');
  const [viewingQuote, setViewingQuote] = useState<SavedQuotation | null>(() => {
    const state = location.state as { savedQuotation?: SavedQuotation } | null;
    return state?.savedQuotation ?? null;
  });
  const [pdfPreview, setPdfPreview] = useState<{ quotation: SavedQuotation; profile?: CompanyProfile } | null>(null);

  useEffect(() => {
    const state = location.state as { savedQuotation?: SavedQuotation } | null;
    if (state?.savedQuotation) setViewingQuote(state.savedQuotation);
  }, [location.state]);

  const authQuery = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me, retry: false });
  const userId = authQuery.data?.user.id;
  const customersQuery = useQuery({ queryKey: ['customers', userId], queryFn: customersApi.list, enabled: Boolean(userId), retry: false });
  const productsQuery = useQuery({ queryKey: ['quotation-products', userId], queryFn: productsApi.list, enabled: Boolean(userId), retry: false, refetchOnMount: 'always' });
  const quotationsQuery = useQuery({ queryKey: ['quotations', userId], queryFn: quotationsApi.list, enabled: Boolean(userId) && !isCreating, retry: false });
  const companyProfileQuery = useQuery({ queryKey: ['company-profile', userId], queryFn: companyApi.getProfile, enabled: Boolean(userId), retry: false, staleTime: 60_000 });

  const customers = customersQuery.data?.customers ?? [];
  const products = (productsQuery.data?.products ?? []).filter(product => product.status === 'active');
  const selectedCustomer = customers.find(customer => customer.id === customerId) ?? null;

  // Auto-match seeded customer name to existing customer
  useEffect(() => {
    if (!seed?.customerName || !customersQuery.isSuccess || seedCustomerMatchChecked || customerId) return;
    setSeedCustomerMatchChecked(true);
    const match = customers.find(customer => customer.name.trim().toLowerCase() === seed.customerName!.trim().toLowerCase());
    if (match) {
      setCustomerId(match.id);
      setCustomerMode('existing');
    }
  }, [seed?.customerName, customers, customersQuery.isSuccess, customerId, seedCustomerMatchChecked]);

  // Automated BOM Synthesis on mount or when products load
  useEffect(() => {
    if (!isCreating) return;
    if (bomInitializedRef.current) return;
    if (!productsQuery.isSuccess && productsQuery.isLoading) return;

    const initialKw = Number(systemSizeKw) || 5;
    const initialBom = generateRecommendedBom(initialKw, seed?.assessment?.panelCount, products);
    setLines(initialBom);
    setLastBomCapacity(initialKw);
    bomInitializedRef.current = true;
  }, [isCreating, productsQuery.isSuccess, productsQuery.isLoading, products, systemSizeKw, seed?.assessment?.panelCount]);

  const totals = useMemo(() => calculateTotals(lines, discountType, discountValue), [lines, discountType, discountValue]);

  const quotations = (quotationsQuery.data?.quotations ?? []).filter(quotation =>
    `${quotation.quotationNumber} ${quotation.customerSnapshot.name} ${quotation.status}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const createMutation = useMutation({
    mutationFn: quotationsApi.create,
    onSuccess: async ({ quotation }) => {
      await queryClient.invalidateQueries({ queryKey: ['quotations'] });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      notify(`${quotation.quotationNumber} saved as a draft with locked catalog price snapshots.`);
      navigate('/quotations', { replace: true, state: { savedQuotation: quotation } });
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: SavedQuotationStatus }) => quotationsApi.updateStatus(id, status),
    onSuccess: async ({ quotation }) => {
      await queryClient.invalidateQueries({ queryKey: ['quotations'] });
      setViewingQuote(current => current?.id === quotation.id ? quotation : current);
      notify(`Quotation status updated to ${statusLabel(quotation.status)}.`);
    }
  });

  // Reset form on new quote creation
  useEffect(() => {
    if (!isCreating) return;
    setActiveStep(1);
    setCustomerId('');
    setCustomerMode(seed?.customerName ? 'new' : 'existing');
    setSeedCustomerMatchChecked(false);
    setCustomerDraft({ name: seed?.customerName ?? '', email: '', phone: '', address: '' });
    const initialKw = seed?.systemSizeKw ? String(seed.systemSizeKw) : '5';
    setSystemSizeKw(initialKw);
    setLastBomCapacity(Number(initialKw));
    bomInitializedRef.current = false;
    setProductToAdd('');
    setServiceToAdd('Installation');
    setAddProductError('');
    setDiscountType('amount');
    setDiscountValue(0);
    setValidityDays(30);
    setPaymentTerms('20% advance booking, 70% before dispatch of materials, 10% upon final testing & commissioning');
    setDeliveryTimeline('Within 7–10 working days upon receipt of advance payment');
    setInstallationTimeline('Within 3–5 working days following material delivery at site');
    setWarrantyNotes('25-year solar panel performance warranty, 5-year inverter warranty, 1-year comprehensive installation warranty');
    setNotes('');
    setFormError('');
    setViewingQuote(null);
    createMutation.reset();
  }, [isCreating, location.key]);

  const handleRegenerateBom = (targetKw?: number) => {
    const kw = targetKw ?? (Number(systemSizeKw) || 5);
    const newBom = generateRecommendedBom(kw, seed?.assessment?.panelCount, products);
    setLines(newBom);
    setLastBomCapacity(kw);
    notify(`Regenerated recommended BOM for ${kw} kW system with ${newBom.length} components.`);
  };

  const addProduct = async () => {
    if (!productToAdd) return;
    setAddingProduct(true);
    setAddProductError('');
    try {
      const { product } = await productsApi.getCurrent(productToAdd);
      setLines(current => [...current, {
        key: makeKey(),
        kind: 'product',
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        category: categories[product.category] || 'Other',
        quantity: 1,
        unit: product.unit || 'pcs',
        unitPrice: product.sellingPrice,
        gstRate: product.gstRate
      }]);
      setProductToAdd('');
    } catch (error) {
      setAddProductError(error instanceof Error ? error.message : 'Could not fetch current catalog product price.');
    } finally {
      setAddingProduct(false);
    }
  };

  const addService = () => {
    const isTransport = serviceToAdd === 'Transportation';
    const isInstall = serviceToAdd === 'Installation';
    const isSurvey = serviceToAdd === 'Site Survey';
    const isAmc = serviceToAdd === 'Annual Maintenance (AMC)';
    const kw = Number(systemSizeKw) || 5;

    let defaultPrice = 0;
    let defaultUnit = 'job';

    if (isInstall) {
      defaultPrice = roundMoney(Math.max(12000, kw * 3800));
      defaultUnit = 'job';
    } else if (isTransport) {
      defaultPrice = roundMoney(Math.max(2500, 2000 + kw * 300));
      defaultUnit = 'trip';
    } else if (isSurvey) {
      defaultPrice = 1500;
      defaultUnit = 'visit';
    } else if (isAmc) {
      defaultPrice = roundMoney(Math.max(3000, kw * 600));
      defaultUnit = 'year';
    }

    setLines(current => [...current, {
      key: makeKey(),
      kind: 'service',
      productName: serviceToAdd,
      category: 'service',
      quantity: 1,
      unit: defaultUnit,
      unitPrice: defaultPrice,
      gstRate: 18
    }]);
  };

  const addCustomItem = () => {
    setLines(current => [...current, {
      key: makeKey(),
      kind: 'custom',
      productName: 'Custom Solar Equipment',
      sku: 'CUSTOM-BOS',
      category: 'Other',
      quantity: 1,
      unit: 'nos',
      unitPrice: 1000,
      gstRate: 18
    }]);
  };

  const updateLine = (key: string, updates: Partial<DraftLine>) => setLines(current => current.map(line =>
    line.key === key ? { ...line, ...updates } as DraftLine : line
  ));

  const removeLine = (key: string) => setLines(current => current.filter(line => line.key !== key));

  const saveQuotation = async () => {
    setFormError('');
    if (lines.length === 0) {
      setFormError('Add at least one product or service to the quotation before saving.');
      return;
    }
    if (customerMode === 'new' && !customerDraft.name.trim()) {
      setFormError('Enter customer name before saving.');
      return;
    }
    if (discountValue > (discountType === 'percentage' ? 100 : totals.subtotal)) {
      setFormError(discountType === 'percentage' ? 'Discount cannot exceed 100%.' : 'Discount cannot exceed subtotal.');
      return;
    }

    let selectedId = customerId;
    if (!selectedId && customerMode === 'new') {
      setSavingCustomer(true);
      try {
        const response = await customersApi.create({
          ...customerDraft,
          name: customerDraft.name.trim(),
          email: customerDraft.email.trim(),
          phone: customerDraft.phone.trim(),
          address: customerDraft.address.trim()
        });
        selectedId = response.customer.id;
        setCustomerId(selectedId);
        setCustomerMode('existing');
        await queryClient.invalidateQueries({ queryKey: ['customers'] });
      } catch (error) {
        setSavingCustomer(false);
        setFormError(error instanceof Error ? error.message : 'Could not save the customer record.');
        return;
      }
      setSavingCustomer(false);
    }

    if (!selectedId) {
      setFormError('Select or create a customer before saving.');
      return;
    }

    const payload: QuotationInput = {
      customerId: selectedId,
      systemSizeKw: Number(systemSizeKw),
      items: lines.map(line => {
        if (line.kind === 'product') {
          return { kind: 'product', productId: line.productId, quantity: line.quantity };
        }
        if (line.kind === 'custom') {
          return {
            kind: 'custom',
            productName: line.productName.trim(),
            category: line.category.trim(),
            sku: line.sku?.trim(),
            quantity: line.quantity,
            unit: line.unit.trim(),
            unitPrice: line.unitPrice,
            gstRate: line.gstRate
          };
        }
        return {
          kind: 'service',
          productName: line.productName.trim(),
          category: line.category,
          quantity: line.quantity,
          unit: line.unit.trim(),
          unitPrice: line.unitPrice,
          gstRate: line.gstRate
        };
      }),
      discountType,
      discountValue,
      notes: notes.trim(),
      validityDays,
      paymentTerms: paymentTerms.trim(),
      deliveryTimeline: deliveryTimeline.trim(),
      installationTimeline: installationTimeline.trim(),
      warrantyNotes: warrantyNotes.trim(),
      ...(seed?.assessment ? { assessment: { ...seed.assessment, location: seed.location ?? seed.assessment.location } } : {})
    };

    createMutation.mutate(payload);
  };

  const reviewQuotation = async () => {
    setFormError('');
    const productIds = [...new Set(lines.filter((line): line is ProductDraftLine => line.kind === 'product').map(line => line.productId))];
    if (!productIds.length) {
      setActiveStep(5);
      return;
    }

    try {
      const latestProducts = await Promise.all(productIds.map(async id => (await productsApi.getCurrent(id)).product));
      const currentById = new Map(latestProducts.map(product => [product.id, product]));
      setLines(current => current.map(line => {
        if (line.kind !== 'product') return line;
        const product = currentById.get(line.productId);
        if (!product) return line;
        return {
          ...line,
          productName: product.name,
          sku: product.sku,
          category: categories[product.category] || line.category,
          unit: product.unit || line.unit,
          unitPrice: product.sellingPrice,
          gstRate: product.gstRate
        };
      }));
      setActiveStep(5);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not refresh catalog prices. Try again.');
    }
  };

  if (!isCreating) {
    return <QuotationList
      quotations={quotations}
      allQuotations={quotationsQuery.data?.quotations ?? []}
      isPending={quotationsQuery.isPending}
      error={quotationsQuery.error instanceof Error ? quotationsQuery.error.message : ''}
      search={search}
      onSearch={setSearch}
      onCreate={() => navigate('/quotations/new')}
      onEdit={quotation => navigate(`/quotations/${encodeURIComponent(quotation.id)}/edit`)}
      onView={setViewingQuote}
      onStatusChange={(id, status) => statusMutation.mutate({ id, status })}
      savingStatus={statusMutation.isPending}
      statusError={statusMutation.error instanceof Error ? statusMutation.error.message : ''}
      onPreviewPdf={async quotation => {
        try {
          const profile = companyProfileQuery.data?.profile ?? (await companyProfileQuery.refetch()).data?.profile;
          setPdfPreview({ quotation, profile });
        } catch (error) {
          notify(error instanceof Error ? `Could not prepare quotation PDF: ${error.message}` : 'Could not prepare quotation PDF.', 'error');
        }
      }}
      pdfPreview={pdfPreview}
      onClosePdfPreview={() => setPdfPreview(null)}
      viewingQuote={viewingQuote}
      onCloseQuote={() => { setViewingQuote(null); navigate('/quotations', { replace: true, state: null }); }}
      onStatusSave={(id, status) => statusMutation.mutate({ id, status })}
    />;
  }

  const savePending = savingCustomer || createMutation.isPending;
  const currentKw = Number(systemSizeKw) || 0;
  const hasCapacityChangedFromBom = Math.abs(currentKw - lastBomCapacity) > 0.05;
  const panelItem = lines.find(l => l.category === 'Solar panel' || /panel/i.test(l.productName));

  return <div className="quotation-page">
    <header className="quotation-heading">
      <div>
        <button className="quotation-back" onClick={() => navigate('/quotations')}><ArrowLeft size={15} /> All quotations</button>
        <div className="eyebrow page-eyebrow">SALES · PROPOSAL BUILDER</div>
        <h1>Create quotation</h1>
        <p>Automated solar BOM synthesis with active catalog pricing and price snapshot preservation.</p>
      </div>
      <span className="quotation-draft-tag"><span /> Draft proposal</span>
    </header>

    {seed?.assessment && <section className="quotation-assessment">
      <span className="quotation-assessment-icon"><Check size={17} /></span>
      <div>
        <b>Solar assessment pre-filled</b>
        <p>{seed.customerName || 'Customer'} · {seed.location || seed.assessment.location || 'Site location'} · {Number(seed.systemSizeKw ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 1 })} kW recommended capacity</p>
      </div>
      <div className="quotation-assessment-metric">
        <small>Est. annual savings</small>
        <b>{money(seed.assessment.annualBillSavings ?? 0)}</b>
      </div>
    </section>}

    <div className="quotation-wizard-stepper" aria-label="Quotation wizard steps">
      {[
        { num: 1, label: 'Customer' },
        { num: 2, label: 'Solar system' },
        { num: 3, label: 'Materials' },
        { num: 4, label: 'Pricing' },
        { num: 5, label: 'Preview' }
      ].map(({ num, label }) => (
        <div
          className={`quotation-wizard-step ${activeStep === num ? 'active' : ''} ${activeStep > num ? 'completed' : ''}`}
          key={num}
        >
          <span className="quotation-wizard-step-number">
            {activeStep > num ? <Check size={14} /> : num}
          </span>
          <span className="quotation-wizard-step-label">{label}</span>
        </div>
      ))}
    </div>

    <div className="quotation-wizard-container">
      {/* Step 1: Customer */}
      {activeStep === 1 && (
        <div className="quotation-wizard-panel">
          <section className="panel quotation-section">
            <SectionHeading number="01" title="Customer" description="Select an existing customer from database or create a new contact profile for this quotation." />
            {customersQuery.isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
              </Box>
            ) : customerMode === 'existing' ? (
              <Stack spacing={2}>
                <FormControl fullWidth>
                  <InputLabel>Select customer from database</InputLabel>
                  <Select
                    value={customerId}
                    label="Select customer from database"
                    onChange={event => {
                      const value = event.target.value;
                      setCustomerId(value);
                      if (!value) {
                        setCustomerMode('new');
                        setCustomerDraft(current => ({ ...current, name: seed?.customerName ?? current.name }));
                      }
                    }}
                  >
                    <MenuItem value="">
                      <em>Choose a customer…</em>
                    </MenuItem>
                    {customers.map(customer => (
                      <MenuItem value={customer.id} key={customer.id}>
                        <Stack spacing={0.5}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.name}</Typography>
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            {[customer.email, customer.phone].filter(Boolean).join(' · ') || 'No contact info'}
                          </Typography>
                        </Stack>
                      </MenuItem>
                    ))}
                  </Select>
                  <FormHelperText>Customers are loaded from your database</FormHelperText>
                </FormControl>
                <Button
                  variant="outlined"
                  startIcon={<UserRoundPlus size={16} />}
                  onClick={() => {
                    setCustomerMode('new');
                    setCustomerId('');
                    setCustomerDraft(current => ({ ...current, name: seed?.customerName ?? '' }));
                  }}
                  fullWidth
                >
                  Create new customer
                </Button>
              </Stack>
            ) : (
              <Stack spacing={2}>
                <TextField
                  autoFocus
                  fullWidth
                  label="Customer name *"
                  value={customerDraft.name}
                  onChange={event => setCustomerDraft(current => ({ ...current, name: event.target.value }))}
                  placeholder="e.g. Rajesh Singhania"
                  slotProps={{ htmlInput: { maxLength: 120 } }}
                />
                <TextField
                  fullWidth
                  label="Email"
                  type="email"
                  value={customerDraft.email}
                  onChange={event => setCustomerDraft(current => ({ ...current, email: event.target.value }))}
                  placeholder="name@example.com"
                />
                <TextField
                  fullWidth
                  label="Phone"
                  value={customerDraft.phone}
                  onChange={event => setCustomerDraft(current => ({ ...current, phone: event.target.value }))}
                  placeholder="+91 98765 43210"
                  slotProps={{ htmlInput: { maxLength: 30 } }}
                />
                <TextField
                  fullWidth
                  label="Address"
                  value={customerDraft.address}
                  onChange={event => setCustomerDraft(current => ({ ...current, address: event.target.value }))}
                  placeholder="Plot/Building, City, State"
                  slotProps={{ htmlInput: { maxLength: 500 } }}
                />
                {customers.length > 0 && (
                  <Button
                    variant="outlined"
                    startIcon={<ArrowLeft size={14} />}
                    onClick={() => {
                      setCustomerMode('existing');
                      setCustomerDraft({ name: '', email: '', phone: '', address: '' });
                    }}
                    fullWidth
                  >
                    Choose an existing customer
                  </Button>
                )}
              </Stack>
            )}
            {customersQuery.isError && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {customersQuery.error instanceof Error ? customersQuery.error.message : 'Could not load customers.'}
              </Alert>
            )}
            {customerMode === 'existing' && selectedCustomer && (
              <Card sx={{ mt: 2, p: 2, background: 'linear-gradient(135deg, #2e7d32 0%, #1b5e20 100%)', color: 'white' }}>
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: '50%',
                      background: 'rgba(255,255,255,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 600
                    }}
                  >
                    {selectedCustomer.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()}
                  </Box>
                  <Stack spacing={0.5} sx={{ flex: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{selectedCustomer.name}</Typography>
                    <Typography variant="caption">
                      {[selectedCustomer.email, selectedCustomer.phone, selectedCustomer.address].filter(Boolean).join(' · ') || 'Customer details linked'}
                    </Typography>
                  </Stack>
                  <Check size={20} />
                </Stack>
              </Card>
            )}
          </section>
          <Stack direction="row" spacing={2} sx={{ mt: 3 }}>
            <Button variant="outlined" disabled fullWidth>
              <ArrowLeft size={16} style={{ marginRight: 8 }} /> Back
            </Button>
            <Button variant="contained" fullWidth onClick={() => setActiveStep(2)}>
              Continue <ArrowRight size={16} style={{ marginLeft: 8 }} />
            </Button>
          </Stack>
        </div>
      )}

      {/* Step 2: Solar System */}
      {activeStep === 2 && (
        <div className="quotation-wizard-panel">
          <section className="panel quotation-section">
            <SectionHeading number="02" title="Solar system" description="Recommended capacity pre-filled from assessment. Sizing automatically scales component quantities." />
            <Stack spacing={3}>
              <Stack spacing={1}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Quick select capacity</Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                  {[3, 5, 8, 10, 15, 20].map(size => (
                    <Chip
                      key={size}
                      label={`${size} kW`}
                      onClick={() => setSystemSizeKw(String(size))}
                      color={Number(systemSizeKw) === size ? 'primary' : 'default'}
                      variant={Number(systemSizeKw) === size ? 'filled' : 'outlined'}
                      sx={{ cursor: 'pointer' }}
                    />
                  ))}
                </Stack>
              </Stack>
              <TextField
                fullWidth
                label="System capacity *"
                type="number"
                value={systemSizeKw}
                onChange={event => setSystemSizeKw(event.target.value)}
                slotProps={{
                  htmlInput: { min: 0.1, max: 100000, step: 0.1 },
                  input: {
                  endAdornment: <InputAdornment position="end">kW</InputAdornment>,
                  }
                }}
              />
              {seed?.assessment && (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
                  {[
                    { label: 'Annual generation', value: `${Math.round(seed.assessment.annualGenerationKwh ?? 0).toLocaleString('en-IN')} kWh` },
                    { label: 'Electricity offset', value: `${(seed.assessment.electricityOffsetPercent ?? 0).toFixed(1)}%` },
                    { label: 'Panels estimated', value: `${seed.assessment.panelCount ?? 0} panels` },
                    { label: 'Annual bill savings', value: money(seed.assessment.annualBillSavings ?? 0) }
                  ].map(({ label, value }) => (
                    <Box key={label}>
                      <Paper sx={{ p: 2, background: 'linear-gradient(135deg, #f5f5f5 0%, #eeeeee 100%)' }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                          {label}
                        </Typography>
                        <Typography variant="h6" sx={{ fontWeight: 600, mt: 0.5 }}>
                          {value}
                        </Typography>
                      </Paper>
                    </Box>
                  ))}
                </Box>
              )}
            </Stack>
          </section>
          <Stack direction="row" spacing={2} sx={{ mt: 3 }}>
            <Button variant="outlined" fullWidth onClick={() => setActiveStep(1)}>
              <ArrowLeft size={16} style={{ marginRight: 8 }} /> Back
            </Button>
            <Button variant="contained" fullWidth onClick={() => setActiveStep(3)}>
              Continue <ArrowRight size={16} style={{ marginLeft: 8 }} />
            </Button>
          </Stack>
        </div>
      )}

      {/* Step 3: Materials / BOM */}
      {activeStep === 3 && (
        <div className="quotation-wizard-panel">
          <section className="panel quotation-section quotation-items-section">
            <div className="quotation-bom-header">
              <SectionHeading
                number="03"
                title="Products & services (Bill of Materials)"
                description="Components sized automatically using engineering rules and current Product Catalog pricing."
              />
              <button
                type="button"
                className="button button-secondary quotation-bom-resync-btn"
                onClick={() => handleRegenerateBom()}
                title="Recalculate quantities and rebuild recommended BOM"
              >
                <RefreshCw size={14} /> Regenerate BOM
              </button>
            </div>

            {/* Automated BOM summary banner */}
            <div className="quotation-bom-banner">
              <div className="quotation-bom-banner-icon"><Sparkles size={16} /></div>
              <div className="quotation-bom-banner-content">
                <b>Automated BOM synthesis active for {currentKw} kW system</b>
                <p>
                  Includes solar panels ({panelItem ? `${panelItem.quantity} ${panelItem.unit}` : 'sized by capacity'}), string inverter, mounting structure, DC/AC cabling, DCDB & ACDB protection boxes, chemical earthing kit, installation and transport.
                </p>
              </div>
            </div>

            {/* Prompt if capacity was changed */}
            {hasCapacityChangedFromBom && (
              <div className="quotation-bom-sync-alert">
                <span>System capacity modified to <b>{currentKw} kW</b> (BOM currently matches {lastBomCapacity} kW).</span>
                <button
                  type="button"
                  className="button button-secondary button-sm"
                  onClick={() => handleRegenerateBom(currentKw)}
                >
                  <RefreshCw size={13} /> Update BOM to {currentKw} kW
                </button>
              </div>
            )}

            {/* Add item toolbar */}
            <div className="quotation-add-product">
              <label className="quotation-field">
                <span>Add from product catalog</span>
                <select value={productToAdd} onChange={event => { setProductToAdd(event.target.value); setAddProductError(''); }}>
                  <option value="">Select an active catalog product…</option>
                  {products.map(product => (
                    <option key={product.id} value={product.id}>
                      {product.name}{product.sku ? ` · ${product.sku}` : ''} ({categories[product.category] || product.category}) — {money(product.sellingPrice)}
                    </option>
                  ))}
                </select>
              </label>
              <button className="button button-secondary" disabled={!productToAdd || addingProduct} onClick={addProduct}>
                {addingProduct ? 'Adding…' : <><Plus size={15} /> Add product</>}
              </button>
              <div className="quotation-add-service-control">
                <select value={serviceToAdd} onChange={event => setServiceToAdd(event.target.value as typeof serviceToAdd)} aria-label="Service type">
                  <option>Installation</option>
                  <option>Transportation</option>
                  <option>Annual Maintenance (AMC)</option>
                  <option>Site Survey</option>
                  <option>Other service</option>
                </select>
                <button className="button button-secondary quotation-add-service" onClick={addService}>
                  <Plus size={15} /> Add service
                </button>
              </div>
              <button type="button" className="button button-ghost quotation-custom-line-btn" onClick={addCustomItem} title="Add custom component">
                <Plus size={14} /> Add custom item
              </button>
            </div>

            {productsQuery.isError && <p className="quotation-inline-error" role="alert">{productsQuery.error instanceof Error ? productsQuery.error.message : 'Could not load product catalog.'}</p>}
            {addProductError && <p className="quotation-inline-error" role="alert">{addProductError}</p>}
            {productsQuery.isSuccess && products.length === 0 && (
              <p className="quotation-catalog-note">
                No active products currently in your catalog. Standard solar industry specifications have been synthesized for this BOM.
              </p>
            )}

            {/* Line items table */}
            <div className="quotation-line-table-wrap">
              <table className="quotation-line-table">
                <thead>
                  <tr>
                    <th>Component / Line item</th>
                    <th>Category</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th>Unit price</th>
                    <th>GST</th>
                    <th>Amount</th>
                    <th aria-label="Remove" />
                  </tr>
                </thead>
                <tbody>
                  {lines.map(line => (
                    <tr key={line.key}>
                      <td>
                        {line.kind === 'product' ? (
                          <div className="quotation-product-cell">
                            <b>{line.productName}</b>
                            <small>{line.sku || 'Catalog component'}</small>
                          </div>
                        ) : (
                          <div className="quotation-custom-cell">
                            <input
                              className="quotation-service-name"
                              aria-label="Component name"
                              value={line.productName}
                              onChange={event => updateLine(line.key, { productName: event.target.value })}
                            />
                            {line.kind === 'custom' && line.sku && (
                              <small className="quotation-custom-sku">{line.sku}</small>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="quotation-line-category">{line.category}</span>
                      </td>
                      <td>
                        <input
                          className="quotation-number-input quotation-qty-input"
                          type="number"
                          aria-label={`Quantity for ${line.productName}`}
                          min="0.001"
                          step="0.001"
                          value={line.quantity}
                          onChange={event => updateLine(line.key, { quantity: Math.max(0.001, Number(event.target.value) || 0.001) })}
                        />
                      </td>
                      <td>
                        {line.kind === 'product' ? (
                          line.unit
                        ) : (
                          <input
                            className="quotation-number-input quotation-unit-input"
                            aria-label={`Unit for ${line.productName}`}
                            value={line.unit}
                            onChange={event => updateLine(line.key, { unit: event.target.value })}
                          />
                        )}
                      </td>
                      <td>
                        {line.kind === 'product' ? (
                          <span className="quotation-locked-price" title="Fetched from current active Product Catalog">
                            {money(line.unitPrice)}
                            <small>Catalog</small>
                          </span>
                        ) : (
                          <input
                            className="quotation-number-input quotation-money-input"
                            aria-label={`Unit price for ${line.productName}`}
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.unitPrice}
                            onChange={event => updateLine(line.key, { unitPrice: Math.max(0, Number(event.target.value) || 0) })}
                          />
                        )}
                      </td>
                      <td>
                        {line.kind === 'product' ? (
                          `${line.gstRate}%`
                        ) : (
                          <label className="quotation-gst-input">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              aria-label={`GST for ${line.productName}`}
                              value={line.gstRate}
                              onChange={event => updateLine(line.key, { gstRate: Math.min(100, Math.max(0, Number(event.target.value) || 0)) })}
                            />%
                          </label>
                        )}
                      </td>
                      <td className="quotation-line-amount">{money(roundMoney(line.quantity * line.unitPrice))}</td>
                      <td>
                        <button className="quotation-remove-line" onClick={() => removeLine(line.key)} aria-label={`Remove ${line.productName}`}>
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {lines.length === 0 && (
                <div className="quotation-empty-lines">
                  <span><FileText size={20} /></span>
                  <b>No items in bill of materials</b>
                  <small>Click "Regenerate BOM" to auto-populate recommended components or select items from catalog.</small>
                  <button type="button" className="button button-primary button-sm" style={{ marginTop: '12px' }} onClick={() => handleRegenerateBom()}>
                    <Sparkles size={14} /> Auto-generate recommended BOM
                  </button>
                </div>
              )}
            </div>
            {lines.length > 0 && (
              <div className="quotation-current-prices-note">
                <Check size={13} /> Current catalog prices and specifications will be locked as immutable price snapshots upon save.
              </div>
            )}
          </section>
          <div className="quotation-wizard-nav">
            <button className="button button-secondary" onClick={() => setActiveStep(2)}><ArrowLeft size={15} /> Back</button>
            <button className="button button-primary" onClick={() => setActiveStep(4)}>Continue <ArrowRight size={15} /></button>
          </div>
        </div>
      )}

      {/* Step 4: Pricing */}
      {activeStep === 4 && (
        <div className="quotation-wizard-panel">
          <section className="panel quotation-section">
            <SectionHeading
              number="04"
              title="Pricing, commercial terms & quotation details"
              description="Set quotation validity, payment schedule, delivery commitments, warranty terms and optional discount."
            />

            <div className="quotation-details-grid">
              <div className="quotation-details-block">
                <label className="quotation-field">
                  <span><Clock size={13} /> Quotation validity (days)</span>
                  <div className="quotation-validity-control">
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={validityDays}
                      onChange={event => setValidityDays(Math.max(1, Math.min(365, parseInt(event.target.value, 10) || 30)))}
                    />
                    <div className="quotation-preset-chips">
                      {[15, 30, 45, 60].map(days => (
                        <button
                          type="button"
                          key={days}
                          className={validityDays === days ? 'quotation-chip-active' : ''}
                          onClick={() => setValidityDays(days)}
                        >
                          {days}d
                        </button>
                      ))}
                    </div>
                  </div>
                </label>

                <label className="quotation-field">
                  <span>Payment terms</span>
                  <input
                    value={paymentTerms}
                    onChange={event => setPaymentTerms(event.target.value)}
                    placeholder="e.g. 20% advance booking, 70% before dispatch, 10% on commissioning"
                    maxLength={1000}
                  />
                  <div className="quotation-quick-picks">
                    <button type="button" onClick={() => setPaymentTerms('20% advance booking, 70% before dispatch of materials, 10% upon final testing & commissioning')}>
                      Standard (20/70/10)
                    </button>
                    <button type="button" onClick={() => setPaymentTerms('30% advance on booking, 50% upon material dispatch, 20% on net-metering completion')}>
                      Milestone (30/50/20)
                    </button>
                    <button type="button" onClick={() => setPaymentTerms('100% advance payment prior to material dispatch')}>
                      100% Advance
                    </button>
                  </div>
                </label>
              </div>

              <div className="quotation-details-block">
                <label className="quotation-field">
                  <span><Truck size={13} /> Delivery timeline</span>
                  <input
                    value={deliveryTimeline}
                    onChange={event => setDeliveryTimeline(event.target.value)}
                    placeholder="e.g. Within 7–10 working days upon advance payment"
                    maxLength={500}
                  />
                  <div className="quotation-quick-picks">
                    <button type="button" onClick={() => setDeliveryTimeline('Within 7–10 working days upon receipt of advance payment')}>
                      7–10 days
                    </button>
                    <button type="button" onClick={() => setDeliveryTimeline('Within 3–5 working days upon order confirmation')}>
                      3–5 days
                    </button>
                    <button type="button" onClick={() => setDeliveryTimeline('Within 2–3 weeks depending on site readiness')}>
                      2–3 weeks
                    </button>
                  </div>
                </label>

                <label className="quotation-field">
                  <span><Wrench size={13} /> Installation timeline</span>
                  <input
                    value={installationTimeline}
                    onChange={event => setInstallationTimeline(event.target.value)}
                    placeholder="e.g. Within 3–5 working days following material delivery at site"
                    maxLength={500}
                  />
                  <div className="quotation-quick-picks">
                    <button type="button" onClick={() => setInstallationTimeline('Within 3–5 working days following material delivery at site')}>
                      3–5 days
                    </button>
                    <button type="button" onClick={() => setInstallationTimeline('Within 1–2 days after structural mounting clearance')}>
                      1–2 days
                    </button>
                    <button type="button" onClick={() => setInstallationTimeline('Within 5–7 working days including DISCOM inspection')}>
                      5–7 days
                    </button>
                  </div>
                </label>
              </div>

              <div className="quotation-details-block quotation-details-full">
                <label className="quotation-field">
                  <span><ShieldCheck size={13} /> Warranty notes</span>
                  <input
                    value={warrantyNotes}
                    onChange={event => setWarrantyNotes(event.target.value)}
                    placeholder="e.g. 25-year panel performance, 5-year inverter, 1-year workmanship"
                    maxLength={1000}
                  />
                  <div className="quotation-quick-picks">
                    <button type="button" onClick={() => setWarrantyNotes('25-year solar panel performance warranty, 5-year inverter warranty, 1-year comprehensive installation warranty')}>
                      Standard (25yr Panel / 5yr Inverter / 1yr Workmanship)
                    </button>
                    <button type="button" onClick={() => setWarrantyNotes('25-year linear performance on modules, 10-year extended inverter warranty, 5-year comprehensive O&M package')}>
                      Extended Premium Package
                    </button>
                  </div>
                </label>
              </div>
            </div>

            <label className="quotation-field quotation-notes-field" style={{ marginTop: '16px' }}>
              <span>Additional notes & exclusions</span>
              <textarea
                value={notes}
                onChange={event => setNotes(event.target.value)}
                maxLength={2000}
                placeholder="Add DISCOM net-metering notes, civil work exclusions, or site-specific instructions…"
                rows={3}
              />
            </label>
          </section>
          <div className="quotation-wizard-nav">
            <button className="button button-secondary" onClick={() => setActiveStep(3)}><ArrowLeft size={15} /> Back</button>
            <button className="button button-primary" onClick={() => reviewQuotation()}>Continue <ArrowRight size={15} /></button>
          </div>
        </div>
      )}

      {/* Step 5: Preview */}
      {activeStep === 5 && (
        <div className="quotation-wizard-panel">
          <QuotationPreview
            number={null}
            customer={customerMode === 'new' ? { name: customerDraft.name, email: customerDraft.email, phone: customerDraft.phone, address: customerDraft.address } : selectedCustomer ? { name: selectedCustomer.name, email: selectedCustomer.email, phone: selectedCustomer.phone, address: selectedCustomer.address ?? '' } : null}
            systemSizeKw={Number(systemSizeKw)}
            lines={lines}
            totals={totals}
            notes={notes}
            validityDays={validityDays}
            paymentTerms={paymentTerms}
            deliveryTimeline={deliveryTimeline}
            installationTimeline={installationTimeline}
            warrantyNotes={warrantyNotes}
            assessment={seed?.assessment}
            status="draft"
          />
          {formError && <p className="quotation-summary-error" role="alert">{formError}</p>}
          {createMutation.error instanceof Error && <p className="quotation-summary-error" role="alert">{createMutation.error.message}</p>}
          <div className="quotation-wizard-nav">
            <button className="button button-secondary" onClick={() => setActiveStep(4)} disabled={savePending}>Back</button>
            <button className="button button-primary" onClick={saveQuotation} disabled={savePending || createMutation.isPending}>
              {savePending || createMutation.isPending ? 'Saving quotation…' : 'Save quotation & lock prices'}
            </button>
          </div>
        </div>
      )}
    </div>
  </div>;
}

function QuotationList({
  quotations,
  allQuotations,
  isPending,
  error,
  statusError,
  search,
  onSearch,
  onCreate,
  onEdit,
  onView,
  onStatusChange,
  savingStatus,
  onPreviewPdf,
  pdfPreview,
  onClosePdfPreview,
  viewingQuote,
  onCloseQuote,
  onStatusSave
}: {
  quotations: SavedQuotation[];
  allQuotations: SavedQuotation[];
  isPending: boolean;
  error: string;
  statusError: string;
  search: string;
  onSearch: (value: string) => void;
  onCreate: () => void;
  onEdit: (quotation: SavedQuotation) => void;
  onView: (quotation: SavedQuotation) => void;
  onStatusChange: (id: string, status: SavedQuotationStatus) => void;
  savingStatus: boolean;
  onPreviewPdf: (quotation: SavedQuotation) => void;
  pdfPreview: { quotation: SavedQuotation; profile?: CompanyProfile } | null;
  onClosePdfPreview: () => void;
  viewingQuote: SavedQuotation | null;
  onCloseQuote: () => void;
  onStatusSave: (id: string, status: SavedQuotationStatus) => void;
}) {
  return <div className="quotation-page">
    <header className="page-heading quotation-list-heading">
      <div>
        <div className="eyebrow page-eyebrow">SALES · PROPOSALS</div>
        <h1>Quotations</h1>
        <p>Build professional proposals with current product pricing and immutable saved price snapshots.</p>
      </div>
      <button className="button button-primary" onClick={onCreate}>
        <Plus size={16} /> Create quotation
      </button>
    </header>

    <section className="quotation-list-stats">
      <div>
        <span className="quotation-list-icon"><FileText size={17} /></span>
        <span>
          <small>Total quotations</small>
          <b>{allQuotations.length}</b>
        </span>
      </div>
      <div>
        <span className="quotation-list-icon quotation-list-icon-green"><Check size={17} /></span>
        <span>
          <small>Approved</small>
          <b>{allQuotations.filter(quotation => quotation.status === 'approved').length}</b>
        </span>
      </div>
      <div className="quotation-list-value">
        <small>Quoted pipeline value</small>
        <b>{money(allQuotations.reduce((sum, quotation) => sum + quotation.grandTotal, 0))}</b>
      </div>
    </section>

    <section className="panel quotation-list-panel">
      <div className="quotation-list-toolbar">
        <div>
          <h2>All quotations</h2>
          <p>Saved proposals with immutable price snapshots.</p>
        </div>
        <label className="quotation-list-search">
          <Search size={15} />
          <input value={search} onChange={event => onSearch(event.target.value)} placeholder="Search quotes, customers, or status" />
        </label>
      </div>

      {isPending && <div className="quotation-list-state">Loading quotations…</div>}
      {error && <div className="quotation-list-state quotation-list-error" role="alert">{error}</div>}
      {statusError && <div className="quotation-list-state quotation-list-error" role="alert">{statusError}</div>}

      {!isPending && !error && quotations.length === 0 && (
        <div className="quotation-list-empty">
          <span><FileText size={23} /></span>
          <b>{search ? 'No matching quotations' : 'Your quotation workspace is ready'}</b>
          <p>{search ? 'Try searching with a different quote number or customer name.' : 'Create your first proposal and turn a solar assessment into an automated bill of materials offer.'}</p>
          <button className="button button-primary" onClick={onCreate}>
            <Plus size={15} /> Create quotation
          </button>
        </div>
      )}

      {quotations.length > 0 && <div className="quotation-list-scroll">
        <table className="quotation-list-table">
          <thead>
            <tr>
              <th>QUOTATION</th>
              <th>CUSTOMER</th>
              <th>SYSTEM</th>
              <th>DATE</th>
              <th>GRAND TOTAL</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {quotations.map(quotation => (
              <tr key={quotation.id} onClick={() => onView(quotation)} tabIndex={0} onKeyDown={event => event.key === 'Enter' && onView(quotation)}>
                <td>
                  <b className="quotation-number">{quotation.quotationNumber}</b>
                  <small>{quotation.items.length} line items · {quotation.validityDays ?? 30}d validity</small>
                </td>
                <td>
                  <b>{quotation.customerSnapshot.name}</b>
                  <small>{quotation.customerSnapshot.email || quotation.customerSnapshot.phone || 'Customer'}</small>
                </td>
                <td>{quotation.systemSizeKw.toLocaleString('en-IN', { maximumFractionDigits: 2 })} kW</td>
                <td>{formatDate(quotation.createdAt)}</td>
                <td className="quotation-list-total">{money(quotation.grandTotal)}</td>
                <td onClick={event => event.stopPropagation()}>
                  <select
                    className={`quotation-status-select quotation-status-${quotation.status}`}
                    value={quotation.status}
                    disabled={savingStatus}
                    onChange={event => onStatusChange(quotation.id, event.target.value as SavedQuotationStatus)}
                    aria-label={`Status for ${quotation.quotationNumber}`}
                  >
                    {quotationStatuses.map(status => (
                      <option key={status} value={status}>{statusLabel(status)}</option>
                    ))}
                  </select>
                </td>
                <td onClick={event => event.stopPropagation()}>
                  <div className="quotation-row-actions">
                    <button className="quotation-open-button" aria-label={`Edit ${quotation.quotationNumber}`} title="Edit quotation" onClick={() => onEdit(quotation)}>
                      <Pencil size={14} />
                    </button>
                    <button className="quotation-open-button" aria-label={`Preview and download PDF for ${quotation.quotationNumber}`} title="Preview & download PDF" onClick={() => onPreviewPdf(quotation)}>
                      <Download size={15} />
                    </button>
                    <button className="quotation-open-button" aria-label={`View ${quotation.quotationNumber}`} title="View quotation" onClick={() => onView(quotation)}>
                    <ArrowRight size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
    </section>

    {viewingQuote && <Modal title={viewingQuote.quotationNumber} eyebrow="SAVED QUOTATION" className="quotation-saved-modal" onClose={onCloseQuote}>
      <QuotationPreview
        number={viewingQuote.quotationNumber}
        customer={viewingQuote.customerSnapshot}
        systemSizeKw={viewingQuote.systemSizeKw}
        lines={viewingQuote.items}
        totals={{
          subtotal: viewingQuote.subtotal,
          discount: viewingQuote.discount,
          taxableAmount: viewingQuote.taxableAmount,
          gstAmount: viewingQuote.gstAmount,
          grandTotal: viewingQuote.grandTotal
        }}
        notes={viewingQuote.notes}
        validityDays={viewingQuote.validityDays}
        paymentTerms={viewingQuote.paymentTerms}
        deliveryTimeline={viewingQuote.deliveryTimeline}
        installationTimeline={viewingQuote.installationTimeline}
        warrantyNotes={viewingQuote.warrantyNotes}
        assessment={viewingQuote.assessment}
        status={viewingQuote.status}
        statusError={statusError}
        onStatusChange={status => onStatusSave(viewingQuote.id, status)}
      />
    </Modal>}
    {pdfPreview && <QuotationPdfPreview
      quotation={pdfPreview.quotation}
      profile={pdfPreview.profile}
      onClose={onClosePdfPreview}
    />}
  </div>;
}

function QuotationPdfPreview({ quotation, profile, onClose }: {
  quotation: SavedQuotation;
  profile?: CompanyProfile;
  onClose: () => void;
}) {
  const [pdfUrl, setPdfUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    void import('../lib/quotationPdf').then(({ createQuotationPdf }) => {
      const pdf = createQuotationPdf(quotation, profile);
      objectUrl = URL.createObjectURL(pdf);
      if (active) setPdfUrl(objectUrl);
      else URL.revokeObjectURL(objectUrl);
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Could not generate the PDF preview.');
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [quotation, profile]);

  const filename = `${quotation.quotationNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  return <Modal title="Quotation PDF preview" eyebrow={quotation.quotationNumber} className="quotation-pdf-modal" onClose={onClose}>
    <div className="quotation-pdf-preview-frame">
      {pdfUrl
        ? <iframe src={`${pdfUrl}#toolbar=1&navpanes=0&view=FitH`} title={`PDF preview for ${quotation.quotationNumber}`} />
        : error
          ? <div className="quotation-pdf-preview-error" role="alert">Could not generate the PDF preview: {error}</div>
          : <div className="quotation-pdf-preview-loading" role="status">Preparing your professional PDF preview…</div>}
    </div>
    <div className="quotation-pdf-modal-actions">
      <button type="button" className="button button-secondary" onClick={onClose}>Close preview</button>
      {pdfUrl && <a className="button button-primary" href={pdfUrl} download={filename}><Download size={15} /> Download PDF</a>}
    </div>
  </Modal>;
}

function SectionHeading({ number, title, description }: { number: string; title: string; description: string }) {
  return <div className="quotation-section-heading">
    <span>{number}</span>
    <div>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  </div>;
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return <div className="quotation-summary-row">
    <span>{label}</span>
    <b>{value}</b>
  </div>;
}

export function calculateTotals(lines: DraftLine[], discountType: DiscountType, discountValue: number) {
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + roundMoney(line.quantity * line.unitPrice), 0));
  const rawDiscount = discountType === 'percentage' ? subtotal * discountValue / 100 : discountValue;
  const discount = roundMoney(Math.min(subtotal, Math.max(0, rawDiscount)));
  let remainingDiscount = discount;
  let remainingSubtotal = subtotal;
  const gstAmount = roundMoney(lines.reduce((sum, line, index) => {
    const amount = roundMoney(line.quantity * line.unitPrice);
    const lineDiscount = index === lines.length - 1
      ? remainingDiscount
      : remainingSubtotal === 0 ? 0 : Math.min(amount, remainingDiscount, roundMoney(remainingDiscount * amount / remainingSubtotal));
    remainingDiscount = roundMoney(remainingDiscount - lineDiscount);
    remainingSubtotal = roundMoney(remainingSubtotal - amount);
    return sum + roundMoney((amount - lineDiscount) * line.gstRate / 100);
  }, 0));
  const taxableAmount = roundMoney(subtotal - discount);
  return { subtotal, discount, taxableAmount, gstAmount, grandTotal: roundMoney(taxableAmount + gstAmount) };
}

/**
 * Automated Bill of Materials (BOM) Synthesis Engine
 * Sizing rules:
 * 1. Solar Panels: panelCount from assessment or Math.ceil((kW * 1000) / panelWattage).
 * 2. Inverter: Sized to system kW (matches active catalog inverter or standard on-grid unit).
 * 3. Structure: Scaled to panel count (module units).
 * 4. DC Cable: Scaled to system kW (~12m per kW, min 30m).
 * 5. AC Cable: Scaled to system kW (~5m per kW, min 20m).
 * 6. DCDB: 1 set/box with SPD & fuses.
 * 7. ACDB: 1 set/box with MCB & SPD.
 * 8. Earthing: Chemical electrodes kit scaled by capacity.
 * 9. Installation: Complete mechanical/electrical installation & commissioning service.
 * 10. Transportation: Material safe handling & site delivery service.
 */
export function generateRecommendedBom(
  systemSizeKw: number,
  panelCountSeed: number | undefined,
  catalogProducts: Product[]
): DraftLine[] {
  const kw = Math.max(0.1, Number(systemSizeKw) || 5);
  const activeProducts = catalogProducts.filter(p => p.status === 'active');

  const findCatalog = (category: ProductCategory, keyword?: RegExp): Product | undefined => {
    const list = activeProducts.filter(p => p.category === category);
    if (!keyword) return list[0];
    return list.find(p => keyword.test(`${p.name} ${p.model} ${p.sku}`)) || list[0];
  };

  const findAny = (keyword: RegExp, fallbackCat?: ProductCategory): Product | undefined => {
    const match = activeProducts.find(p => keyword.test(`${p.name} ${p.model} ${p.sku}`));
    if (match) return match;
    if (fallbackCat) return activeProducts.find(p => p.category === fallbackCat);
    return undefined;
  };

  const results: DraftLine[] = [];

  // 1. Solar Panels
  const panelCat = findCatalog('panel');
  let panelWattage = 540;
  if (panelCat) {
    const match = `${panelCat.model} ${panelCat.name} ${panelCat.sku}`.match(/(\d{3})\s*W/i);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (parsed >= 200 && parsed <= 800) panelWattage = parsed;
    }
  }

  const calcPanelQty = panelCountSeed && panelCountSeed > 0
    ? panelCountSeed
    : Math.ceil((kw * 1000) / panelWattage);

  if (panelCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: panelCat.id,
      productName: panelCat.name,
      sku: panelCat.sku,
      category: 'Solar panel',
      quantity: calcPanelQty,
      unit: panelCat.unit || 'nos',
      unitPrice: panelCat.sellingPrice,
      gstRate: panelCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'custom',
      productName: `Mono PERC Solar Panels (${panelWattage}W Half-Cut)`,
      sku: `SP-MONO-${panelWattage}W`,
      category: 'Solar panel',
      quantity: calcPanelQty,
      unit: 'nos',
      unitPrice: 13500,
      gstRate: 12
    });
  }

  // 2. Solar Inverter
  const inverterCat = findCatalog('inverter');
  if (inverterCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: inverterCat.id,
      productName: inverterCat.name,
      sku: inverterCat.sku,
      category: 'Inverter',
      quantity: 1,
      unit: inverterCat.unit || 'set',
      unitPrice: inverterCat.sellingPrice,
      gstRate: inverterCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'custom',
      productName: `${kw} kW Grid-Tied Solar Inverter (Dual MPPT, IP65)`,
      sku: `INV-GRID-${kw}KW`,
      category: 'Inverter',
      quantity: 1,
      unit: 'set',
      unitPrice: roundMoney(Math.max(18000, kw * 7200)),
      gstRate: 12
    });
  }

  // 3. Mounting Structure
  const mountingCat = findCatalog('mounting');
  if (mountingCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: mountingCat.id,
      productName: mountingCat.name,
      sku: mountingCat.sku,
      category: 'Structure',
      quantity: calcPanelQty,
      unit: mountingCat.unit || 'module',
      unitPrice: mountingCat.sellingPrice,
      gstRate: mountingCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'custom',
      productName: 'Hot-Dip Galvanized (HDG) Elevated Module Mounting Structure',
      sku: 'MMS-HDG-MOD',
      category: 'Structure',
      quantity: calcPanelQty,
      unit: 'module',
      unitPrice: 1250,
      gstRate: 18
    });
  }

  // 4. DC Solar Cable
  const dcCableCat = findAny(/dc.*cable|solar.*cable/i);
  const dcCableMeters = Math.max(30, Math.round(kw * 12));
  if (dcCableCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: dcCableCat.id,
      productName: dcCableCat.name,
      sku: dcCableCat.sku,
      category: categories[dcCableCat.category] || 'Other',
      quantity: dcCableMeters,
      unit: dcCableCat.unit || 'm',
      unitPrice: dcCableCat.sellingPrice,
      gstRate: dcCableCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'custom',
      productName: '4 sq.mm UV-Resistant Copper DC Solar Cable (Twin-Core)',
      sku: 'CBL-DC-4SQMM',
      category: 'Other',
      quantity: dcCableMeters,
      unit: 'm',
      unitPrice: 85,
      gstRate: 18
    });
  }

  // 5. AC Grid Cable
  const acCableCat = findAny(/ac.*cable|grid.*cable|armoured/i);
  const acCableMeters = Math.max(20, Math.round(kw * 5));
  if (acCableCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: acCableCat.id,
      productName: acCableCat.name,
      sku: acCableCat.sku,
      category: categories[acCableCat.category] || 'Other',
      quantity: acCableMeters,
      unit: acCableCat.unit || 'm',
      unitPrice: acCableCat.sellingPrice,
      gstRate: acCableCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'custom',
      productName: '4-Core Armoured XLPE Copper AC Grid Cable',
      sku: 'CBL-AC-4C-ARM',
      category: 'Other',
      quantity: acCableMeters,
      unit: 'm',
      unitPrice: 145,
      gstRate: 18
    });
  }

  // 6. DC Distribution Box (DCDB)
  const dcdbCat = findAny(/dcdb|dc.*box/i);
  if (dcdbCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: dcdbCat.id,
      productName: dcdbCat.name,
      sku: dcdbCat.sku,
      category: categories[dcdbCat.category] || 'Other',
      quantity: 1,
      unit: dcdbCat.unit || 'box',
      unitPrice: dcdbCat.sellingPrice,
      gstRate: dcdbCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'custom',
      productName: 'DC Distribution Box (DCDB with 1000V DC Fuses & Type-2 SPD)',
      sku: 'DCDB-SPD-1000V',
      category: 'Other',
      quantity: 1,
      unit: 'box',
      unitPrice: 3800,
      gstRate: 18
    });
  }

  // 7. AC Distribution Box (ACDB)
  const acdbCat = findAny(/acdb|ac.*box/i);
  if (acdbCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: acdbCat.id,
      productName: acdbCat.name,
      sku: acdbCat.sku,
      category: categories[acdbCat.category] || 'Other',
      quantity: 1,
      unit: acdbCat.unit || 'box',
      unitPrice: acdbCat.sellingPrice,
      gstRate: acdbCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'custom',
      productName: 'AC Distribution Box (ACDB with 4-Pole MCB & Class-II SPD)',
      sku: 'ACDB-4P-MCB-SPD',
      category: 'Other',
      quantity: 1,
      unit: 'box',
      unitPrice: 4600,
      gstRate: 18
    });
  }

  // 8. Chemical Earthing & Lightning Protection Kit
  const earthingCat = findAny(/earth|ground|lightning/i);
  const earthingQty = Math.max(2, Math.min(6, Math.ceil(kw / 2.5)));
  if (earthingCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: earthingCat.id,
      productName: earthingCat.name,
      sku: earthingCat.sku,
      category: categories[earthingCat.category] || 'Other',
      quantity: earthingQty,
      unit: earthingCat.unit || 'set',
      unitPrice: earthingCat.sellingPrice,
      gstRate: earthingCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'custom',
      productName: 'Chemical Pipe Earthing Electrode Kit with BFC & Copper Spike',
      sku: 'EARTH-CHEM-BFC',
      category: 'Other',
      quantity: earthingQty,
      unit: 'set',
      unitPrice: 3850,
      gstRate: 18
    });
  }

  // 9. Installation & Commissioning Service
  const installCat = findCatalog('service', /install/i);
  if (installCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: installCat.id,
      productName: installCat.name,
      sku: installCat.sku,
      category: 'Service',
      quantity: 1,
      unit: installCat.unit || 'job',
      unitPrice: installCat.sellingPrice,
      gstRate: installCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'service',
      productName: 'Complete System Installation, Testing & Net-Meter Commissioning',
      category: 'service',
      quantity: 1,
      unit: 'job',
      unitPrice: roundMoney(Math.max(12000, kw * 3800)),
      gstRate: 18
    });
  }

  // 10. Transportation & Logistics Service
  const transportCat = findCatalog('service', /transport|freight|logistic/i);
  if (transportCat) {
    results.push({
      key: makeKey(),
      kind: 'product',
      productId: transportCat.id,
      productName: transportCat.name,
      sku: transportCat.sku,
      category: 'Service',
      quantity: 1,
      unit: transportCat.unit || 'trip',
      unitPrice: transportCat.sellingPrice,
      gstRate: transportCat.gstRate
    });
  } else {
    results.push({
      key: makeKey(),
      kind: 'service',
      productName: 'Freight, Transit Insurance, Safe Handling & Site Delivery',
      category: 'service',
      quantity: 1,
      unit: 'trip',
      unitPrice: roundMoney(Math.max(2500, 2000 + kw * 300)),
      gstRate: 18
    });
  }

  return results;
}

export function QuotationPreview({
  number,
  customer,
  systemSizeKw,
  lines,
  totals,
  notes,
  validityDays,
  paymentTerms,
  deliveryTimeline,
  installationTimeline,
  warrantyNotes,
  assessment,
  status,
  statusError,
  onStatusChange
}: {
  number: string | null;
  customer: { name: string; email: string; phone: string; address: string } | null;
  systemSizeKw: number;
  lines: DraftLine[] | QuotationLineSnapshot[];
  totals: { subtotal: number; discount: number; taxableAmount: number; gstAmount: number; grandTotal: number };
  notes: string;
  validityDays?: number;
  paymentTerms?: string;
  deliveryTimeline?: string;
  installationTimeline?: string;
  warrantyNotes?: string;
  assessment?: QuotationAssessment;
  status: SavedQuotationStatus;
  statusError?: string;
  onStatusChange?: (status: SavedQuotationStatus) => void;
}) {
  const today = new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date());

  return <div className="quotation-preview">
    <div className="quotation-preview-brand">
      <img className="quotation-preview-brand-image" src="/assets/bhaskron-logo.png" alt="BHASKRON" />
      <span>
        <small>Solar engineering proposal</small>
      </span>
      <div className="quotation-preview-doc">
        <small>{number ?? 'Quotation number allocated on save'}</small>
        <b>{today}</b>
      </div>
    </div>

    <div className="quotation-preview-customer">
      <div>
        <small>PREPARED FOR</small>
        <b>{customer?.name || '—'}</b>
        <span>{customer?.email || customer?.phone || 'Customer contact details'}</span>
        {customer?.address && <span>{customer.address}</span>}
      </div>
      <div className="quotation-preview-system">
        <small>SYSTEM CAPACITY</small>
        <b>{systemSizeKw.toLocaleString('en-IN', { maximumFractionDigits: 2 })} kW</b>
        {assessment?.location && <span>{assessment.location}</span>}
      </div>
    </div>

    {/* BOM Table */}
    <div className="quotation-preview-lines">
      <table>
        <thead>
          <tr>
            <th>COMPONENT / SERVICE</th>
            <th>CATEGORY</th>
            <th>QTY</th>
            <th>UNIT PRICE</th>
            <th>GST</th>
            <th>AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => {
            const lineAmount = 'amount' in line ? line.amount : roundMoney(line.quantity * line.unitPrice);
            return (
              <tr key={'key' in line ? line.key : `${line.productName}-${index}`}>
                <td>
                  <b>{line.productName}</b>
                  <small>{'sku' in line && line.sku ? line.sku : line.category}</small>
                </td>
                <td><span className="quotation-line-category">{line.category}</span></td>
                <td>{line.quantity} {line.unit}</td>
                <td>{money(line.unitPrice)}</td>
                <td>{line.gstRate}%</td>
                <td>{money(lineAmount)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>

    {/* Totals & Assessment */}
    <div className="quotation-preview-bottom">
      {assessment && (
        <div className="quotation-preview-assessment">
          <b>Solar assessment performance projection</b>
          <span>{assessment.annualGenerationKwh !== undefined ? `${Math.round(assessment.annualGenerationKwh).toLocaleString('en-IN')} kWh estimated annual solar generation` : ''}</span>
          <span>{assessment.annualBillSavings !== undefined ? `${money(assessment.annualBillSavings)} projected annual electricity savings` : ''}</span>
          {assessment.panelCount !== undefined && <span>{assessment.panelCount} high-efficiency solar panels specified</span>}
        </div>
      )}
      <div className="quotation-preview-totals">
        <SummaryRow label="Subtotal" value={money(totals.subtotal)} />
        {totals.discount > 0 && <SummaryRow label="Discount" value={`− ${money(totals.discount)}`} />}
        <SummaryRow label="Taxable amount" value={money(totals.taxableAmount)} />
        <SummaryRow label="GST total" value={money(totals.gstAmount)} />
        <div className="quotation-grand-total">
          <span>Grand total</span>
          <strong>{money(totals.grandTotal)}</strong>
        </div>
      </div>
    </div>

    {/* Quotation Details & Terms Card */}
    {(validityDays || paymentTerms || deliveryTimeline || installationTimeline || warrantyNotes) && (
      <div className="quotation-preview-terms-card">
        <div className="quotation-preview-terms-heading">
          <b>Quotation Terms & Commercial Details</b>
          {validityDays && (
            <span className="quotation-preview-validity-tag">
              <Clock size={12} /> Valid for {validityDays} days from date of issue
            </span>
          )}
        </div>
        <div className="quotation-preview-terms-grid">
          {paymentTerms && (
            <div>
              <small>Payment terms</small>
              <span>{paymentTerms}</span>
            </div>
          )}
          {deliveryTimeline && (
            <div>
              <small>Delivery timeline</small>
              <span>{deliveryTimeline}</span>
            </div>
          )}
          {installationTimeline && (
            <div>
              <small>Installation timeline</small>
              <span>{installationTimeline}</span>
            </div>
          )}
          {warrantyNotes && (
            <div>
              <small>Warranty coverage</small>
              <span>{warrantyNotes}</span>
            </div>
          )}
        </div>
      </div>
    )}

    {notes && (
      <div className="quotation-preview-notes">
        <b>Additional notes & exclusions</b>
        <p>{notes}</p>
      </div>
    )}

    {statusError && <p className="quotation-summary-error" role="alert">{statusError}</p>}

    <div className="quotation-preview-footer">
      <span>Thank you for choosing solar power. Proposal prepared with BHASKRON.</span>
      {onStatusChange ? (
        <label>
          Status
          <select value={status} onChange={event => onStatusChange(event.target.value as SavedQuotationStatus)}>
            {quotationStatuses.map(value => (
              <option key={value} value={value}>{statusLabel(value)}</option>
            ))}
          </select>
        </label>
      ) : (
        <span>{number ? statusLabel(status) : 'Draft · Will lock price snapshots upon save'}</span>
      )}
    </div>
  </div>;
}
