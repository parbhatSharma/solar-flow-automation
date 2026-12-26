import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Check, ChevronDown, CircleCheck, Clock3, FilePlus2, MapPin, ReceiptText, Users } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { dashboardApi, type DashboardPeriod, type DashboardQuotation } from '../lib/api';
import type { Notice } from '../App';
import './DashboardPage.css';

const periods: { value: DashboardPeriod; label: string }[] = [
  { value: 'month', label: 'This Month' },
  { value: 'last-month', label: 'Last Month' },
  { value: 'year', label: 'This Year' }
];

const money = (amount: number) => `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export function DashboardPage({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const [period, setPeriod] = useState<DashboardPeriod>('month');
  const navigate = useNavigate();
  const hasToken = Boolean(localStorage.getItem('solarflow_token'));
  const overviewQuery = useQuery({
    queryKey: ['dashboard', period],
    queryFn: () => dashboardApi.overview(period),
    enabled: hasToken,
    retry: false
  });
  const overview = overviewQuery.data;
  const latestQuotation = overview?.recentQuotations[0];

  return <div className="quotation-dashboard">
    <header className="quotation-dashboard-heading">
      <div>
        <span className="quotation-eyebrow">WORKSPACE OVERVIEW</span>
        <h1>Business Overview</h1>
        <p>Live business activity from your BHASKRON workspace.</p>
      </div>
      <button className="quotation-create-button" onClick={() => navigate('/quotations/new')}>
        <FilePlus2 size={17} /> Create quotation
      </button>
    </header>

    {!hasToken && <div className="dashboard-state" role="status">Sign in to see your company’s dashboard data.</div>}
    {overviewQuery.isPending && hasToken && <div className="dashboard-state" role="status">Loading workspace data…</div>}
    {overviewQuery.isError && <div className="dashboard-state dashboard-state-error" role="alert">
      <strong>Dashboard data could not be loaded.</strong>
      <span>{overviewQuery.error instanceof Error ? overviewQuery.error.message : 'Please try again.'}</span>
      <button className="button button-secondary" onClick={() => { notify('Refreshing dashboard data.', 'info'); void overviewQuery.refetch(); }}>Try again</button>
    </div>}

    {overview && <>
      <section className="quotation-summary-card" aria-label="Business summary">
        <SummaryStat label="Total Quotations" value={String(overview.summary.totalQuotations)} hint="All time" icon={<FilePlus2 />} tone="blue" />
        <SummaryStat label="Awaiting Response" value={String(overview.summary.pendingQuotations)} hint="Draft, sent or negotiating" icon={<Clock3 />} tone="amber" />
        <SummaryStat label="Approved Quotations" value={String(overview.summary.approvedQuotations)} hint={`${money(overview.summary.approvedValueInr)} approved`} icon={<CircleCheck />} tone="green" />
        <SummaryStat label="Customers" value={String(overview.summary.customers)} hint={`${overview.summary.invoices} invoices`} icon={<Users />} tone="blue" />
      </section>

      <section className="quotation-trend-card">
        <div className="quotation-card-heading">
          <div>
            <h2>Quotation Trend</h2>
            <p>Quotes created in the selected period</p>
          </div>
          <label className="quotation-period-select">
            <span className="sr-only">Quotation trend period</span>
            <select value={period} onChange={event => setPeriod(event.target.value as DashboardPeriod)}>
              {periods.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
        <div className="quotation-trend-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={overview.trend} margin={{ top: 10, right: 3, bottom: 0, left: 3 }}>
              <defs>
                <linearGradient id="quotationTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4a8cf0" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#4a8cf0" stopOpacity={0.015} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#eef2f8" />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#8b96a7', fontSize: 11 }} dy={8} />
              <Tooltip content={<TrendTooltip />} />
              <Area type="monotone" dataKey="quotations" name="Quotations" stroke="#3e83ec" strokeWidth={2.5} fill="url(#quotationTrendFill)" activeDot={{ r: 4, fill: '#3e83ec', stroke: '#fff', strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="quotation-detail-grid">
        <article className="project-details-card">
          <div className="quotation-card-heading">
            <div><h2>Latest Quotation</h2><p>Most recently created proposal</p></div>
            <button className="quotation-more-button" aria-label="Open quotations" onClick={() => navigate('/quotations')}>···</button>
          </div>
          {latestQuotation ? <LatestQuotation quotation={latestQuotation} navigate={navigate} /> : <div className="dashboard-empty">
            <FilePlus2 size={22} />
            <strong>No quotations yet</strong>
            <span>Your saved quotations will appear here.</span>
            <button className="project-open-link" onClick={() => navigate('/quotations/new')}>Create a quotation <ArrowUpRight size={15} /></button>
          </div>}
        </article>

        <article className="boq-card">
          <div className="quotation-card-heading">
            <div><h2>Bill of Quantities (BOQ)</h2><p>{latestQuotation ? `${latestQuotation.quotationNumber} · ${latestQuotation.customerSnapshot.name}` : 'From your latest quotation'}</p></div>
            {latestQuotation && <span className="boq-tag"><ReceiptText size={13} /> {latestQuotation.systemSizeKw} kW</span>}
          </div>
          {latestQuotation ? <>
            <div className="boq-table-wrap">
              <table className="boq-table">
                <thead><tr><th>#</th><th>Item Description</th><th>Qty</th><th>Rate (₹)</th><th>Amount (₹)</th></tr></thead>
                <tbody>{latestQuotation.items.map((item, index) => <tr key={`${item.productName}-${index}`}><td>{index + 1}</td><td>{item.productName}</td><td>{item.quantity} {item.unit}</td><td>{money(item.unitPrice)}</td><td>{money(item.taxableAmount)}</td></tr>)}</tbody>
                <tfoot><tr><td colSpan={4}>Quotation total (including GST)</td><td>{money(latestQuotation.grandTotal)}</td></tr></tfoot>
              </table>
            </div>
            <div className="boq-footnote"><span><span className="boq-check"><Check size={11} /></span> Status: {latestQuotation.status}</span><button onClick={() => navigate('/quotations')}>Open quotation <ArrowUpRight size={14} /></button></div>
          </> : <div className="dashboard-empty dashboard-empty-boq"><span>Create a quotation to see its live line items and totals here.</span></div>}
        </article>
      </section>
    </>}
  </div>;
}

function SummaryStat({ label, value, hint, icon, tone }: { label: string; value: string; hint: string; icon: React.ReactNode; tone: string }) {
  return <article className="quotation-summary-stat">
    <span className={`summary-stat-icon ${tone}`}>{icon}</span>
    <span className="summary-stat-label">{label}</span>
    <strong>{value}</strong>
    <span className="summary-stat-change">{hint}</span>
  </article>;
}

function LatestQuotation({ quotation, navigate }: { quotation: DashboardQuotation; navigate: ReturnType<typeof useNavigate> }) {
  return <>
    <div className="dashboard-quote-banner"><FilePlus2 size={22} /><span><b>{quotation.quotationNumber}</b><small>{new Date(quotation.createdAt).toLocaleDateString()}</small></span></div>
    <div className="project-title">
      <span className={`project-status quotation-status-${quotation.status}`}><i /> {quotation.status.replaceAll('_', ' ').toUpperCase()}</span>
      <h3>{quotation.customerSnapshot.name}</h3>
      <span className="project-location">{quotation.assessment?.location ? <><MapPin size={13} /> {quotation.assessment.location}</> : 'Customer location not recorded'}</span>
    </div>
    <div className="project-specs">
      <Spec label="Capacity" value={`${quotation.systemSizeKw} kW`} />
      <Spec label="Items" value={quotation.items.length} />
      <Spec label="Quotation value" value={money(quotation.grandTotal)} />
      <Spec label="Approved value" value={quotation.status === 'approved' ? money(quotation.grandTotal) : '—'} />
    </div>
    <button className="project-open-link" onClick={() => navigate('/quotations')}>View quotations <ArrowUpRight size={15} /></button>
  </>;
}

function Spec({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="project-spec"><span>{label}</span><strong>{value}</strong></div>;
}

function TrendTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return <div className="quotation-chart-tooltip"><span>{label}</span><strong>{payload[0].value} quotations</strong></div>;
}
