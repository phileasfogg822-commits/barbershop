import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api, Shop, Service, Barber, gbp } from '../api';

/**
 * Booking flow: shop → service → barber (or first available) → date →
 * live free slot → name/phone → consent tick → confirm.
 * Booking rules (deposit, cancellation notice) are shown before confirm.
 */
export default function Book() {
  const [params] = useSearchParams();
  const shopSlug = params.get('shop') || '';
  const [shops, setShops] = useState<Shop[]>([]);
  const [shop, setShop] = useState<{ shop: Shop; services: Service[]; barbers: Barber[] } | null>(null);
  const [serviceId, setServiceId] = useState('');
  const [barberId, setBarberId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [avail, setAvail] = useState<{ barber_id: string; barber_name: string; photo_url?: string | null; slots: string[] }[]>([]);
  const [slot, setSlot] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [remind, setRemind] = useState(true);
  const [done, setDone] = useState<{ id: string; starts_at: string } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.listShops().then((d) => setShops(d.shops)).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (shopSlug) api.getShop(shopSlug).then(setShop).catch((e) => setError(e.message));
  }, [shopSlug]);

  useEffect(() => {
    if (!shopSlug || !serviceId || !date) return;
    api.availability(shopSlug, serviceId, date, barberId || undefined)
      .then((d) => { setAvail(d.barbers); setSlot(''); })
      .catch((e) => setError(e.message));
  }, [shopSlug, serviceId, date, barberId]);

  if (!shopSlug) {
    return (
      <div>
        <h1 className="text-2xl font-bold">Book a cut</h1>
        <p className="mt-2 text-stone-600">Choose a shop first:</p>
        <ul className="mt-3 space-y-2">
          {shops.map((s) => (
            <li key={s.id}><Link className="font-semibold text-amber-800 underline" to={`/book?shop=${s.slug}`}>{s.name}</Link></li>
          ))}
        </ul>
        {shops.length === 0 && <p className="mt-3 text-stone-500">No shops listed yet.</p>}
      </div>
    );
  }
  if (!shop) return <p>{error || 'Loading…'}</p>;

  const service = shop.services.find((s) => s.id === serviceId);

  async function submit() {
    setError('');
    if (!consent) { setError('Please tick the consent box to book.'); return; }
    if (!slot) { setError('Please pick a time slot.'); return; }
    setLoading(true);
    try {
      const res = await api.createBooking(shopSlug, {
        service_id: serviceId,
        barber_id: barberId || undefined,
        date, start_time: slot,
        customer_name: name, customer_phone: phone,
        consent_given: consent, reminder_opt_in: remind,
      });
      setDone({ id: res.booking.id, starts_at: res.booking.starts_at });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Booking failed');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border bg-white p-6">
        <h1 className="text-2xl font-bold">You&rsquo;re booked!</h1>
        <p className="mt-2">Booking reference: <strong>{done.id}</strong> — keep it safe, you need it to cancel or to request your data.</p>
        <p className="mt-1">Starts: {new Date(done.starts_at).toLocaleString()}</p>
        <p className="mt-1 text-sm text-stone-600">A confirmation was sent{remind ? ' by WhatsApp (you opted in to reminders)' : ''}.</p>
        <Link to="/my-bookings" className="mt-4 inline-block rounded-lg bg-amber-800 px-5 py-3 font-semibold text-white">View my bookings</Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Book at {shop.shop.name}</h1>
      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}

      <label className="mt-6 block font-semibold">Service</label>
      <select className="mt-1 w-full rounded-lg border p-3" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
        <option value="">Choose a service…</option>
        {shop.services.map((s) => (
          <option key={s.id} value={s.id}>{s.name} — {gbp(s.price_pence)} · {s.duration_min} min</option>
        ))}
      </select>

      <label className="mt-4 block font-semibold">Barber</label>
      <select className="mt-1 w-full rounded-lg border p-3" value={barberId} onChange={(e) => setBarberId(e.target.value)}>
        <option value="">First available</option>
        {shop.barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>

      <label className="mt-4 block font-semibold">Date</label>
      <input type="date" className="mt-1 w-full rounded-lg border p-3" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />

      {serviceId && (
        <div className="mt-4">
          <p className="font-semibold">Free times</p>
          {avail.length === 0 && <p className="mt-1 text-stone-500">No barbers free that day.</p>}
          {avail.map((b) => (
            <div key={b.barber_id} className="mt-3">
              <p className="text-sm font-semibold">{b.barber_name}</p>
              {b.slots.length === 0 && <p className="text-sm text-stone-500">No free slots.</p>}
              <div className="mt-1 flex flex-wrap gap-2">
                {b.slots.map((s) => (
                  <button
                    key={`${b.barber_id}-${s}`}
                    onClick={() => { setSlot(s); setBarberId(b.barber_id); }}
                    className={`rounded-lg border px-3 py-2 text-sm ${slot === s && barberId === b.barber_id ? 'bg-amber-800 text-white' : 'bg-white'}`}
                  >{s}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {slot && (
        <div className="mt-6 rounded-xl border bg-white p-4">
          {(shop.shop.deposit_amount_pence ?? 0) > 0 && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm">
              Deposit: {gbp(shop.shop.deposit_amount_pence!)}.{shop.shop.deposit_note ? ` ${shop.shop.deposit_note}` : ''} (recorded at the shop — no card details are taken here.)
            </p>
          )}
          <p className="mt-2 text-sm text-stone-600">
            Cancellation: at least {shop.shop.cancellation_notice_hours ?? 4} hours&rsquo; notice, or the shop may charge under its policy.
            {shop.shop.no_show_policy ? ` ${shop.shop.no_show_policy}` : ''}
          </p>
          <label className="mt-4 block font-semibold">Your name</label>
          <input className="mt-1 w-full rounded-lg border p-3" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
          <label className="mt-4 block font-semibold">Phone</label>
          <input className="mt-1 w-full rounded-lg border p-3" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07…" inputMode="tel" />
          <label className="mt-4 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I consent to this shop using my name and phone number to manage this booking, as described in the <Link className="underline" to="/privacy">privacy notice</Link>.</span>
          </label>
          <label className="mt-2 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={remind} onChange={(e) => setRemind(e.target.checked)} />
            <span>Send me a WhatsApp confirmation and reminder for this booking. (Separate from booking — untick and you will not get WhatsApp messages.)</span>
          </label>
          <button onClick={submit} disabled={loading || !name || !phone} className="mt-4 w-full rounded-lg bg-amber-800 px-5 py-3 font-semibold text-white disabled:opacity-50">
            {loading ? 'Booking…' : `Confirm booking — ${service ? gbp(service.price_pence) : ''}`}
          </button>
        </div>
      )}
    </div>
  );
}
