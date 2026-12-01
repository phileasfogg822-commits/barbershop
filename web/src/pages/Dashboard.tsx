import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getSession, gbp } from '../api';

type Tab = 'calendar' | 'bookings' | 'customers' | 'services' | 'barbers' | 'settings' | 'accounts' | 'notifications';

const TABS: { id: Tab; label: string }[] = [
  { id: 'calendar', label: 'Calendar' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'customers', label: 'Customers' },
  { id: 'services', label: 'Services' },
  { id: 'barbers', label: 'Barbers' },
  { id: 'settings', label: 'Settings' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'notifications', label: 'Notifications' },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const session = getSession();
  const [tab, setTab] = useState<Tab>('calendar');
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    if (!session) { navigate('/login'); return; }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, date]);

  if (!session) return null;
  const shopId = session.shop.id;
  const role = session.user.role;

  async function load() {
    setError('');
    try {
      if (tab === 'calendar' || tab === 'bookings') {
        const d = await api.staff(shopId, `/bookings?date=${date}`);
        setData(d);
      } else if (tab === 'customers') setData(await api.staff(shopId, '/customers'));
      else if (tab === 'services') setData(await api.staff(shopId, '/services'));
      else if (tab === 'barbers') setData(await api.staff(shopId, '/barbers'));
      else if (tab === 'settings') setData(await api.staff(shopId, '/settings'));
      else if (tab === 'accounts') setData(await api.staff(shopId, '/accounts'));
      else if (tab === 'notifications') setData(await api.staff(shopId, '/notifications'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    }
  }

  async function setStatus(id: string, status: string) {
    try {
      await api.staff(shopId, `/bookings/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
      load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Update failed'); }
  }

  async function cancelBooking(id: string) {
    try {
      await api.staff(shopId, `/bookings/${id}/cancel`, { method: 'POST', body: JSON.stringify({ override: role === 'owner' }) });
      load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Cancel failed'); }
  }

  function logout() {
    localStorage.removeItem('barber_token');
    localStorage.removeItem('barber_session');
    navigate('/login');
  }

  const bookings = (data as { bookings?: Record<string, string>[] } | null)?.bookings || [];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{session.shop.name} — Dashboard</h1>
          <p className="text-sm text-stone-500">Signed in as {session.user.name} ({role})</p>
        </div>
        <button onClick={logout} className="rounded-lg border px-4 py-2 text-sm font-semibold">Sign out</button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === t.id ? 'bg-amber-800 text-white' : 'border bg-white'}`}
          >{t.label}</button>
        ))}
      </div>

      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}

      {(tab === 'calendar' || tab === 'bookings') && (
        <div className="mt-4">
          <label className="text-sm font-semibold">Date</label>
          <input type="date" className="ml-2 rounded-lg border p-2" value={date} onChange={(e) => setDate(e.target.value)} />
          {bookings.length === 0 && <p className="mt-3 text-stone-500">No bookings this day.</p>}
          <ul className="mt-3 space-y-2">
            {bookings.map((b) => (
              <li key={b.id} className="rounded-xl border bg-white p-4">
                <p className="font-semibold">
                  {new Date(b.starts_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — {b.service_name} with {b.barber_name}
                </p>
                <p className="text-sm text-stone-600">{b.customer_name} · {b.customer_phone} · {b.status}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {b.status === 'booked' && <button onClick={() => setStatus(b.id, 'confirmed')} className="rounded-lg border px-3 py-1 text-sm">Confirm</button>}
                  {b.status === 'confirmed' && <button onClick={() => setStatus(b.id, 'completed')} className="rounded-lg border px-3 py-1 text-sm">Mark completed</button>}
                  {b.status === 'confirmed' && <button onClick={() => setStatus(b.id, 'no_show')} className="rounded-lg border px-3 py-1 text-sm">No-show</button>}
                  {(b.status === 'booked' || b.status === 'confirmed') && (
                    <button onClick={() => cancelBooking(b.id)} className="rounded-lg border border-red-300 px-3 py-1 text-sm text-red-700">
                      Cancel{role === 'owner' ? ' (owner override)' : ''}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'customers' && (
        <div className="mt-4">
          <p className="text-sm text-stone-500">Barbers do not see this tab — customer data is role-limited.</p>
          <ul className="mt-3 divide-y rounded-xl border bg-white">
            {((data as { customers?: Record<string, string>[] } | null)?.customers || []).map((c) => (
              <li key={c.id} className="px-4 py-3">
                <p className="font-semibold">{c.name} · {c.phone}</p>
                <p className="text-sm text-stone-500">Reminders opted in: {c.reminder_opt_in ? 'yes' : 'no'}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'services' && (
        <div className="mt-4">
          <ServiceForm shopId={shopId} onDone={load} />
          <ul className="mt-4 divide-y rounded-xl border bg-white">
            {((data as { services?: Record<string, string | number>[] } | null)?.services || []).map((s) => (
              <li key={String(s.id)} className="flex justify-between px-4 py-3">
                <span>{s.name} · {Number(s.duration_min)} min</span>
                <span className="font-bold">{gbp(Number(s.price_pence))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'barbers' && (
        <div className="mt-4">
          <BarberForm shopId={shopId} onDone={load} />
          <ul className="mt-4 divide-y rounded-xl border bg-white">
            {((data as { barbers?: Record<string, string>[] } | null)?.barbers || []).map((b) => (
              <li key={b.id} className="px-4 py-3">
                <p className="font-semibold">{b.name}{b.role ? ` — ${b.role}` : ''}</p>
                {b.bio && <p className="text-sm text-stone-500">{b.bio}</p>}
                <p className="mt-1 text-xs text-stone-500">Rota, breaks, holidays and service assignment are managed in Settings → Barbers via the API (rota editor UI is a Phase 2 addition).</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'settings' && <SettingsPanel shopId={shopId} data={data} onDone={load} />}
      {tab === 'accounts' && <AccountsPanel shopId={shopId} data={data} onDone={load} />}
      {tab === 'notifications' && (
        <ul className="mt-4 divide-y rounded-xl border bg-white">
          {((data as { notifications?: Record<string, string>[] } | null)?.notifications || []).map((n) => (
            <li key={n.id} className="px-4 py-3 text-sm">
              <p className="font-semibold">{n.type} · {n.channel} · {n.status}</p>
              <p className="text-stone-600">{n.body}</p>
              <p className="text-xs text-stone-400">{n.created_at}{n.template ? ` · template ${n.template}` : ''}</p>
            </li>
          ))}
          {((data as { notifications?: unknown[] } | null)?.notifications || []).length === 0 && (
            <p className="mt-3 text-stone-500">No notifications yet.</p>
          )}
        </ul>
      )}
    </div>
  );
}

function ServiceForm({ shopId, onDone }: { shopId: string; onDone: () => void }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('30');
  const [msg, setMsg] = useState('');
  async function add() {
    try {
      await api.staff(shopId, '/services', { method: 'POST', body: JSON.stringify({ name, price_pence: Math.round(parseFloat(price) * 100), duration_min: parseInt(duration, 10) }) });
      setName(''); setPrice(''); setMsg('Service added.');
      onDone();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Failed'); }
  }
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="font-bold">Add a service</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input className="rounded-lg border p-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="rounded-lg border p-2" placeholder="Price £" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" />
        <input className="rounded-lg border p-2" placeholder="Minutes" value={duration} onChange={(e) => setDuration(e.target.value)} inputMode="numeric" />
        <button onClick={add} className="rounded-lg bg-amber-800 px-4 py-2 font-semibold text-white">Add</button>
      </div>
      {msg && <p className="mt-2 text-sm">{msg}</p>}
    </div>
  );
}

function BarberForm({ shopId, onDone }: { shopId: string; onDone: () => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [msg, setMsg] = useState('');
  async function add() {
    try {
      await api.staff(shopId, '/barbers', { method: 'POST', body: JSON.stringify({ name, role }) });
      setName(''); setRole(''); setMsg('Barber added.');
      onDone();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Failed'); }
  }
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="font-bold">Add a barber</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input className="rounded-lg border p-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="rounded-lg border p-2" placeholder="Role (e.g. Senior barber)" value={role} onChange={(e) => setRole(e.target.value)} />
        <button onClick={add} className="rounded-lg bg-amber-800 px-4 py-2 font-semibold text-white">Add</button>
      </div>
      {msg && <p className="mt-2 text-sm">{msg}</p>}
    </div>
  );
}

function SettingsPanel({ shopId, data, onDone }: { shopId: string; data: Record<string, unknown> | null; onDone: () => void }) {
  const shop = (data as { shop?: Record<string, unknown> } | null)?.shop;
  const [form, setForm] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (shop) {
      setForm({
        phone: String(shop.phone || ''), address: String(shop.address || ''),
        email: String(shop.email || ''), legal_name: String(shop.legal_name || ''),
        cancellation_notice_hours: String(shop.cancellation_notice_hours ?? 4),
        no_show_policy: String(shop.no_show_policy || ''),
        deposit_amount_pence: String(shop.deposit_amount_pence ?? 0),
        deposit_note: String(shop.deposit_note || ''),
        instagram_url: String(shop.instagram_url || ''),
        facebook_url: String(shop.facebook_url || ''),
        google_maps_url: String(shop.google_maps_url || ''),
        whatsapp_confirm_template: String(shop.whatsapp_confirm_template || ''),
        whatsapp_reminder_template: String(shop.whatsapp_reminder_template || ''),
        whatsapp_verification_status: String(shop.whatsapp_verification_status || 'not_started'),
      });
    }
  }, [shop]);
  if (!shop) return <p className="mt-4">Loading settings…</p>;
  async function save() {
    try {
      await api.staff(shopId, '/settings', {
        method: 'PUT',
        body: JSON.stringify({
          ...form,
          cancellation_notice_hours: parseInt(form.cancellation_notice_hours, 10),
          deposit_amount_pence: parseInt(form.deposit_amount_pence, 10),
        }),
      });
      setMsg('Settings saved.');
      onDone();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Save failed'); }
  }
  const field = (key: string, label: string) => (
    <div className="mt-3">
      <label className="text-sm font-semibold">{label}</label>
      <input className="mt-1 w-full rounded-lg border p-2" value={form[key] || ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );
  return (
    <div className="mt-4 rounded-xl border bg-white p-5">
      <p className="font-bold">Shop settings</p>
      {field('legal_name', 'Legal name (privacy notice controller)')}
      {field('email', 'Shop email (privacy contact)')}
      {field('phone', 'Phone')}
      {field('address', 'Address')}
      {field('cancellation_notice_hours', 'Cancellation notice (hours)')}
      {field('no_show_policy', 'No-show policy')}
      {field('deposit_amount_pence', 'Deposit (pence, 0 = none)')}
      {field('deposit_note', 'Deposit note')}
      {field('instagram_url', 'Instagram URL')}
      {field('facebook_url', 'Facebook URL')}
      {field('google_maps_url', 'Google Maps URL')}
      {field('whatsapp_confirm_template', 'WhatsApp confirm template name')}
      {field('whatsapp_reminder_template', 'WhatsApp reminder template name')}
      <div className="mt-3">
        <label className="text-sm font-semibold">WhatsApp Business verification status</label>
        <select className="mt-1 w-full rounded-lg border p-2" value={form.whatsapp_verification_status} onChange={(e) => setForm({ ...form, whatsapp_verification_status: e.target.value })}>
          <option value="not_started">Not started</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
        </select>
      </div>
      <button onClick={save} className="mt-4 rounded-lg bg-amber-800 px-5 py-2 font-semibold text-white">Save settings</button>
      {msg && <p className="mt-2 text-sm">{msg}</p>}
      <p className="mt-4 text-xs text-stone-500">Logo upload and barber photos use the API upload endpoints (POST /api/shops/:id/logo, POST /api/shops/:id/barbers/:barberId/photo).</p>
    </div>
  );
}

function AccountsPanel({ shopId, data, onDone }: { shopId: string; data: Record<string, unknown> | null; onDone: () => void }) {
  const users = ((data as { users?: Record<string, string>[] } | null)?.users || []);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('receptionist');
  const [msg, setMsg] = useState('');
  async function add() {
    try {
      await api.staff(shopId, '/accounts', { method: 'POST', body: JSON.stringify({ name, email, password, role }) });
      setName(''); setEmail(''); setPassword(''); setMsg('Account created.');
      onDone();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Failed'); }
  }
  return (
    <div className="mt-4">
      <div className="rounded-xl border bg-white p-4">
        <p className="font-bold">Add a staff account (owner only)</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input className="rounded-lg border p-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="rounded-lg border p-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className="rounded-lg border p-2" placeholder="Password (8+ chars)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <select className="rounded-lg border p-2" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="manager">Manager</option>
            <option value="barber">Barber</option>
            <option value="receptionist">Receptionist</option>
          </select>
          <button onClick={add} className="rounded-lg bg-amber-800 px-4 py-2 font-semibold text-white">Create</button>
        </div>
        {msg && <p className="mt-2 text-sm">{msg}</p>}
      </div>
      <ul className="mt-4 divide-y rounded-xl border bg-white">
        {users.map((u) => (
          <li key={u.id} className="px-4 py-3">{u.name} · {u.email} · {u.role}</li>
        ))}
      </ul>
    </div>
  );
}
