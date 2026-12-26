import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CalendarDays, Pencil, Users } from 'lucide-react';
import { Modal } from '../components/Modal';
import { adminApi, type MemberRecord } from '../lib/api';
import './MembersPage.css';

type SubscriptionValues = { package: string; startDate: string; endDate: string };

export function MembersPage({ notify }: { notify: (message: string, kind?: 'success' | 'info' | 'error') => void }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<MemberRecord | null>(null);
  const membersQuery = useQuery({ queryKey: ['admin', 'members'], queryFn: adminApi.listMembers, retry: false });
  const updateMutation = useMutation({
    mutationFn: ({ companyId, ...subscription }: SubscriptionValues & { companyId: string }) => adminApi.updateSubscription(companyId, {
      package: subscription.package,
      startDate: subscription.startDate || null,
      endDate: subscription.endDate || null
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
      setEditing(null);
      notify('Subscription details updated.');
    }
  });

  const members = membersQuery.data?.members ?? [];
  return <div className="members-page">
    <div className="page-heading module-heading">
      <div><div className="eyebrow page-eyebrow">SUPERADMIN · CLIENTS</div><h1>Clients</h1><p>Review member accounts and their company subscription details.</p></div>
      <div className="members-total"><Users size={17} /><strong>{members.length}</strong><span>clients</span></div>
    </div>
    {membersQuery.isPending && <section className="panel members-state">Loading clients…</section>}
    {membersQuery.isError && <section className="panel members-state members-error">{membersQuery.error instanceof Error ? membersQuery.error.message : 'Could not load clients.'}</section>}
    {membersQuery.isSuccess && <section className="panel members-panel">
      <div className="members-panel-heading"><div><h2>All clients</h2><p>Subscription details apply to everyone in the company.</p></div></div>
      {members.length === 0 ? <div className="members-empty">No member accounts have signed up yet.</div> : <div className="members-table-scroll">
        <table className="members-table">
          <thead><tr><th>Client</th><th>Company</th><th>Subscription package</th><th>Status</th><th>Start date</th><th>End date</th><th aria-label="Actions" /></tr></thead>
          <tbody>{members.map(member => <tr key={member.id}>
            <td><div className="member-person"><span className="member-avatar">{member.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()}</span><span><b>{member.name}</b><small>{member.email}</small></span></div></td>
            <td><span className="member-company"><Building2 size={15} />{member.companyName || '—'}</span></td>
            <td>{member.subscriptionPackage || <span className="member-unset">Not set</span>}</td>
            <td><SubscriptionStatus startDate={member.subscriptionStartDate} endDate={member.subscriptionEndDate} /></td>
            <td>{formatDate(member.subscriptionStartDate)}</td>
            <td>{formatDate(member.subscriptionEndDate)}</td>
            <td><button className="button button-secondary member-edit-button" disabled={!member.companyId} onClick={() => { updateMutation.reset(); setEditing(member); }}><Pencil size={14} /> Edit</button></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>}
    {editing && editing.companyId && <SubscriptionEditor
      member={editing}
      saving={updateMutation.isPending}
      error={updateMutation.error instanceof Error ? updateMutation.error.message : ''}
      onClose={() => { if (!updateMutation.isPending) setEditing(null); }}
      onSave={values => updateMutation.mutate({ ...values, companyId: editing.companyId! })}
    />}
  </div>;
}

function SubscriptionEditor({ member, saving, error, onClose, onSave }: {
  member: MemberRecord;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (values: SubscriptionValues) => void;
}) {
  const [values, setValues] = useState<SubscriptionValues>({
    package: member.subscriptionPackage || 'basic',
    startDate: member.subscriptionStartDate ?? '',
    endDate: member.subscriptionEndDate ?? ''
  });
  const datesIncomplete = Boolean(values.startDate) !== Boolean(values.endDate);
  const invalidRange = values.startDate && values.endDate && values.endDate < values.startDate;
  return <Modal title="Edit subscription" eyebrow={member.companyName} onClose={onClose}>
    <form className="member-subscription-form" onSubmit={event => { event.preventDefault(); onSave(values); }}>
      <label>Subscription package<select value={values.package} onChange={event => setValues({ ...values, package: event.target.value })}><option value="basic">Basic</option><option value="intermediate">Intermediate</option><option value="luxury">Luxury</option></select></label>
      <div className="member-date-fields">
        <label><span><CalendarDays size={14} /> Start date</span><input type="date" value={values.startDate} onChange={event => setValues({ ...values, startDate: event.target.value })} /></label>
        <label><span><CalendarDays size={14} /> End date</span><input type="date" value={values.endDate} onChange={event => setValues({ ...values, endDate: event.target.value })} /></label>
      </div>
      <p className="member-form-note">Dates are shared by every member in this company. Leave both blank if the subscription period is not set.</p>
      {(datesIncomplete || invalidRange) && <p className="form-error-banner">Enter both dates and make sure the end date is on or after the start date.</p>}
      {error && <p className="form-error-banner">{error}</p>}
      <div className="member-form-actions"><button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="button button-primary" disabled={saving || datesIncomplete || Boolean(invalidRange)}>{saving ? 'Saving…' : 'Save subscription'}</button></div>
    </form>
  </Modal>;
}

function SubscriptionStatus({ startDate, endDate }: { startDate: string | null; endDate: string | null }) {
  const today = new Date().toISOString().slice(0, 10);
  const status = !startDate || !endDate
    ? 'Not set'
    : startDate > today
      ? 'Upcoming'
      : endDate < today
        ? 'Expired'
        : 'Active';
  return <span className={`subscription-status subscription-status-${status.toLowerCase().replace(' ', '-')}`}>{status}</span>;
}

function formatDate(value: string | null) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : '—';
}
