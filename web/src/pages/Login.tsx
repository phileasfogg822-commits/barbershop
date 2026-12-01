import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

/**
 * One sign-in page, three doors (footer links all land here):
 * customer Google sign-in (DEFERRED — button explains, no fake OAuth),
 * shop owner sign-in, staff sign-in (owner/manager/barber/receptionist).
 */
export default function Login() {
  const [shopSlug, setShopSlug] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [googleNote, setGoogleNote] = useState('');
  const navigate = useNavigate();

  async function staffLogin() {
    setError('');
    try {
      const res = await api.login(shopSlug, email, password);
      localStorage.setItem('barber_token', res.token);
      localStorage.setItem('barber_session', JSON.stringify({ shop: res.shop, user: res.user }));
      navigate('/dashboard');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed');
    }
  }

  async function googleLogin() {
    try {
      await api.googleSignIn();
    } catch (e) {
      setGoogleNote(e instanceof Error ? e.message : 'Google sign-in is not set up yet.');
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold">Sign in</h1>

      <div className="mt-6 rounded-xl border bg-white p-5">
        <h2 className="font-bold">Customers — sign in with Google</h2>
        <p className="mt-1 text-sm text-stone-600">Book faster and see all your bookings in one place.</p>
        <button onClick={googleLogin} className="mt-3 w-full rounded-lg border px-4 py-3 font-semibold">
          Continue with Google
        </button>
        {googleNote && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{googleNote}</p>
        )}
        <p className="mt-2 text-xs text-stone-500">Google sign-in is not set up yet — the shop owner enables it later in their Google account. You can still book as a guest, no account needed.</p>
      </div>

      <div className="mt-6 rounded-xl border bg-white p-5">
        <h2 className="font-bold">Shop owners &amp; staff</h2>
        <p className="mt-1 text-sm text-stone-600">Owner, manager, barber or receptionist — sign in to your shop&rsquo;s dashboard.</p>
        {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <label className="mt-4 block text-sm font-semibold">Shop address (slug)</label>
        <input className="mt-1 w-full rounded-lg border p-3" value={shopSlug} onChange={(e) => setShopSlug(e.target.value)} placeholder="e.g. my-barbers" />
        <label className="mt-3 block text-sm font-semibold">Email</label>
        <input className="mt-1 w-full rounded-lg border p-3" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="mt-3 block text-sm font-semibold">Password</label>
        <input className="mt-1 w-full rounded-lg border p-3" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button onClick={staffLogin} className="mt-4 w-full rounded-lg bg-amber-800 px-4 py-3 font-semibold text-white">Sign in to dashboard</button>
        <p className="mt-3 text-sm text-stone-600">No shop yet? <a href="/setup" className="font-semibold text-amber-800 underline">Open a new shop</a>.</p>
      </div>
    </div>
  );
}
