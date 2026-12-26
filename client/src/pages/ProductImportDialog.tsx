import { useMemo, useRef, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import writeExcelFile from 'write-excel-file/browser';
import { AlertCircle, ArrowDownToLine, Check, FileSpreadsheet, FileUp, LoaderCircle, RefreshCw, Upload } from 'lucide-react';
import { Modal } from '../components/Modal';
import { productsApi, type ProductInput } from '../lib/api';
import type { Product, ProductCategory } from '../types';
import './ProductImportDialog.css';

type ImportMode = 'new' | 'upsert';
type PreviewStatus = 'new' | 'existing' | 'invalid';
type ImportRow = {
  rowNumber: number;
  product: ProductInput;
  status: PreviewStatus;
  issues: string[];
};
type ImportResponse = Awaited<ReturnType<typeof productsApi.bulkImport>>;
type PreviewFilter = 'all' | PreviewStatus;

const maxFileSize = 10 * 1024 * 1024;
const maxRows = 500;
const columns = [
  { key: 'name', header: 'Product Name', aliases: ['productname', 'name', 'product', 'itemname'] },
  { key: 'category', header: 'Category', aliases: ['category', 'productcategory', 'type'] },
  { key: 'manufacturer', header: 'Brand', aliases: ['brand', 'manufacturer', 'make'] },
  { key: 'model', header: 'Model', aliases: ['model', 'modelnumber'] },
  { key: 'sku', header: 'SKU', aliases: ['sku', 'productsku', 'itemcode', 'productcode'] },
  { key: 'unit', header: 'Unit', aliases: ['unit', 'uom', 'unitofmeasure'] },
  { key: 'purchasePrice', header: 'Purchase Price', aliases: ['purchaseprice', 'costprice', 'buyingprice'] },
  { key: 'sellingPrice', header: 'Selling Price', aliases: ['sellingprice', 'saleprice', 'unitprice'] },
  { key: 'gstRate', header: 'GST %', aliases: ['gst', 'gstpercent', 'gstrate', 'gstpercentage', 'taxrate'] },
  { key: 'hsnSac', header: 'HSN/SAC', aliases: ['hsnsac', 'hsn', 'sac', 'hsnsaccode'] },
  { key: 'warrantyMonths', header: 'Warranty (months)', aliases: ['warranty', 'warrantymonths', 'warrantyinmonths'] },
  { key: 'status', header: 'Status', aliases: ['status', 'productstatus', 'availability'] }
] as const;

const normalizeHeader = (value: unknown) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const normalizeSku = (value: string) => value.trim().toUpperCase();

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const content = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    if (character === '"') {
      if (quoted && content[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && character === ',') {
      row.push(cell);
      cell = '';
    } else if (!quoted && (character === '\n' || character === '\r')) {
      if (character === '\r' && content[index + 1] === '\n') index += 1;
      row.push(cell);
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error('The CSV file contains an unclosed quoted value.');
  row.push(cell);
  if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

function parseCategory(value: unknown): ProductCategory | null {
  const key = normalizeHeader(value);
  const aliases: Record<string, ProductCategory> = {
    panel: 'panel', panels: 'panel', solarpanel: 'panel', solarpanels: 'panel', photovoltaic: 'panel',
    inverter: 'inverter', inverters: 'inverter',
    battery: 'battery', batteries: 'battery', storage: 'battery',
    mounting: 'mounting', structure: 'mounting', mountingstructure: 'mounting', racking: 'mounting',
    service: 'service', services: 'service', installation: 'service',
    other: 'other', miscellaneous: 'other'
  };
  return aliases[key] ?? null;
}

function parseNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Number(value.replace(/[₹$,\s]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function createPreviewRows(data: unknown[][], products: Product[]): { rows: ImportRow[]; missingColumns: string[] } {
  const [headerRow = [], ...dataRows] = data;
  const headerIndexes = new Map<string, number>();
  headerRow.forEach((heading, index) => headerIndexes.set(normalizeHeader(heading), index));
  const columnIndexes = columns.map(column => {
    const index = column.aliases.map(alias => headerIndexes.get(alias)).find(value => value !== undefined);
    return { ...column, index };
  });
  const missingColumns = columnIndexes.filter(column => column.index === undefined && ['name', 'category', 'purchasePrice', 'sellingPrice', 'gstRate'].includes(column.key)).map(column => column.header);

  const productBySku = new Map<string, Product[]>();
  for (const product of products) {
    if (!product.sku.trim()) continue;
    const sku = normalizeSku(product.sku);
    productBySku.set(sku, [...(productBySku.get(sku) ?? []), product]);
  }

  const rows = dataRows.map((cells, index) => ({ cells, rowNumber: index + 2 }))
    .filter(({ cells }) => cells.some(value => String(value ?? '').trim()))
    .map(({ cells, rowNumber }): ImportRow => {
    const valueFor = (key: typeof columns[number]['key']) => {
      const column = columnIndexes.find(item => item.key === key);
      return column?.index === undefined ? '' : cells[column.index] ?? '';
    };
    const hasColumn = (key: typeof columns[number]['key']) => columnIndexes.some(column => column.key === key && column.index !== undefined);
    const issues: string[] = [];
    const name = String(valueFor('name') ?? '').trim();
    if (!name) issues.push('Product name is required.');
    if (name.length > 120) issues.push('Product name must be 120 characters or fewer.');

    const category = parseCategory(valueFor('category'));
    if (!category) issues.push('Category must be Panel, Inverter, Battery, Mounting, Service or Other.');
    const purchasePrice = parseNumber(valueFor('purchasePrice'));
    const sellingPrice = parseNumber(valueFor('sellingPrice'));
    const gstRate = parseNumber(String(valueFor('gstRate') ?? '').replace(/%/g, ''));
    if (purchasePrice === null || purchasePrice < 0) issues.push('Purchase price must be a non-negative number.');
    if (sellingPrice === null || sellingPrice < 0) issues.push('Selling price must be a non-negative number.');
    if (gstRate === null || gstRate < 0 || gstRate > 100) issues.push('GST must be a number from 0 to 100.');

    const sku = String(valueFor('sku') ?? '').trim();
    const existingMatches = sku ? productBySku.get(normalizeSku(sku)) ?? [] : [];
    const existing = existingMatches.length === 1 ? existingMatches[0] : undefined;
    const rawWarranty = valueFor('warrantyMonths');
    const warrantyMonths = !hasColumn('warrantyMonths') && existing
      ? existing.warrantyMonths
      : rawWarranty === '' || rawWarranty === null ? 0 : parseNumber(rawWarranty);
    if (warrantyMonths === null || warrantyMonths < 0 || warrantyMonths > 1200 || !Number.isInteger(warrantyMonths)) {
      issues.push('Warranty must be a whole number from 0 to 1200 months.');
    }

    const rawStatus = String(valueFor('status') ?? '').trim().toLowerCase();
    const status = !hasColumn('status') && existing ? existing.status : rawStatus || 'active';
    if (hasColumn('status') && status !== 'active' && status !== 'inactive') issues.push('Status must be Active or Inactive.');
    if (sku.length > 60) issues.push('SKU must be 60 characters or fewer.');
    const manufacturer = hasColumn('manufacturer') ? String(valueFor('manufacturer') ?? '').trim() : existing?.manufacturer ?? '';
    if (manufacturer.length > 100) issues.push('Brand must be 100 characters or fewer.');
    const model = hasColumn('model') ? String(valueFor('model') ?? '').trim() : existing?.model ?? '';
    if (model.length > 100) issues.push('Model must be 100 characters or fewer.');
    const unit = hasColumn('unit') ? String(valueFor('unit') ?? '').trim() || 'pcs' : existing?.unit || 'pcs';
    if (unit.length > 30) issues.push('Unit must be 30 characters or fewer.');
    const hsnSac = hasColumn('hsnSac') ? String(valueFor('hsnSac') ?? '').trim() : existing?.hsnSac ?? '';
    if (hsnSac.length > 30) issues.push('HSN/SAC must be 30 characters or fewer.');

    const product: ProductInput = {
      name, category: category ?? 'other', manufacturer, model, sku, unit,
      purchasePrice: purchasePrice ?? 0,
      sellingPrice: sellingPrice ?? 0,
      gstRate: gstRate ?? 0,
      warrantyMonths: warrantyMonths ?? 0,
      status: status as ProductInput['status'],
      hsnSac
    };
    if (existingMatches.length > 1) issues.push('This SKU matches multiple products already in the catalog.');
    const result: ImportRow = {
      rowNumber,
      product,
      issues,
      status: issues.length ? 'invalid' : existingMatches.length ? 'existing' : 'new'
    };
    return result;
  });

  const uploadSkuCounts = new Map<string, number>();
  rows.forEach(row => {
    const sku = normalizeSku(row.product.sku);
    if (sku) uploadSkuCounts.set(sku, (uploadSkuCounts.get(sku) ?? 0) + 1);
  });
  rows.forEach(row => {
    const sku = normalizeSku(row.product.sku);
    if (sku && (uploadSkuCounts.get(sku) ?? 0) > 1) {
      if (!row.issues.includes('This SKU appears more than once in the uploaded file.')) row.issues.push('This SKU appears more than once in the uploaded file.');
      row.status = 'invalid';
    }
  });
  return { rows, missingColumns };
}

function downloadCsv(filename: string, rows: string[][]) {
  const content = rows.map(row => row.map(value => `"${value.replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ProductImportDialog({ products, onClose, onImport }: {
  products: Product[];
  onClose: () => void;
  onImport: (mode: ImportMode, rows: { rowNumber: number; product: ProductInput }[]) => Promise<ImportResponse>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [missingColumns, setMissingColumns] = useState<string[]>([]);
  const [mode, setMode] = useState<ImportMode>('new');
  const [filter, setFilter] = useState<PreviewFilter>('all');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportResponse | null>(null);
  const [resultError, setResultError] = useState('');

  const counts = useMemo(() => ({
    new: rows.filter(row => row.status === 'new').length,
    existing: rows.filter(row => row.status === 'existing').length,
    invalid: rows.filter(row => row.status === 'invalid').length
  }), [rows]);
  const visibleRows = rows.filter(row => filter === 'all' || row.status === filter);
  const rowsToProcess = rows.filter(row => row.status !== 'invalid' && (mode === 'upsert' || row.status === 'new' || row.status === 'existing'));
  const canImport = rowsToProcess.some(row => row.status === 'new' || mode === 'upsert') && !importing && !result;

  const downloadTemplate = async () => {
    setError('');
    try {
      const sheetData = [columns.map(column => ({ value: column.header, fontWeight: 'bold' as const, backgroundColor: '#eaf3ec', textColor: '#176b4d' }))];
      const blob = await writeExcelFile(sheetData, { sheet: 'Products', columns: columns.map(() => ({ width: 20 })) }).toBlob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'bhaskron-products-template.xlsx';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Could not create the Excel template. Please try again.');
    }
  };

  const readFile = async (file: File) => {
    setError('');
    setResult(null);
    setResultError('');
    setRows([]);
    setMissingColumns([]);
    setFileName(file.name);
    if (file.size > maxFileSize) {
      setError('The file is larger than 10 MB. Please split it into smaller files and try again.');
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension !== 'xlsx' && extension !== 'csv') {
      setError('Choose an Excel .xlsx or .csv file.');
      return;
    }

    setParsing(true);
    try {
      const data = extension === 'csv'
        ? parseCsv(await file.text())
        : await readSheet(file);
      if (data.length < 2) {
        setError('The file needs a header row and at least one product row.');
        return;
      }
      const nonEmptyRows = data.slice(1).filter(row => row.some(value => String(value ?? '').trim())).length;
      if (nonEmptyRows > maxRows) {
        setError(`The file contains more than ${maxRows} product rows. Split it into smaller imports.`);
        return;
      }
      const preview = createPreviewRows(data as unknown[][], products);
      if (!preview.rows.length) {
        setError('No product rows were found below the column headers.');
        return;
      }
      setRows(preview.rows);
      setMissingColumns(preview.missingColumns);
      setMode('new');
      setFilter('all');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read this file. Check the file format and try again.');
    } finally {
      setParsing(false);
    }
  };

  const startImport = async () => {
    if (!canImport) return;
    setImporting(true);
    setResultError('');
    try {
      const response = await onImport(mode, rowsToProcess.map(row => ({ rowNumber: row.rowNumber, product: row.product })));
      const previewErrors = rows.filter(row => row.status === 'invalid').map(row => ({
        rowNumber: row.rowNumber,
        sku: row.product.sku,
        name: row.product.name,
        status: 'invalid' as const,
        message: row.issues.join(' ')
      }));
      setResult({
        summary: { ...response.summary, invalid: response.summary.invalid + previewErrors.length },
        results: [...response.results, ...previewErrors].sort((left, right) => left.rowNumber - right.rowNumber)
      });
    } catch (cause) {
      setResultError(cause instanceof Error ? cause.message : 'Import failed. Please try again.');
    } finally {
      setImporting(false);
    }
  };

  return <Modal title={result ? 'Import complete' : 'Import products'} eyebrow="PRODUCT CATALOG" onClose={onClose}>
    <div className="product-import">
      {result ? <ImportReport result={result} onClose={onClose} /> : <>
        <div className="product-import-intro"><span><FileSpreadsheet size={18} /></span><div><strong>Bring your catalog in one go</strong><p>Upload up to 500 products. We’ll match columns, validate the rows and show you what will change.</p></div></div>
        <div className="product-import-actions">
          <button className="product-import-template" onClick={() => void downloadTemplate()}><ArrowDownToLine size={14} /> Download Excel template</button>
          <span>Required: Product Name, Category, Purchase Price, Selling Price, GST %</span>
        </div>
        <input ref={inputRef} className="product-import-file-input" type="file" accept=".xlsx,.csv" onChange={event => { const file = event.target.files?.[0]; if (file) void readFile(file); event.currentTarget.value = ''; }} />
        <button className={`product-import-dropzone ${rows.length ? 'has-file' : ''}`} onClick={() => inputRef.current?.click()} disabled={parsing}>
          {parsing ? <LoaderCircle size={22} className="product-import-spinner" /> : rows.length ? <RefreshCw size={20} /> : <FileUp size={22} />}
          <strong>{parsing ? 'Reading your spreadsheet…' : fileName || 'Choose a spreadsheet to upload'}</strong>
          <small>{parsing ? 'Matching your columns and validating product details' : rows.length ? `${rows.length} product rows ready to preview · Choose another file` : 'Excel .xlsx or CSV · Up to 10 MB · 500 rows'}</small>
          {!parsing && <span className="button button-secondary">Browse files</span>}
        </button>
        {error && <p className="product-import-error" role="alert"><AlertCircle size={15} />{error}</p>}
        {rows.length > 0 && <>
          {missingColumns.length > 0 && <p className="product-import-warning" role="status"><AlertCircle size={14} />Required columns not found: {missingColumns.join(', ')}. Matching header names is case-insensitive.</p>}
          <div className="product-import-mode">
            <div><strong>How should we handle matching SKUs?</strong><small>SKU matching is case-insensitive and limited to your workspace.</small></div>
            <div className="product-import-mode-options">
              <button className={mode === 'new' ? 'active' : ''} onClick={() => setMode('new')}>Add new only</button>
              <button className={mode === 'upsert' ? 'active' : ''} onClick={() => setMode('upsert')}>Update existing by SKU</button>
            </div>
          </div>
          <div className="product-import-counts">
            <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}><b>{rows.length}</b><span>All rows</span></button>
            <button className={filter === 'new' ? 'active' : ''} onClick={() => setFilter('new')}><b>{counts.new}</b><span>New</span></button>
            <button className={filter === 'existing' ? 'active' : ''} onClick={() => setFilter('existing')}><b>{counts.existing}</b><span>Existing</span></button>
            <button className={filter === 'invalid' ? 'active' : ''} onClick={() => setFilter('invalid')}><b>{counts.invalid}</b><span>Invalid</span></button>
          </div>
          <div className="product-import-preview-wrap">
            <table className="product-import-preview">
              <thead><tr><th>ROW / PRODUCT</th><th>SKU</th><th>CATEGORY</th><th>PRICE</th><th>RESULT</th></tr></thead>
              <tbody>{visibleRows.map(row => <tr key={row.rowNumber}>
                <td><strong>{row.product.name || 'Unnamed product'}</strong><small>Row {row.rowNumber}{row.issues.length > 0 && <span>{row.issues.join(' ')}</span>}</small></td>
                <td>{row.product.sku || '—'}</td>
                <td>{row.product.category}</td>
                <td><strong>{moneyLabel(row.product.sellingPrice)}</strong></td>
                <td><span className={`product-import-status product-import-status-${row.status}`}>{row.status}</span></td>
              </tr>)}</tbody>
            </table>
          </div>
          {resultError && <p className="product-import-error" role="alert"><AlertCircle size={15} />{resultError}</p>}
        </>}
        <div className="product-import-footer">
          <button className="button button-secondary" onClick={onClose} disabled={importing}>Cancel</button>
          {rows.length > 0 && <button className="button button-primary" onClick={() => void startImport()} disabled={!canImport}>{importing ? <><LoaderCircle size={14} className="product-import-spinner" /> Importing…</> : <><Upload size={14} /> Process {rowsToProcess.length} products</>}</button>}
        </div>
      </>}
    </div>
  </Modal>;
}

function moneyLabel(value: number) {
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function ImportReport({ result, onClose }: { result: ImportResponse; onClose: () => void }) {
  const { summary, results } = result;
  const failures = results.filter(row => row.status === 'invalid' || row.status === 'skipped');
  const reportRows = [
    ['Row', 'Product Name', 'SKU', 'Status', 'Details'],
    ...failures.map(row => [String(row.rowNumber), row.name, row.sku, row.status, row.message ?? ''])
  ];
  return <div className="product-import-report">
    <div className="product-import-report-icon"><Check size={22} /></div>
    <h3>Catalog import processed</h3>
    <p>Your valid products have been processed. Review the summary below or download a report of rows that need attention.</p>
    <div className="product-import-report-stats">
      <div><b>{summary.imported}</b><span>Imported</span></div>
      <div><b>{summary.updated}</b><span>Updated</span></div>
      <div><b>{summary.skipped}</b><span>Skipped</span></div>
      <div><b>{summary.invalid}</b><span>Invalid</span></div>
    </div>
    {failures.length > 0 && <button className="product-import-template product-import-report-download" onClick={() => downloadCsv('bhaskron-import-report.csv', reportRows)}><ArrowDownToLine size={14} /> Download error report ({failures.length})</button>}
    <div className="product-import-footer"><button className="button button-primary" onClick={onClose}>Done</button></div>
  </div>;
}
