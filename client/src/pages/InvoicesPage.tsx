import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus, Search, Truck, X } from 'lucide-react';
import { Modal } from '../components/Modal';
import { customersApi, invoicesApi, productsApi, type Invoice, type InvoiceCreateInput, type InvoiceDispatchInput, type InvoiceLineInput } from '../lib/api';
import type { Notice } from '../App';

type DraftLine = InvoiceLineInput;
const blankLine = (): DraftLine => ({ kind: 'goods', description: '', hsnSac: '', quantity: 1, unit: 'pcs', unitPrice: 0, gstRate: 18 });
const blankInvoice = (): Omit<InvoiceCreateInput, 'lines'> => ({
  invoiceNumber: `INV-${new Date().getFullYear()}-${Math.floor(Date.now() / 1000).toString().slice(-6)}`,
  invoiceDate: new Date().toISOString().slice(0, 10),
  customerId: '',
  supplierName: '',
  supplierGstin: '',
  supplierState: '',
  supplierAddress: '',
  recipientGstin: '',
  recipientState: '',
  deliveryAddress: ''
});
const idOf = (invoice: Invoice) => invoice.id ?? invoice._id;
const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
const localDateTime = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const stateOptions = [
  ['01', 'Jammu & Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'], ['05', 'Uttarakhand'], ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'], ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'], ['17', 'Meghalaya'], ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'], ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'], ['24', 'Gujarat'], ['26', 'Dadra & Nagar Haveli and Daman & Diu'], ['27', 'Maharashtra'], ['28', 'Andhra Pradesh (old code)'], ['29', 'Karnataka'], ['30', 'Goa'], ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'], ['35', 'Andaman & Nicobar Islands'], ['36', 'Telangana'], ['37', 'Andhra Pradesh'], ['38', 'Ladakh'], ['97', 'Other Territory']
];

type DispatchDraft = InvoiceDispatchInput & { dispatchDate: string; distanceKm: number };
const dispatchDraft = (invoice: Invoice): DispatchDraft => ({
  challanNumber: invoice.dispatch.challanNumber ?? '',
  dispatchDate: localDateTime(invoice.dispatch.dispatchDate),
  supplierName: invoice.dispatch.supplierName ?? '',
  supplierGstin: invoice.dispatch.supplierGstin ?? '',
  supplierState: invoice.dispatch.supplierState ?? '',
  supplierAddress: invoice.dispatch.supplierAddress ?? '',
  recipientName: invoice.dispatch.recipientName ?? '',
  recipientGstin: invoice.dispatch.recipientGstin ?? '',
  recipientState: invoice.dispatch.recipientState ?? '',
  dispatchAddress: invoice.dispatch.dispatchAddress ?? '',
  deliveryAddress: invoice.dispatch.deliveryAddress ?? '',
  movementReason: invoice.dispatch.movementReason ?? 'supply',
  transportMode: invoice.dispatch.transportMode ?? 'road',
  transporterId: invoice.dispatch.transporterId ?? '',
  vehicleNumber: invoice.dispatch.vehicleNumber ?? '',
  transportDocumentNumber: invoice.dispatch.transportDocumentNumber ?? '',
  distanceKm: invoice.dispatch.distanceKm ?? 0
});

