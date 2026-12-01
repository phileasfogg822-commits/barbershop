import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

/**
 * FirstRunSetup — a new shop starts EMPTY. The owner fills their own data;
 * nothing is pre-filled and no demo shop is copied in. After setup, the
 * owner adds services and barbers from the dashboard.
 */
export default function Setup() {
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function submit() {
    setError('');
    setLoading(true);
    try {
      const res = await api.createShop({
        slug, name, legal_name: legalName, email, phone, address,
        whatsapp_number: whatsapp,
        owner_name: ownerName, owner_email: ownerEmail, owner_password: ownerPassword,
      });
      localStorage.setItem('barber_token', res.token);
      localStorage.setItem('barber_session', JSON.stringify({ shop: res.shop, user: res.owner }));
      navigate('/dashboard');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Setup failed');
    } finally {
      setLoading(false);
    }
  }

  const input = 'mt-1 w-full rounded-lg border p-3';

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-bold">Open a new shop</h1>
      <p className="mt-2 text-stone-600">
        Your shop starts empty — you fill in your own name, services and barbers. Nothing is pre-filled.
      </p>
      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}

      <h2 className="mt-6 font-bold">Your shop</h2>
      <label className="mt-3 block text-sm font-semibold">Shop name</label>
      <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. My Barber Shop" />
      <label className="mt-3 block text-sm font-semibold">Web address (slug) — lowercase letters, digits, hyphens</label>
      <input className={input} value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} placeholder="e.g. sharp-fade-bradford" />
      <label className="mt-3 block text-sm font-semibold">Legal name (for the privacy notice)</label>
      <input className={input} value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="e.g. My Barbers Ltd" />
      <label className="mt-3 block text-sm font-semibold">Shop email (privacy contact)</label>
      <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label className="mt-3 block text-sm font-semibold">Phone</label>
      <input className={input} value={phone} onChange={(e) => setPhone(e.target.value)} />
      <label className="mt-3 block text-sm font-semibold">Address</label>
      <input className={input} value={address} onChange={(e) => setAddress(e.target.value)} />
      <label className="mt-3 block text-sm font-semibold">WhatsApp Business number (optional)</label>
      <input className={input} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+44…" />

      <h2 className="mt-6 font-bold">Owner account (your dashboard login)</h2>
      <label className="mt-3 block text-sm font-semibold">Your name</label>
      <input className={input} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
      <label className="mt-3 block text-sm font-semibold">Your email</label>
      <input className={input} type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} />
      <label className="mt-3 block text-sm font-semibold">Password (8+ characters)</label>
      <input className={input} type="password" value={ownerPassword} onChange={(e) => setOwnerPassword(e.target.value)} />

      <button onClick={submit} disabled={loading} className="mt-6 w-full rounded-lg bg-amber-800 px-5 py-3 font-semibold text-white disabled:opacity-50">
        {loading ? 'Creating…' : 'Create my shop'}
      </button>
      <p className="mt-3 text-sm text-stone-500">
        After setup, add your services, barbers, rota and opening hours from the dashboard. Your shop then appears in the directory.
      </p>
    </div>
  );
}
