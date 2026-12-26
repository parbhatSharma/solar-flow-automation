import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowRight, ArrowUpRight, Download, Filter, ImagePlus, Plus, Search, Sparkles, Sun, X } from 'lucide-react';
import { authApi, companyApi } from '../lib/api';
import type { CompanyProfileInput } from '../types';
import './CompanyProfileSettings.css';
import type { ModuleKey } from '../components/navigation';
import { Modal } from '../components/Modal';
import type { Notice } from '../App';
const data: Partial<Record<ModuleKey, { intro: string; action: string; metric: string; metricLabel: string; rows: { title: string; sub: string; status: string; value: string }[] }>> = {
  leads: { intro: "Every great installation starts with a conversation.", action: "Add lead", metric: "248", metricLabel: "Total leads", rows: [{ title: "Sample lead data", sub: "Leads loaded from database", status: "Active", value: "TBD" }, { title: "Add a new lead", sub: "Click action button to get started", status: "Pending", value: "TBD" }] },
  customers: { intro: "Build long-lasting relationships, one rooftop at a time.", action: "Add customer", metric: "186", metricLabel: "Total customers", rows: [{ title: "Customers from database", sub: "Loaded from MongoDB via API", status: "Active", value: "TBD" }, { title: "Create new customer", sub: "Click action button to get started", status: "New", value: "TBD" }] },
  quotations: { intro: "Thoughtful proposals that make going solar simple.", action: "Create quotation", metric: "64", metricLabel: "Active quotations", rows: [{ title: "QT-xxxx · Customer name", sub: "System size · Date created", status: "Sent", value: "₹TBD" }, { title: "Quotations with DB customers", sub: "Navigate to Quotations to manage", status: "Active", value: "View" }] },
  followups: { intro: "A thoughtful follow-up can move everything forward.", action: "Schedule follow-up", metric: "12", metricLabel: "Due this week", rows: [{ title: "Follow-ups from database", sub: "Linked to DB customers", status: "Pending", value: "TBD" }, { title: "Schedule a follow-up", sub: "Click action button to create one", status: "New", value: "TBD" }] },
  surveys: { intro: "Turn rooftop potential into a plan your team can build.", action: "Schedule survey", metric: "18", metricLabel: "Surveys this month", rows: [{ title: "Survey data", sub: "Linked to customer records", status: "Scheduled", value: "TBD" }, { title: "Schedule new survey", sub: "Click action button to proceed", status: "New", value: "TBD" }] },
  projects: { intro: "From approved proposal to clean energy on the roof.", action: "New project", metric: "31", metricLabel: "Active projects", rows: [{ title: "Project data", sub: "Associated with customers", status: "Active", value: "0%" }, { title: "Create new project", sub: "Click action button to begin", status: "New", value: "TBD" }] },
  inventory: { intro: "Keep the right components ready for every installation.", action: "Add item", metric: "142", metricLabel: "Stocked products", rows: [{ title: "Mono PERC 540W panel", sub: "Adani Solar · AS-540M", status: "In stock", value: "86 units" }, { title: "String inverter 5kW", sub: "Sungrow · SG5.0RS", status: "Low stock", value: "4 units" }, { title: "Lithium battery 5kWh", sub: "Livguard · LFP-5000", status: "In stock", value: "12 units" }] },
  invoices: { intro: "Keep cash flow clear from install day to final payment.", action: "Create invoice", metric: "₹8.2L", metricLabel: "Outstanding", rows: [{ title: "INV-2026-041", sub: "Due Oct 18, 2026", status: "Sent", value: "₹1,73,755" }, { title: "INV-2026-040", sub: "Due Oct 12, 2026", status: "Overdue", value: "₹96,400" }, { title: "INV-2026-039", sub: "Paid Oct 4, 2026", status: "Paid", value: "₹2,86,000" }] },
  payments: { intro: "Every payment brings a project closer to complete.", action: "Record payment", metric: "₹12.6L", metricLabel: "Collected this month", rows: [{ title: "Payment record 1", sub: "UPI · Oct 7, 2026", status: "Received", value: "₹1,73,755" }, { title: "Payment record 2", sub: "Bank transfer · Oct 4, 2026", status: "Received", value: "₹2,86,000" }, { title: "Payment record 3", sub: "UPI · Oct 3, 2026", status: "Received", value: "₹1,12,500" }] },
  reports: { intro: "A clearer view of the business you are building.", action: "Export report", metric: "₹18.4L", metricLabel: "Revenue this month", rows: [{ title: "Sales performance", sub: "Revenue, conversion & lead sources", status: "Updated today", value: "Open report" }, { title: "Project delivery", sub: "Milestones, timeline & capacity", status: "Updated today", value: "Open report" }, { title: "Inventory health", sub: "Stock levels & reorder signals", status: "Updated Oct 7", value: "Open report" }] },
  products: { intro: "The components and services behind every great system.", action: "Add product", metric: "142", metricLabel: "Active products", rows: [{ title: "Mono PERC 540W panel", sub: "Adani Solar · AS-540M", status: "Active", value: "₹18,900" }, { title: "String inverter 5kW", sub: "Sungrow · SG5.0RS", status: "Active", value: "₹62,500" }, { title: "Lithium battery 5kWh", sub: "Livguard · LFP-5000", status: "Active", value: "₹1,18,000" }] }
};
export function ModulePage({ moduleKey, title, notify }: { moduleKey: ModuleKey; title: string; notify: (message: string, kind?: Notice['kind']) => void }) {
  const [query, setQuery] = useState(''); const [modalOpen, setModalOpen] = useState(false);
  const navigate = useNavigate();
  const page = data[moduleKey];
  const settings = moduleKey === 'settings';
  if (settings) return <SettingsPage notify={notify} />;
  const rows = (page?.rows ?? []).filter(r => `${r.title} ${r.sub} ${r.status}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="module-page"><div className="page-heading module-heading"><div><div className="eyebrow page-eyebrow">YOUR BUSINESS · {title.toUpperCase()}</div><h1>{title}</h1><p>{page?.intro}</p></div><div className="heading-actions">{moduleKey === 'quotations' && <button className="button button-secondary" onClick={() => navigate('/sizing')}><Sun size={16} /> Solar system sizing</button>}{moduleKey === 'reports' && <button className="button button-secondary" onClick={() => notify('Your report export is being prepared.', 'info')}><Download size={16} /> Export</button>}<button className="button button-primary" onClick={() => moduleKey === 'reports' ? notify('Your report is ready.', 'success') : setModalOpen(true)}><Plus size={16} /> {page?.action}</button></div></div><section className="module-stats"><div className="module-stat-card"><span>{page?.metricLabel}</span><div><strong>{page?.metric}</strong><span className="delta-positive"><ArrowUpRight size={13} /> 12.5%</span></div><small>Compared with last month</small></div><div className="module-stat-card"><span>Needs attention</span><div><strong>{moduleKey === 'inventory' ? '4' : '12'}</strong><span className="delta-warning"><ArrowDown size={13} /> 3 new</span></div><small>Across your workspace</small></div><div className="module-stat-card module-stat-message"><span className="module-message-icon"><Sparkles size={16} /></span><div><b>Keep your workflow moving</b></div><small>Everything connected, from first conversation to final payment.</small></div></section><section className="panel module-list-panel"><div className="module-toolbar"><div><h2>{moduleKey === 'reports' ? 'Your reports' : `All ${title.toLowerCase()}`}</h2><p>Updated a few minutes ago</p></div><div className="module-tools"><label className="module-search"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder={`Search ${title.toLowerCase()}`} /></label><button className="button button-filter" onClick={() => notify('Filters are ready to configure.', 'info')}><Filter size={15} /> Filter</button><button className="button button-filter" onClick={() => notify('Sorted by latest activity.', 'info')}>Latest <ArrowDown size={13} /></button></div></div><div className="module-table-header"><span>NAME</span><span>DETAILS</span><span>STATUS</span><span>VALUE</span><span /></div>{rows.length ? rows.map((row, i) => <button key={row.title} className="module-row" onClick={() => notify(`${row.title} selected.`, 'info')}><span className="module-row-name"><span className={`module-row-icon row-color-${i % 4}`}>{row.title.split(/\s|·/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase()}</span><b>{row.title}</b></span><span className="module-row-detail">{row.sub}</span><span><span className={`status-pill status-${row.status.toLowerCase().replaceAll(' ', '-')}`}><i />{row.status}</span></span><span className="module-row-value">{row.value}</span><ArrowRight size={15} className="module-row-arrow" /></button>) : <div className="empty-state"><span className="empty-icon"><Search size={22} /></span><b>No matching records</b><span>Try another search or clear your filters.</span><button className="text-link" onClick={() => setQuery('')}>Clear search <ArrowRight size={14} /></button></div>}<div className="module-list-footer">Showing <b>{rows.length} of {rows.length === 3 ? '248' : rows.length}</b> records <button onClick={() => notify('You are all caught up.', 'info')}>Next page <ArrowRight size={14} /></button></div></section>{modalOpen && <Modal title={page?.action ?? `Add ${title.toLowerCase()}`} eyebrow="BHASKRON WORKSPACE" onClose={() => setModalOpen(false)}><form className="modal-form" onSubmit={e => { e.preventDefault(); setModalOpen(false); notify(`${title.slice(0, -1)} saved successfully.`); }}><div className="form-field"><label>Name <span>*</span></label><input autoFocus required placeholder="Enter a name" /></div><div className="form-field"><label>Email</label><input type="email" placeholder="name@company.com" /></div><div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModalOpen(false)}>Cancel</button><button className="button button-primary"><Plus size={15} /> Save</button></div></form></Modal>}</div>;
}
function SettingsPage({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const [tab, setTab] = useState('Profile');
  return <div className="module-page settings-page"><div className="page-heading"><div><div className="eyebrow page-eyebrow">WORKSPACE · PREFERENCES</div><h1>Settings</h1><p>Make BHASKRON work the way your team does.</p></div></div><div className="settings-layout"><aside className="panel settings-tabs">{['Profile', 'Company', 'Team & access', 'Notifications', 'Integrations'].map(x => <button key={x} className={tab === x ? 'settings-tab active-settings-tab' : 'settings-tab'} onClick={() => setTab(x)}>{x}<ArrowRight size={14} /></button>)}</aside>{tab === 'Company' ? <CompanyProfileSettings notify={notify} /> : <section className="panel settings-form"><div className="settings-form-head"><h2>{tab} settings</h2><p>Manage your {tab.toLowerCase()} information and preferences.</p></div><div className="settings-avatar-row"><span className="avatar avatar-dark avatar-large">PM</span><span><b>Prabhat Modgil</b><small>Workspace owner</small></span><button className="button button-secondary" onClick={() => notify('Choose an image to upload.', 'info')}>Change photo</button></div><div className="settings-fields"><div className="form-field"><label>Full name</label><input defaultValue="Prabhat Modgil" /></div><div className="form-field"><label>Work email</label><input defaultValue="prabhat@ateliersolar.in" /></div><div className="form-field"><label>Company name</label><input defaultValue="Atelier Solar" /></div><div className="form-field"><label>Timezone</label><select defaultValue="Asia/Kolkata"><option value="Asia/Kolkata">India Standard Time (UTC+5:30)</option><option value="UTC">UTC</option></select></div></div><div className="settings-bottom"><span>Your profile is visible to workspace members.</span><button className="button button-primary" onClick={() => notify('Your settings have been saved.')}>Save changes</button></div></section>}</div></div>;
}

const emptyCompanyProfile: CompanyProfileInput = { name: '', gstin: '', address: '', mobile: '', email: '', website: '', pan: '', contactName: '', logo: null, bankName: '', bankAccountName: '', bankAccountNumber: '', bankIfsc: '', bankBranch: '', upiId: '', authorizedSignatory: '' };
const companyProfileQueryKey = ['company-profile'];
const maxLogoBytes = 300 * 1024;
const maxLogoSourceBytes = 10 * 1024 * 1024;

function CompanyProfileSettings({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const queryClient = useQueryClient();
  const userQuery = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me, retry: false });
  const profileQueryKey = [...companyProfileQueryKey, userQuery.data?.user.id];
  const profileQuery = useQuery({ queryKey: profileQueryKey, queryFn: companyApi.getProfile, enabled: Boolean(userQuery.data?.user.id), retry: false });
  const [form, setForm] = useState<CompanyProfileInput>(emptyCompanyProfile);
  const [logoError, setLogoError] = useState('');
  const [processingLogo, setProcessingLogo] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);
  const profile = profileQuery.data?.profile;
  useEffect(() => {
    if (profile) {
      const { id: _id, ...values } = profile;
      setForm(values);
    }
  }, [profile]);

  const saveMutation = useMutation({
    mutationFn: companyApi.updateProfile,
    onSuccess: async result => {
      queryClient.setQueryData(profileQueryKey, result);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      notify('Company profile saved.');
    }
  });
  const canEdit = ['owner', 'admin', 'superadmin'].includes(userQuery.data?.user.role ?? '');
  const update = (field: keyof CompanyProfileInput, value: string | null) => setForm(current => ({ ...current, [field]: value }));
  const handleLogo = async (file?: File) => {
    setLogoError('');
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setLogoError('Choose a PNG, JPEG, or WebP image.'); return; }
    if (file.size > maxLogoSourceBytes) { setLogoError('Choose an image smaller than 10 MB.'); return; }

    const readAsDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the processed image.'));
      reader.onerror = () => reject(new Error('Could not read that image. Please try another file.'));
      reader.readAsDataURL(blob);
    });

    setProcessingLogo(true);
    try {
      if (file.size <= maxLogoBytes) {
        update('logo', await readAsDataUrl(file));
        return;
      }

      const imageUrl = URL.createObjectURL(file);
      const image = new Image();
      try {
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error('Could not open that image. Please try another file.'));
          image.src = imageUrl;
        });
      } finally {
        URL.revokeObjectURL(imageUrl);
      }

      const initialScale = Math.min(1, 1200 / image.naturalWidth, 1200 / image.naturalHeight);
      for (let scale = initialScale; scale >= 0.15; scale *= 0.8) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image processing is unavailable in this browser.');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const qualities = file.type === 'image/png' ? [undefined] : [0.9, 0.75, 0.6];
        for (const quality of qualities) {
          const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, file.type, quality));
          if (blob && blob.size <= maxLogoBytes) {
            update('logo', await readAsDataUrl(blob));
            return;
          }
        }
      }
      throw new Error('This logo could not be reduced to 300 KB. Try a smaller or simpler image.');
    } catch (error) {
      setLogoError(error instanceof Error ? error.message : 'Could not process that image. Please try another file.');
    } finally {
      setProcessingLogo(false);
    }
  };
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveMutation.mutate(form);
  };

  return <section className="panel settings-form company-profile-form">
    <div className="settings-form-head"><h2>Company profile</h2><p>These details appear on customer-facing quotation PDFs.</p></div>
    {profileQuery.isPending && <div className="company-profile-state">Loading company profile…</div>}
    {profileQuery.isError && <div className="company-profile-alert" role="alert">{profileQuery.error instanceof Error ? profileQuery.error.message : 'Could not load company profile.'}<button type="button" onClick={() => void profileQuery.refetch()}>Try again</button></div>}
    {!profileQuery.isPending && !profileQuery.isError && <form onSubmit={submit}>
      <div className="company-logo-field">
        <div className="company-logo-preview">{form.logo ? <img src={form.logo} alt="Company logo preview" /> : <ImagePlus size={22} />}</div>
        <div className="company-logo-copy"><strong>Company logo</strong><span>PNG, JPEG, or WebP · files up to 10 MB are optimized automatically</span><div className="company-logo-actions"><input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={!canEdit || processingLogo} onChange={event => { void handleLogo(event.target.files?.[0]); event.currentTarget.value = ''; }} /><button type="button" className="button button-secondary" disabled={!canEdit || processingLogo} onClick={() => logoInput.current?.click()}>{processingLogo ? 'Preparing logo…' : 'Upload logo'}</button>{form.logo && <button type="button" className="company-logo-remove" disabled={!canEdit || processingLogo} onClick={() => update('logo', null)}><X size={14} /> Remove</button>}</div>{logoError && <small className="company-profile-error" role="alert">{logoError}</small>}{form.logo && <small className="company-logo-hint">Logo ready. Save the company profile to apply it.</small>}</div>
      </div>
      <div className="company-profile-fields">
        <div className="form-field"><label htmlFor="company-legal-name">Company legal/business name <span>*</span></label><input id="company-legal-name" required minLength={2} maxLength={120} value={form.name} disabled={!canEdit} onChange={event => update('name', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-contact-name">Name <span>*</span></label><input id="company-contact-name" required minLength={1} maxLength={100} value={form.contactName} disabled={!canEdit} onChange={event => update('contactName', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-gstin">GSTIN <span>*</span></label><input id="company-gstin" required minLength={15} maxLength={15} pattern="[0-9A-Za-z]{15}" value={form.gstin} disabled={!canEdit} onChange={event => update('gstin', event.target.value.toUpperCase())} placeholder="15-character GSTIN" /></div>
        <div className="form-field"><label htmlFor="company-pan">PAN <span className="optional-label">Optional</span></label><input id="company-pan" maxLength={10} value={form.pan} disabled={!canEdit} onChange={event => update('pan', event.target.value.toUpperCase())} placeholder="ABCDE1234F" /></div>
        <div className="form-field company-profile-wide"><label htmlFor="company-address">Business address <span>*</span></label><textarea id="company-address" required rows={3} maxLength={500} value={form.address} disabled={!canEdit} onChange={event => update('address', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-mobile">Mobile number <span>*</span></label><input id="company-mobile" required type="tel" minLength={8} maxLength={24} pattern="[+0-9(). -]{8,24}" value={form.mobile} disabled={!canEdit} onChange={event => update('mobile', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-email">Email address <span>*</span></label><input id="company-email" required type="email" maxLength={254} value={form.email} disabled={!canEdit} onChange={event => update('email', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-website">Website <span className="optional-label">Optional</span></label><input id="company-website" type="url" maxLength={200} value={form.website} disabled={!canEdit} onChange={event => update('website', event.target.value)} placeholder="https://example.com" /></div>
        <div className="form-field"><label htmlFor="company-bank-name">Bank name <span className="optional-label">Optional</span></label><input id="company-bank-name" maxLength={120} value={form.bankName} disabled={!canEdit} onChange={event => update('bankName', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-bank-account-name">Bank account name <span className="optional-label">Optional</span></label><input id="company-bank-account-name" maxLength={120} value={form.bankAccountName} disabled={!canEdit} onChange={event => update('bankAccountName', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-bank-account-number">Bank account number <span className="optional-label">Optional</span></label><input id="company-bank-account-number" maxLength={40} value={form.bankAccountNumber} disabled={!canEdit} onChange={event => update('bankAccountNumber', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-bank-ifsc">IFSC <span className="optional-label">Optional</span></label><input id="company-bank-ifsc" maxLength={11} value={form.bankIfsc} disabled={!canEdit} onChange={event => update('bankIfsc', event.target.value.toUpperCase())} /></div>
        <div className="form-field"><label htmlFor="company-bank-branch">Bank branch <span className="optional-label">Optional</span></label><input id="company-bank-branch" maxLength={120} value={form.bankBranch} disabled={!canEdit} onChange={event => update('bankBranch', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-upi-id">UPI ID <span className="optional-label">Optional</span></label><input id="company-upi-id" maxLength={120} value={form.upiId} disabled={!canEdit} onChange={event => update('upiId', event.target.value)} /></div>
        <div className="form-field"><label htmlFor="company-authorized-signatory">Authorized signatory <span className="optional-label">Optional</span></label><input id="company-authorized-signatory" maxLength={100} value={form.authorizedSignatory} disabled={!canEdit} onChange={event => update('authorizedSignatory', event.target.value)} /></div>
      </div>
      {saveMutation.isError && <div className="company-profile-alert" role="alert">{saveMutation.error instanceof Error ? saveMutation.error.message : 'Could not save company profile.'}</div>}
      <div className="settings-bottom"><span>{canEdit ? 'Used on quotation PDFs generated for this workspace.' : 'Only workspace owners and admins can edit company details.'}</span>{canEdit && <button className="button button-primary" type="submit" disabled={saveMutation.isPending || processingLogo || !form.name.trim()}>{saveMutation.isPending ? 'Saving…' : 'Save company profile'}</button>}</div>
    </form>}
  </section>;
}