export function InvoicesPage({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const client = useQueryClient();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [invoiceDraft, setInvoiceDraft] = useState(blankInvoice);
  const [lines, setLines] = useState<DraftLine[]>([blankLine()]);
  const [editingDispatch, setEditingDispatch] = useState<Invoice | null>(null);
  const [dispatchValues, setDispatchValues] = useState<DispatchDraft | null>(null);
  const [externalNumber, setExternalNumber] = useState('');
  const [externalValidity, setExternalValidity] = useState('');
  const [externalReference, setExternalReference] = useState('');
  const [lineError, setLineError] = useState('');
  const invoicesQuery = useQuery({ queryKey: ['invoices'], queryFn: invoicesApi.list, retry: false });
  const customersQuery = useQuery({ queryKey: ['customers'], queryFn: customersApi.list, retry: false });
  const productsQuery = useQuery({ queryKey: ['products'], queryFn: productsApi.list, retry: false });
  const invoices = invoicesQuery.data?.invoices ?? [];
  const customers = customersQuery.data?.customers ?? [];
  const products = productsQuery.data?.products ?? [];
  const refresh = () => client.invalidateQueries({ queryKey: ['invoices'] });

  const createMutation = useMutation({
    mutationFn: invoicesApi.create,
    onSuccess: async () => { await refresh(); setCreating(false); notify('Invoice created. Prepare its dispatch to check E-Way Bill requirements.'); },
    onError: error => notify(error instanceof Error ? error.message : 'Could not create invoice.', 'error')
  });
  const dispatchMutation = useMutation({
    mutationFn: ({ id, value }: { id: string; value: InvoiceDispatchInput }) => invoicesApi.updateDispatch(id, value),
    onSuccess: async ({ invoice }) => {
      await refresh();
      setEditingDispatch(invoice);
      setDispatchValues(dispatchDraft(invoice));
      notify('Dispatch details saved and requirements reassessed.');
    },
    onError: error => notify(error instanceof Error ? error.message : 'Could not save dispatch details.', 'error')
  });
  const externalMutation = useMutation({
    mutationFn: ({ id, value }: { id: string; value: { ewayBillNumber: string; validUntil: string; externalReference: string } }) => invoicesApi.recordExternalEWayBill(id, value),
    onSuccess: async ({ invoice, message }) => {
      await refresh();
      setEditingDispatch(invoice);
      setDispatchValues(dispatchDraft(invoice));
      setExternalNumber('');
      setExternalValidity('');
      setExternalReference('');
      notify(message, 'success');
    },
    onError: error => notify(error instanceof Error ? error.message : 'Could not record external E-Way Bill.', 'error')
  });

  const filteredInvoices = useMemo(() => {
    const term = search.trim().toLowerCase();
    return invoices.filter(invoice => !term || `${invoice.invoiceNumber} ${invoice.customerName} ${invoice.dispatch.status}`.toLowerCase().includes(term));
  }, [invoices, search]);
  const openCreate = () => {
    createMutation.reset();
    setInvoiceDraft(blankInvoice());
    setLines([blankLine()]);
    setLineError('');
    setCreating(true);
  };
  const openDispatch = (invoice: Invoice) => {
    dispatchMutation.reset();
    externalMutation.reset();
    setEditingDispatch(invoice);
    setDispatchValues(dispatchDraft(invoice));
    setExternalNumber(invoice.dispatch.ewayBillNumber ?? '');
    setExternalValidity(localDateTime(invoice.dispatch.ewayBillValidUntil));
    setExternalReference(invoice.dispatch.externalReference ?? '');
  };
  const saveInvoice = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validLines = lines.filter(line => line.description.trim() && line.quantity > 0 && line.unitPrice >= 0);
    if (!validLines.length) { setLineError('Add at least one valid invoice line.'); return; }
    setLineError('');
    createMutation.mutate({ ...invoiceDraft, invoiceDate: new Date(`${invoiceDraft.invoiceDate}T00:00:00`).toISOString(), lines: validLines });
  };
  const saveDispatch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingDispatch || !dispatchValues) return;
    dispatchMutation.mutate({ id: idOf(editingDispatch), value: { ...dispatchValues, dispatchDate: dispatchValues.dispatchDate ? new Date(dispatchValues.dispatchDate).toISOString() : null } });
  };
  const recordExternal = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingDispatch || !externalValidity) return;
    externalMutation.mutate({
      id: idOf(editingDispatch),
      value: { ewayBillNumber: externalNumber, validUntil: new Date(externalValidity).toISOString(), externalReference }
    });
  };
  const setLine = (index: number, update: Partial<DraftLine>) => setLines(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, ...update } : line));
  const setDispatch = (update: Partial<DispatchDraft>) => setDispatchValues(current => current ? { ...current, ...update } : current);

  return <div className="invoices-page">
    <header className="page-heading invoices-heading">
      <div><div className="eyebrow page-eyebrow">WORKSPACE · BILLING & DISPATCH</div><h1>Invoices</h1><p>Create invoices, prepare goods dispatches and track E-Way Bill readiness.</p></div>
      <button className="button button-primary" onClick={openCreate}><Plus size={16} /> Create invoice</button>
    </header>
    <section className="panel invoices-panel">
      <div className="invoices-toolbar">
        <div><h2>Invoices & dispatches</h2><p>Only transported goods are screened; service and labour lines are excluded.</p></div>
        <label className="invoices-search"><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search invoices" aria-label="Search invoices" /></label>
      </div>
      {invoicesQuery.isPending && <div className="invoices-state">Loading invoices…</div>}
      {invoicesQuery.isError && <div className="invoices-state invoices-error" role="alert"><strong>Invoices could not be loaded.</strong><span>{invoicesQuery.error instanceof Error ? invoicesQuery.error.message : 'Please try again.'}</span><button className="button button-secondary" onClick={() => void invoicesQuery.refetch()}>Try again</button></div>}
      {invoicesQuery.isSuccess && filteredInvoices.length > 0 && <div className="invoices-table-scroll">
        <table className="invoices-table"><thead><tr><th>INVOICE</th><th>CUSTOMER</th><th>GOODS VALUE</th><th>INVOICE TOTAL</th><th>E-WAY BILL</th><th /></tr></thead>
          <tbody>{filteredInvoices.map(invoice => <tr key={idOf(invoice)}>
            <td><strong>{invoice.invoiceNumber}</strong><small>{new Date(invoice.invoiceDate).toLocaleDateString()}</small></td>
            <td>{invoice.customerName}</td>
            <td>{money(invoice.goodsConsignmentValueInr)}</td>
            <td><strong>{money(invoice.invoiceTotalInr)}</strong></td>
            <td><span className={`eway-status eway-${invoice.dispatch.status.toLowerCase().replaceAll(' ', '-')}`}>{invoice.dispatch.status}</span></td>
            <td><button className="button button-secondary invoices-dispatch-button" onClick={() => openDispatch(invoice)}><Truck size={15} /> Dispatch</button></td>
          </tr>)}</tbody>
        </table>
      </div>}
      {invoicesQuery.isSuccess && filteredInvoices.length === 0 && <div className="invoices-empty"><span className="invoices-empty-icon"><FileText size={22} /></span><strong>{invoices.length ? 'No matching invoices' : 'No invoices yet'}</strong><span>{invoices.length ? 'Try another search.' : 'Create an invoice with goods lines before preparing a dispatch.'}</span></div>}
    </section>

    {creating && <Modal title="Create invoice" eyebrow="INVOICE · GOODS & SERVICES" className="invoice-dialog" onClose={() => setCreating(false)}>
      <form className="invoice-form" onSubmit={saveInvoice}>
        <div className="invoice-form-grid">
          <div className="form-field"><label>Invoice number <span>*</span></label><input required maxLength={40} value={invoiceDraft.invoiceNumber} onChange={event => setInvoiceDraft(value => ({ ...value, invoiceNumber: event.target.value }))} /></div>
          <div className="form-field"><label>Invoice date <span>*</span></label><input required type="date" value={invoiceDraft.invoiceDate} onChange={event => setInvoiceDraft(value => ({ ...value, invoiceDate: event.target.value }))} /></div>
          <div className="form-field invoice-span-two"><label>Customer <span>*</span></label><select required value={invoiceDraft.customerId} onChange={event => {
            const customer = customers.find(item => item.id === event.target.value);
            setInvoiceDraft(value => ({ ...value, customerId: event.target.value, deliveryAddress: customer?.address ?? value.deliveryAddress }));
          }}><option value="">Select a customer</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></div>
        </div>
        {customersQuery.isError && <p className="invoice-inline-error">Customers could not be loaded: {customersQuery.error instanceof Error ? customersQuery.error.message : 'Please retry.'}</p>}
        <div className="invoice-lines-head"><div><h3>Invoice items</h3><span>Product catalogue details are copied into the invoice.</span></div><button type="button" className="button button-secondary" onClick={() => setLines(current => [...current, blankLine()])}><Plus size={14} /> Add line</button></div>
        <div className="invoice-lines">{lines.map((line, index) => <div className="invoice-line" key={index}>
          <div className="invoice-line-main">
            <div className="form-field"><label>Product (optional)</label><select value={line.productId ?? ''} onChange={event => {
              const product = products.find(item => item.id === event.target.value);
              setLine(index, product ? { productId: product.id, description: product.name, hsnSac: product.hsnSac ?? '', kind: product.category === 'service' ? 'service' : 'goods', unit: product.unit || 'pcs', unitPrice: product.sellingPrice, gstRate: product.gstRate } : { productId: undefined });
            }}><option value="">Custom line</option>{products.filter(product => product.status === 'active').map(product => <option key={product.id} value={product.id}>{product.name}{product.category === 'service' ? ' · Service' : ''}</option>)}</select></div>
            <div className="form-field"><label>Description <span>*</span></label><input required value={line.description} onChange={event => setLine(index, { description: event.target.value })} /></div>
            <div className="form-field"><label>Type</label><select value={line.kind} onChange={event => setLine(index, { kind: event.target.value as 'goods' | 'service' })}><option value="goods">Goods (transported)</option><option value="service">Service / labour</option></select></div>
            <div className="form-field"><label>HSN / SAC</label><input value={line.hsnSac} onChange={event => setLine(index, { hsnSac: event.target.value })} /></div>
            <div className="form-field"><label>Qty <span>*</span></label><input required type="number" min="0.001" step="any" value={line.quantity} onChange={event => setLine(index, { quantity: Number(event.target.value) })} /></div>
            <div className="form-field"><label>Unit price (₹) <span>*</span></label><input required type="number" min="0" step="0.01" value={line.unitPrice} onChange={event => setLine(index, { unitPrice: Number(event.target.value) })} /></div>
            <div className="form-field"><label>GST %</label><input type="number" min="0" max="100" step="0.01" value={line.gstRate} onChange={event => setLine(index, { gstRate: Number(event.target.value) })} /></div>
          </div>
          {lines.length > 1 && <button type="button" className="invoice-remove-line" aria-label={`Remove line ${index + 1}`} onClick={() => setLines(current => current.filter((_, lineIndex) => lineIndex !== index))}><X size={16} /></button>}
        </div>)}</div>
        {productsQuery.isError && <p className="invoice-inline-error">Product catalogue could not be loaded; custom invoice lines are still available.</p>}
        {lineError && <p className="invoice-inline-error" role="alert">{lineError}</p>}
        <div className="invoice-form-section"><div className="invoice-lines-head"><div><h3>Supplier & delivery details</h3><span>Used to screen dispatch requirements; fill in the relevant GST and address details.</span></div></div>
          <div className="invoice-form-grid">
            <div className="form-field"><label>Supplier name</label><input value={invoiceDraft.supplierName} onChange={event => setInvoiceDraft(value => ({ ...value, supplierName: event.target.value }))} /></div>
            <div className="form-field"><label>Supplier GSTIN</label><input maxLength={15} value={invoiceDraft.supplierGstin} onChange={event => setInvoiceDraft(value => ({ ...value, supplierGstin: event.target.value.toUpperCase() }))} /></div>
            <div className="form-field"><label>Supplier state / GST code</label><select value={invoiceDraft.supplierState} onChange={event => setInvoiceDraft(value => ({ ...value, supplierState: event.target.value }))}><option value="">Select state</option>{stateOptions.map(([code, state]) => <option key={code} value={code}>{state} ({code})</option>)}</select></div>
            <div className="form-field"><label>Recipient GSTIN</label><input maxLength={15} value={invoiceDraft.recipientGstin} onChange={event => setInvoiceDraft(value => ({ ...value, recipientGstin: event.target.value.toUpperCase() }))} /></div>
            <div className="form-field"><label>Recipient state / GST code</label><select value={invoiceDraft.recipientState} onChange={event => setInvoiceDraft(value => ({ ...value, recipientState: event.target.value }))}><option value="">Select state</option>{stateOptions.map(([code, state]) => <option key={code} value={code}>{state} ({code})</option>)}</select></div>
            <div className="form-field invoice-span-two"><label>Supplier / dispatch address</label><input value={invoiceDraft.supplierAddress} onChange={event => setInvoiceDraft(value => ({ ...value, supplierAddress: event.target.value }))} /></div>
            <div className="form-field invoice-span-two"><label>Delivery address</label><input value={invoiceDraft.deliveryAddress} onChange={event => setInvoiceDraft(value => ({ ...value, deliveryAddress: event.target.value }))} /></div>
          </div>
        </div>
        <div className="invoice-modal-actions"><button type="button" className="button button-secondary" onClick={() => setCreating(false)}>Cancel</button><button className="button button-primary" disabled={createMutation.isPending}>{createMutation.isPending ? 'Creating…' : 'Create invoice'}</button></div>
        {createMutation.isError && <p className="invoice-inline-error" role="alert">{createMutation.error instanceof Error ? createMutation.error.message : 'Could not create invoice.'}</p>}
      </form>
    </Modal>}

    {editingDispatch && dispatchValues && <Modal title={`Dispatch · ${editingDispatch.invoiceNumber}`} eyebrow="GOODS MOVEMENT" className="invoice-dialog" onClose={() => setEditingDispatch(null)}>
      <div className="dispatch-modal-content">
        <div className="dispatch-assessment">
          <div><span>E-Way Bill screening</span><strong>{editingDispatch.dispatch.status}</strong></div>
          <p>Goods consignment value: <b>{money(editingDispatch.goodsConsignmentValueInr)}</b> · Configured screening threshold: {money(editingDispatch.dispatch.screeningThresholdInr)}</p>
          {editingDispatch.dispatch.statusReasons.map(reason => <small key={reason}>{reason}</small>)}
          <small>This is a screening aid, not a legal determination. Confirm current GST rules and applicable exemptions before moving goods.</small>
        </div>
        <form className="invoice-form" onSubmit={saveDispatch}>
          <div className="invoice-lines-head"><div><h3>Invoice / dispatch document</h3><span>Service and labour charges are excluded from goods consignment value.</span></div></div>
          <div className="invoice-form-grid">
            <div className="form-field"><label>Challan number</label><input value={dispatchValues.challanNumber ?? ''} onChange={event => setDispatch({ challanNumber: event.target.value })} /></div>
            <div className="form-field"><label>Dispatch date</label><input type="datetime-local" value={dispatchValues.dispatchDate} onChange={event => setDispatch({ dispatchDate: event.target.value })} /></div>
            <div className="form-field"><label>Movement reason</label><select value={dispatchValues.movementReason} onChange={event => setDispatch({ movementReason: event.target.value as DispatchDraft['movementReason'] })}><option value="supply">Supply</option><option value="other_than_supply">Other than supply</option><option value="job_work">Job work</option><option value="export">Export</option><option value="import">Import</option><option value="sez">SEZ</option><option value="exhibition">Exhibition / fairs</option><option value="other">Other / review required</option></select></div>
            <div className="form-field"><label>Transport mode</label><select value={dispatchValues.transportMode} onChange={event => setDispatch({ transportMode: event.target.value as DispatchDraft['transportMode'] })}><option value="road">Road (motorised)</option><option value="rail">Rail</option><option value="air">Air</option><option value="ship">Ship</option><option value="multimodal">Multimodal</option><option value="non_motorised">Non-motorised conveyance</option></select></div>
            <div className="form-field"><label>Transporter ID / GSTIN</label><input value={dispatchValues.transporterId ?? ''} onChange={event => setDispatch({ transporterId: event.target.value.toUpperCase() })} /></div>
            <div className="form-field"><label>Vehicle number</label><input value={dispatchValues.vehicleNumber ?? ''} onChange={event => setDispatch({ vehicleNumber: event.target.value.toUpperCase() })} /></div>
            <div className="form-field"><label>Transport document number</label><input value={dispatchValues.transportDocumentNumber ?? ''} onChange={event => setDispatch({ transportDocumentNumber: event.target.value })} /></div>
            <div className="form-field"><label>Distance (km)</label><input type="number" min="0" max="4000" step="1" value={dispatchValues.distanceKm} onChange={event => setDispatch({ distanceKm: Number(event.target.value) })} /></div>
            <div className="form-field invoice-span-two"><label>Dispatch-from address</label><input value={dispatchValues.dispatchAddress ?? ''} onChange={event => setDispatch({ dispatchAddress: event.target.value })} /></div>
            <div className="form-field invoice-span-two"><label>Delivery-to address</label><input value={dispatchValues.deliveryAddress ?? ''} onChange={event => setDispatch({ deliveryAddress: event.target.value })} /></div>
          </div>
          <div className="invoice-modal-actions"><button className="button button-primary" disabled={dispatchMutation.isPending}>{dispatchMutation.isPending ? 'Saving…' : 'Save dispatch details'}</button></div>
          {dispatchMutation.isError && <p className="invoice-inline-error">{dispatchMutation.error instanceof Error ? dispatchMutation.error.message : 'Could not save dispatch.'}</p>}
        </form>
        <form className="external-eway-form" onSubmit={recordExternal}>
          <div><h3>Record externally generated E-Way Bill</h3><p>Enter details only after the bill is issued by the authorised government portal or provider. BHASKRON has no authorised generation provider configured.</p></div>
          <div className="invoice-form-grid">
            <div className="form-field"><label>E-Way Bill number <span>*</span></label><input required maxLength={20} value={externalNumber} onChange={event => setExternalNumber(event.target.value)} /></div>
            <div className="form-field"><label>Valid until <span>*</span></label><input required type="datetime-local" value={externalValidity} onChange={event => setExternalValidity(event.target.value)} /></div>
            <div className="form-field invoice-span-two"><label>External portal / provider reference</label><input maxLength={100} value={externalReference} onChange={event => setExternalReference(event.target.value)} /></div>
          </div>
          <div className="invoice-modal-actions"><button className="button button-secondary" disabled={externalMutation.isPending || editingDispatch.goodsConsignmentValueInr <= 0}>{externalMutation.isPending ? 'Recording…' : 'Record external E-Way Bill'}</button></div>
          {externalMutation.isError && <p className="invoice-inline-error" role="alert">{externalMutation.error instanceof Error ? externalMutation.error.message : 'Could not record E-Way Bill.'}</p>}
          {editingDispatch.dispatch.ewayBillRecordedAt && <small className="external-recorded-note">External bill recorded on {new Date(editingDispatch.dispatch.ewayBillRecordedAt).toLocaleString()}.</small>}
        </form>
      </div>
    </Modal>}
  </div>;
}
