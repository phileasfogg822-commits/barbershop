import { useState } from 'react';
import { api } from '../api';

/**
 * Guest self-service: look up / cancel a booking, export or erase personal
 * data — phone + booking reference together prove ownership.
 */
export default function MyBookings() {
  const [shop, setShop] = useState('');
  const [phone, setPhone] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  async function doExport() {
    setError(''); setResult('');
    try {
      const data = await api.exportMe(shop, phone, bookingId);
      setResult(JSON.stringify(data, null, 2));
    } catch (e) { setError(e instanceof Error ? e.message : 'Export failed'); }
  }

  async function doErase() {
    setError(''); setResult('');
    if (!confirm('Erase your personal data for this shop? Past bookings stay in the shop accounts, anonymised. This cannot be undone.')) return;
    try {
      const data = await api.eraseMe(shop, phone, bookingId);
      setResult(data.message);
    } catch (e) { setError(e instanceof Error ? e.message : 'Erasure failed'); }
  }

  async function doCancel() {
    setError(''); setResult('');
    try {
      await api.cancelBooking(shop, bookingId, phone);
      setResult('Booking cancelled.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Cancel failed'); }
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-bold">My bookings</h1>
      <p className="mt-2 text-stone-600">
        Guests need no account. Enter your booking reference (from your confirmation) and the phone number you booked with.
      </p>
      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      <label className="mt-4 block text-sm font-semibold">Shop address (slug)</label>
      <input className="mt-1 w-full rounded-lg border p-3" value={shop} onChange={(e) => setShop(e.target.value)} placeholder="e.g. my-barbers" />
      <label className="mt-3 block text-sm font-semibold">Phone</label>
      <input className="mt-1 w-full rounded-lg border p-3" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07…" inputMode="tel" />
      <label className="mt-3 block text-sm font-semibold">Booking reference</label>
      <input className="mt-1 w-full rounded-lg border p-3" value={bookingId} onChange={(e) => setBookingId(e.target.value)} placeholder="Booking ID from your confirmation" />
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={doCancel} className="rounded-lg bg-amber-800 px-4 py-2 font-semibold text-white">Cancel booking</button>
        <button onClick={doExport} className="rounded-lg border px-4 py-2 font-semibold">Export my data</button>
        <button onClick={doErase} className="rounded-lg border border-red-300 px-4 py-2 font-semibold text-red-700">Erase my data</button>
      </div>
      {result && <pre className="mt-4 overflow-auto rounded-lg bg-white p-4 text-xs">{result}</pre>}
      <p className="mt-4 text-sm text-stone-500">
        Cancellation follows the shop&rsquo;s notice period (shown on the shop page). Erasure is handled under the privacy notice.
      </p>
    </div>
  );
}
