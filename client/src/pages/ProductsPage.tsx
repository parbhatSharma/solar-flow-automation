import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgePercent, Box, Clock3, FileUp, Package, Pencil, Plus, Search, ShieldCheck, ShoppingCart, Trash2, X } from 'lucide-react';
import { Modal } from '../components/Modal';
import { authApi, productsApi, type ProductInput } from '../lib/api';
import type { Notice } from '../App';
import type { Product, ProductCategory, ProductPriceSnapshot } from '../types';
import { ProductImportDialog } from './ProductImportDialog';
import './ProductsPage.css';

type ProductDraft = Omit<ProductInput, 'purchasePrice' | 'sellingPrice' | 'gstRate' | 'warrantyMonths'> & {
  purchasePrice: string;
  sellingPrice: string;
  gstRate: string;
  warrantyMonths: string;
};
type ProductModal = { mode: 'create' } | { mode: 'edit'; product: Product };
const categories: { value: ProductCategory; label: string }[] = [
  { value: 'panel', label: 'Solar panels' },
  { value: 'inverter', label: 'Inverters' },
  { value: 'battery', label: 'Batteries' },
  { value: 'mounting', label: 'Mounting' },
  { value: 'service', label: 'Services' },
  { value: 'other', label: 'Other' }
];
const categoryLabel = (category: ProductCategory) => categories.find(item => item.value === category)?.label ?? 'Other';
const money = (amount: number) => `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const blankDraft: ProductDraft = {
  name: '', sku: '', category: 'panel', manufacturer: '', hsnSac: '', model: '', unit: 'pcs',
  purchasePrice: '', sellingPrice: '', gstRate: '12', warrantyMonths: '0', status: 'active'
};

export function ProductsPage({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'all'>('all');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [productModal, setProductModal] = useState<ProductModal | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);
  const [selection, setSelection] = useState<Record<string, number>>({});
  const authQuery = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me, retry: false });
  const productQueryKey = ['products', authQuery.data?.user.id, authQuery.data?.user.role] as const;
  const productsQuery = useQuery({ queryKey: productQueryKey, queryFn: productsApi.list, enabled: Boolean(authQuery.data?.user.id), retry: false });
  const canManage = true;
  const products = productsQuery.data?.products ?? [];

  const refreshProducts = async () => {
    await queryClient.invalidateQueries({ queryKey: ['products'] });
  };
  const createMutation = useMutation({
    mutationFn: productsApi.create,
    onSuccess: async () => {
      await refreshProducts();
      setProductModal(null);
      notify('Product added to your catalog.');
    }
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ProductInput }) => productsApi.update(id, values),
    onSuccess: async () => {
      await refreshProducts();
      setProductModal(null);
      notify('Product details updated.');
    }
  });
  const deleteMutation = useMutation({
    mutationFn: productsApi.delete,
    onSuccess: async () => {
      await refreshProducts();
      notify('Product deleted.');
    }
  });
  const bulkImportMutation = useMutation({
    mutationFn: ({ mode, rows }: { mode: 'new' | 'upsert'; rows: { rowNumber: number; product: ProductInput }[] }) =>
      productsApi.bulkImport({ mode, products: rows }),
    onSuccess: async () => {
      await refreshProducts();
      notify('Product import processed. Review its summary for the result.');
    }
  });

  const filteredProducts = useMemo(() => products.filter(product => {
    const matchesQuery = `${product.name} ${product.sku} ${product.manufacturer} ${product.model} ${categoryLabel(product.category)}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesQuery && (category === 'all' || product.category === category) && (status === 'all' || product.status === status);
  }), [products, query, category, status]);
  const selectedProducts = products.filter(product => product.status === 'active' && selection[product.id]);
  const selectedTotal = selectedProducts.reduce((total, product) => total + product.sellingPrice * (1 + product.gstRate / 100) * selection[product.id], 0);
  const mutationError = [createMutation.error, updateMutation.error, deleteMutation.error].find(error => error instanceof Error);

  const saveProduct = (draft: ProductDraft) => {
    const values: ProductInput = {
      ...draft,
      purchasePrice: Number(draft.purchasePrice),
      sellingPrice: Number(draft.sellingPrice),
      gstRate: Number(draft.gstRate),
      warrantyMonths: Number(draft.warrantyMonths)
    };
    if (productModal?.mode === 'edit') updateMutation.mutate({ id: productModal.product.id, values });
    else createMutation.mutate(values);
  };
  const addToSelection = (product: Product) => {
    setSelection(current => ({ ...current, [product.id]: (current[product.id] ?? 0) + 1 }));
    notify(`${product.name} added to your quote selection.`, 'success');
  };
  const copySelection = async () => {
    const lines = selectedProducts.map(product => {
      const quantity = selection[product.id];
      const lineTotal = product.sellingPrice * (1 + product.gstRate / 100) * quantity;
      return `${product.name}${product.model ? ` (${product.model})` : ''} | Qty ${quantity} | ${money(product.sellingPrice)} each + ${product.gstRate}% GST | ${money(lineTotal)} incl. GST`;
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      notify('Quote lines copied to clipboard.');
    } catch {
      notify('Could not copy quote lines. Check clipboard permissions and try again.', 'error');
    }
  };

  return <div className="products-page">
    <header className="page-heading products-heading">
      <div><div className="eyebrow page-eyebrow">SOLAR TOOLS · CATALOG</div><h1>Products</h1><p>Manage the components and services you use across solar projects.</p></div>
      {canManage && <div className="products-heading-actions"><button className="button button-secondary products-import-button" onClick={() => { bulkImportMutation.reset(); setImportOpen(true); }}><FileUp size={15} /> Import products</button><button className="button button-primary" onClick={() => { createMutation.reset(); updateMutation.reset(); setProductModal({ mode: 'create' }); }}><Plus size={16} /> Add product</button></div>}
    </header>

    {canManage && <section className="products-stats" aria-label="Product catalog summary">
      <div className="products-stat"><span className="products-stat-icon"><Package size={17} /></span><div><small>Total products</small><strong>{products.length}</strong></div></div>
      <div className="products-stat"><span className="products-stat-icon products-stat-green"><ShieldCheck size={17} /></span><div><small>Active products</small><strong>{products.filter(product => product.status === 'active').length}</strong></div></div>
      <div className="products-stat"><span className="products-stat-icon products-stat-gold"><BadgePercent size={17} /></span><div><small>Categories</small><strong>{new Set(products.map(product => product.category)).size}</strong></div></div>
    </section>}

    <section className="panel products-catalog">
      <div className="products-toolbar">
        <div><h2>Product catalog</h2><p>{canManage ? 'Manage product details, prices and availability.' : 'Active products available to use in your quotes.'}</p></div>
        <div className="products-filters">
          <label className="products-search"><Search size={15} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search products" aria-label="Search products" /></label>
          <select value={category} onChange={event => setCategory(event.target.value as ProductCategory | 'all')} aria-label="Filter by category">
            <option value="all">All categories</option>{categories.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          {canManage && <select value={status} onChange={event => setStatus(event.target.value as typeof status)} aria-label="Filter by status"><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>}
        </div>
      </div>

      {productsQuery.isPending && <div className="products-state">Loading product catalog…</div>}
      {productsQuery.isError && <div className="products-state products-state-error" role="alert">{productsQuery.error instanceof Error ? productsQuery.error.message : 'Could not load products.'}</div>}
      {mutationError && <div className="products-error-banner" role="alert">{mutationError.message}</div>}
      {bulkImportMutation.error instanceof Error && <div className="products-error-banner" role="alert">{bulkImportMutation.error.message}</div>}
      {productsQuery.isSuccess && (filteredProducts.length ? <>
        <div className="products-table-scroll">
          <div className="products-table">
            <div className="products-table-head"><span>PRODUCT</span><span>CATEGORY</span>{canManage && <span>PURCHASE</span>}<span>SELLING PRICE</span><span>GST</span><span>WARRANTY</span><span>STATUS</span><span /></div>
            {filteredProducts.map(product => <div className="products-row" key={product.id}>
              <div className="products-name"><span className={`products-avatar products-avatar-${product.category}`}><Box size={17} /></span><span><b>{product.name}</b><small>{[product.manufacturer, product.model, product.sku && `SKU ${product.sku}`, product.unit].filter(Boolean).join(' · ') || '—'}</small></span></div>
              <span className="products-category">{categoryLabel(product.category)}</span>
              {canManage && <span className="products-price products-purchase">{money(product.purchasePrice ?? 0)}</span>}
              <span className="products-price">{money(product.sellingPrice)}</span>
              <span className="products-gst">{product.gstRate}%</span>
              <span className="products-warranty">{product.warrantyMonths ? `${product.warrantyMonths} mo` : '—'}</span>
              <span><span className={`products-status products-status-${product.status}`}>{product.status}</span></span>
              <div className="products-actions">
                {product.status === 'active' && <button className="products-action-use" onClick={() => addToSelection(product)} aria-label={`Add ${product.name} to quote selection`}><ShoppingCart size={15} /> Use</button>}
                {canManage && <><button className="products-action-icon" onClick={() => setHistoryProduct(product)} aria-label={`View price history for ${product.name}`} title="Price history"><Clock3 size={16} /></button><button className="products-action-icon" onClick={() => { updateMutation.reset(); setProductModal({ mode: 'edit', product }); }} aria-label={`Edit ${product.name}`} title="Edit product"><Pencil size={15} /></button><button className="products-action-icon products-action-delete" onClick={() => { if (window.confirm(`Delete ${product.name} from the catalog? Its price history will also be deleted.`)) deleteMutation.mutate(product.id); }} aria-label={`Delete ${product.name}`} title="Delete product" disabled={deleteMutation.isPending}><Trash2 size={15} /></button></>}
              </div>
            </div>)}
          </div>
        </div>
        <div className="products-list-footer">Showing <b>{filteredProducts.length}</b> of <b>{products.length}</b> products</div>
      </> : <div className="products-empty"><span><Package size={22} /></span><b>{products.length ? 'No matching products' : 'Your catalog is ready'}</b><p>{products.length ? 'Try a different search or filter.' : canManage ? 'Add your first product to start building the catalog.' : 'No active products are available right now.'}</p>{canManage && products.length === 0 && <button className="button button-primary" onClick={() => setProductModal({ mode: 'create' })}><Plus size={15} /> Add product</button>}</div>)}
    </section>

    {selectedProducts.length > 0 && <section className="products-selection panel">
      <div className="products-selection-heading"><span><ShoppingCart size={17} /><b>Quote selection</b><small>{selectedProducts.reduce((count, product) => count + selection[product.id], 0)} items</small></span><button className="products-action-icon" onClick={() => setSelection({})} aria-label="Clear quote selection"><X size={17} /></button></div>
      <div className="products-selection-lines">{selectedProducts.map(product => <div key={product.id} className="products-selection-line"><span><b>{product.name}</b><small>{money(product.sellingPrice)} + {product.gstRate}% GST per unit</small></span><label>Qty<input type="number" min="1" step="1" value={selection[product.id]} onChange={event => { const quantity = Math.max(1, Number(event.target.value) || 1); setSelection(current => ({ ...current, [product.id]: quantity })); }} /></label><strong>{money(product.sellingPrice * (1 + product.gstRate / 100) * selection[product.id])}</strong><button className="products-action-icon products-action-delete" onClick={() => setSelection(current => { const next = { ...current }; delete next[product.id]; return next; })} aria-label={`Remove ${product.name}`}><X size={15} /></button></div>)}</div>
      <div className="products-selection-footer"><span>Estimated total <b>{money(selectedTotal)}</b><small>Includes GST</small></span><button className="button button-primary" onClick={copySelection}>Copy quote lines</button></div>
    </section>}

    {productModal && <ProductEditor
      key={productModal.mode === 'edit' ? productModal.product.id : 'new'}
      product={productModal.mode === 'edit' ? productModal.product : null}
      saving={createMutation.isPending || updateMutation.isPending}
      error={createMutation.error instanceof Error ? createMutation.error.message : updateMutation.error instanceof Error ? updateMutation.error.message : ''}
      onClose={() => { if (!createMutation.isPending && !updateMutation.isPending) setProductModal(null); }}
      onSave={saveProduct}
    />}
    {historyProduct && <PriceHistory product={historyProduct} onClose={() => setHistoryProduct(null)} />}
    {importOpen && <ProductImportDialog
      products={products}
      onClose={() => setImportOpen(false)}
      onImport={(mode, rows) => bulkImportMutation.mutateAsync({ mode, rows })}
    />}
  </div>;
}

function ProductEditor({ product, saving, error, onClose, onSave }: {
  product: Product | null;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (draft: ProductDraft) => void;
}) {
  const [draft, setDraft] = useState<ProductDraft>(product ? {
    name: product.name, sku: product.sku, category: product.category,
    manufacturer: product.manufacturer, hsnSac: product.hsnSac ?? '', model: product.model, unit: product.unit,
    purchasePrice: String(product.purchasePrice ?? 0), sellingPrice: String(product.sellingPrice),
    gstRate: String(product.gstRate), warrantyMonths: String(product.warrantyMonths), status: product.status
  } : blankDraft);
  const update = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft(current => ({ ...current, [key]: value }));
  return <Modal title={product ? 'Edit product' : 'Add product'} eyebrow="PRODUCT CATALOG" onClose={onClose}>
    <form className="products-form" onSubmit={event => { event.preventDefault(); onSave(draft); }}>
      <div className="products-form-grid">
        <label className="products-field products-field-wide">Product name <span>*</span><input autoFocus required maxLength={120} value={draft.name} onChange={event => update('name', event.target.value)} placeholder="e.g. Mono PERC 540W panel" /></label>
        <label className="products-field">Category <span>*</span><select value={draft.category} onChange={event => update('category', event.target.value as ProductCategory)}>{categories.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label className="products-field">SKU<input maxLength={60} value={draft.sku} onChange={event => update('sku', event.target.value)} placeholder="Optional product code" /></label>
        <label className="products-field">Manufacturer<input maxLength={100} value={draft.manufacturer} onChange={event => update('manufacturer', event.target.value)} placeholder="Brand or manufacturer" /></label>
        <label className="products-field">HSN / SAC<input maxLength={30} value={draft.hsnSac ?? ''} onChange={event => update('hsnSac', event.target.value)} placeholder="Optional tax code" /></label>
        <label className="products-field">Model<input maxLength={100} value={draft.model} onChange={event => update('model', event.target.value)} placeholder="Model number" /></label>
        <label className="products-field">Unit <span>*</span><input required maxLength={30} value={draft.unit} onChange={event => update('unit', event.target.value)} placeholder="pcs, set, job…" /></label>
        <label className="products-field">Purchase price (₹) <span>*</span><input type="number" required min="0" step="0.01" value={draft.purchasePrice} onChange={event => update('purchasePrice', event.target.value)} /></label>
        <label className="products-field">Selling price (₹) <span>*</span><input type="number" required min="0" step="0.01" value={draft.sellingPrice} onChange={event => update('sellingPrice', event.target.value)} /></label>
        <label className="products-field">GST (%) <span>*</span><input type="number" required min="0" max="100" step="0.01" value={draft.gstRate} onChange={event => update('gstRate', event.target.value)} /></label>
        <label className="products-field">Warranty (months) <span>*</span><input type="number" required min="0" max="1200" step="1" value={draft.warrantyMonths} onChange={event => update('warrantyMonths', event.target.value)} /></label>
        <label className="products-field">Status<select value={draft.status} onChange={event => update('status', event.target.value as ProductDraft['status'])}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
      </div>
      <p className="products-form-note">Price changes are saved to the product's price history.</p>
      {error && <p className="products-error-banner" role="alert">{error}</p>}
      <div className="products-form-actions"><button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving…' : product ? 'Save changes' : 'Add product'}</button></div>
    </form>
  </Modal>;
}

function PriceHistory({ product, onClose }: { product: Product; onClose: () => void }) {
  const history: ProductPriceSnapshot[] = product.priceHistory ?? [];
  return <Modal title="Price history" eyebrow={product.name} onClose={onClose}>
    <div className="products-history">
      {!history.length && <div className="products-state">No price changes recorded yet.</div>}
      {[...history].reverse().map((entry, index, reversed) => {
        const previous = reversed[index + 1];
        return <article className="products-history-entry" key={`${entry.changedAt}-${index}`}>
          <div className="products-history-date"><Clock3 size={14} /><b>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.changedAt))}</b><span>{entry.changedBy}</span></div>
          <div className="products-history-values"><span><small>Purchase price</small><b>{previous && previous.purchasePrice !== entry.purchasePrice ? `${money(previous.purchasePrice)} → ` : ''}{money(entry.purchasePrice)}</b></span><span><small>Selling price</small><b>{previous && previous.sellingPrice !== entry.sellingPrice ? `${money(previous.sellingPrice)} → ` : ''}{money(entry.sellingPrice)}</b></span><span><small>GST</small><b>{previous && previous.gstRate !== entry.gstRate ? `${previous.gstRate}% → ` : ''}{entry.gstRate}%</b></span></div>
        </article>;
      })}
    </div>
  </Modal>;
}
