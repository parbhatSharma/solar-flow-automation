import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Mail, MapPin, Pencil, Phone, Plus, Search, Trash2, UserRoundPlus, Users } from 'lucide-react';
import { Modal } from '../components/Modal';
import { customersApi, type CustomerInput } from '../lib/api';
import type { Notice } from '../App';
import type { Customer } from '../types';
import './CustomersPage.css';

type CustomerModal = { mode: 'create' } | { mode: 'edit'; customer: Customer };
const blankCustomer: CustomerInput = { name: '', email: '', phone: '', address: '' };
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('');
const dateLabel = (date?: string) => date
  ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(date))
  : '—';

export function CustomersPage({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [customerModal, setCustomerModal] = useState<CustomerModal | null>(null);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const customersQuery = useQuery({ queryKey: ['customers'], queryFn: customersApi.list, retry: false });
  const customers = customersQuery.data?.customers ?? [];
  const refreshCustomers = () => queryClient.invalidateQueries({ queryKey: ['customers'] });

  const createMutation = useMutation({
    mutationFn: customersApi.create,
    onSuccess: async () => {
      await refreshCustomers();
      setCustomerModal(null);
      notify('Customer added successfully.');
    }
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: CustomerInput }) => customersApi.update(id, values),
    onSuccess: async () => {
      await refreshCustomers();
      setCustomerModal(null);
      notify('Customer details updated.');
    }
  });
  const deleteMutation = useMutation({
    mutationFn: customersApi.delete,
    onSuccess: async () => {
      await refreshCustomers();
      setCustomerToDelete(null);
      notify('Customer deleted.');
    }
  });

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter(customer =>
      `${customer.name} ${customer.email} ${customer.phone} ${customer.address ?? ''}`.toLowerCase().includes(term)
    );
  }, [customers, search]);
  const thisMonth = new Date();
  const recentlyAdded = customers.filter(customer => {
    if (!customer.createdAt) return false;
    const created = new Date(customer.createdAt);
    return created.getMonth() === thisMonth.getMonth() && created.getFullYear() === thisMonth.getFullYear();
  }).length;

  const openCreate = () => {
    createMutation.reset();
    updateMutation.reset();
    setCustomerModal({ mode: 'create' });
  };
  const openEdit = (customer: Customer) => {
    createMutation.reset();
    updateMutation.reset();
    setCustomerModal({ mode: 'edit', customer });
  };
  const saveCustomer = (values: CustomerInput) => {
    if (customerModal?.mode === 'edit') updateMutation.mutate({ id: customerModal.customer.id, values });
    else createMutation.mutate(values);
  };
  const saving = createMutation.isPending || updateMutation.isPending;
  const saveError = createMutation.error instanceof Error
    ? createMutation.error.message
    : updateMutation.error instanceof Error ? updateMutation.error.message : '';

  return <div className="customers-page">
    <header className="page-heading customers-heading">
      <div>
        <div className="eyebrow page-eyebrow">WORKSPACE · RELATIONSHIPS</div>
        <h1>Customers</h1>
        <p>Keep every customer contact and detail organized in one place.</p>
      </div>
      <button className="button button-primary" onClick={openCreate}><Plus size={16} /> Add customer</button>
    </header>

    <section className="customers-stats" aria-label="Customer summary">
      <div className="customers-stat"><span className="customers-stat-icon"><Users size={18} /></span><div><small>Total customers</small><strong>{customers.length}</strong></div></div>
      <div className="customers-stat"><span className="customers-stat-icon customers-stat-green"><Mail size={17} /></span><div><small>With email</small><strong>{customers.filter(customer => customer.email).length}</strong></div></div>
      <div className="customers-stat"><span className="customers-stat-icon customers-stat-gold"><CalendarDays size={17} /></span><div><small>Added this month</small><strong>{recentlyAdded}</strong></div></div>
    </section>

    <section className="panel customers-directory">
      <div className="customers-toolbar">
        <div><h2>Customer directory</h2><p>Browse and manage your customer relationships.</p></div>
        <label className="customers-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search customers" aria-label="Search customers" /></label>
      </div>

      {customersQuery.isPending && <div className="customers-state"><span className="customers-spinner" /> Loading your customers…</div>}
      {customersQuery.isError && <div className="customers-state customers-state-error" role="alert"><strong>We couldn’t load your customers.</strong><span>{customersQuery.error instanceof Error ? customersQuery.error.message : 'Please try again.'}</span><button className="button button-secondary" onClick={() => void customersQuery.refetch()}>Try again</button></div>}

      {customersQuery.isSuccess && filteredCustomers.length > 0 && <>
        <div className="customers-table-scroll">
          <table className="customers-table">
            <thead><tr><th>Customer</th><th>Contact</th><th>Address</th><th>Added</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{filteredCustomers.map((customer, index) => <tr key={customer.id}>
              <td><div className="customers-person"><span className={`customers-avatar customers-avatar-${index % 4}`}>{initials(customer.name) || '?'}</span><span><strong>{customer.name}</strong><small>Customer</small></span></div></td>
              <td><div className="customers-contact">{customer.email && <span><Mail size={14} />{customer.email}</span>}{customer.phone && <span><Phone size={14} />{customer.phone}</span>}{!customer.email && !customer.phone && <span className="customers-muted">No contact details</span>}</div></td>
              <td><span className="customers-address">{customer.address ? <><MapPin size={14} />{customer.address}</> : '—'}</span></td>
              <td><span className="customers-date">{dateLabel(customer.createdAt)}</span></td>
              <td><div className="customers-actions">
                <button className="customers-action" onClick={() => openEdit(customer)} aria-label={`Edit ${customer.name}`} title="Edit customer"><Pencil size={15} /></button>
                <button className="customers-action customers-action-delete" onClick={() => { deleteMutation.reset(); setCustomerToDelete(customer); }} aria-label={`Delete ${customer.name}`} title="Delete customer"><Trash2 size={15} /></button>
              </div></td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="customers-list-footer">Showing <b>{filteredCustomers.length}</b> of <b>{customers.length}</b> customers</div>
      </>}

      {customersQuery.isSuccess && filteredCustomers.length === 0 && <div className="customers-empty">
        <span className="customers-empty-icon">{customers.length ? <Search size={21} /> : <UserRoundPlus size={22} />}</span>
        <strong>{customers.length ? 'No matching customers' : 'Your customer list starts here'}</strong>
        <p>{customers.length ? 'Try another name, email, phone number or address.' : 'Add your first customer to keep their details close at hand.'}</p>
        {customers.length ? <button className="button button-ghost" onClick={() => setSearch('')}>Clear search</button> : <button className="button button-primary" onClick={openCreate}><Plus size={15} /> Add your first customer</button>}
      </div>}
    </section>

    {customerModal && <CustomerEditor
      key={customerModal.mode === 'edit' ? customerModal.customer.id : 'new'}
      customer={customerModal.mode === 'edit' ? customerModal.customer : null}
      saving={saving}
      error={saveError}
      onClose={() => { if (!saving) setCustomerModal(null); }}
      onSave={saveCustomer}
    />}
    {customerToDelete && <Modal title="Delete customer?" eyebrow="CUSTOMER DIRECTORY" onClose={() => { if (!deleteMutation.isPending) setCustomerToDelete(null); }}>
      <div className="customers-delete-content">
        <span className="customers-delete-icon"><Trash2 size={19} /></span>
        <p><strong>{customerToDelete.name}</strong> will be removed from your customer directory. This action can’t be undone.</p>
        {deleteMutation.error instanceof Error && <div className="customers-form-error" role="alert">{deleteMutation.error.message}</div>}
        <div className="customers-form-actions"><button type="button" className="button button-secondary" onClick={() => setCustomerToDelete(null)} disabled={deleteMutation.isPending}>Cancel</button><button type="button" className="button customers-confirm-delete" onClick={() => deleteMutation.mutate(customerToDelete.id)} disabled={deleteMutation.isPending}>{deleteMutation.isPending ? 'Deleting…' : 'Delete customer'}</button></div>
      </div>
    </Modal>}
  </div>;
}

function CustomerEditor({ customer, saving, error, onClose, onSave }: {
  customer: Customer | null;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (values: CustomerInput) => void;
}) {
  const [draft, setDraft] = useState<CustomerInput>(customer ? {
    name: customer.name,
    email: customer.email ?? '',
    phone: customer.phone ?? '',
    address: customer.address ?? ''
  } : blankCustomer);
  const update = <K extends keyof CustomerInput>(key: K, value: CustomerInput[K]) => setDraft(current => ({ ...current, [key]: value }));

  return <Modal title={customer ? 'Edit customer' : 'Add a customer'} eyebrow="CUSTOMER DIRECTORY" onClose={onClose}>
    <form className="customers-form" onSubmit={event => { event.preventDefault(); onSave(draft); }}>
      <p className="customers-form-intro">{customer ? 'Update the contact information for this customer.' : 'Add someone new to your customer directory.'}</p>
      <div className="customers-form-grid">
        <label className="customers-field customers-field-wide">Full name <span>*</span><input autoFocus required maxLength={120} value={draft.name} onChange={event => update('name', event.target.value)} placeholder="e.g. Aanya Mehta" /></label>
        <label className="customers-field">Email address<input type="email" maxLength={254} value={draft.email} onChange={event => update('email', event.target.value)} placeholder="name@company.com" /></label>
        <label className="customers-field">Phone number<input type="tel" maxLength={30} value={draft.phone} onChange={event => update('phone', event.target.value)} placeholder="+91 98765 43210" /></label>
        <label className="customers-field customers-field-wide">Address<textarea maxLength={500} rows={3} value={draft.address} onChange={event => update('address', event.target.value)} placeholder="Street, city, state and postal code" /></label>
      </div>
      <p className="customers-form-note"><span>*</span> Required field · Contact details can be added later.</p>
      {error && <div className="customers-form-error" role="alert">{error}</div>}
      <div className="customers-form-actions"><button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving…' : customer ? 'Save changes' : <><Plus size={15} /> Add customer</>}</button></div>
    </form>
  </Modal>;
}
