import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, Shop } from '../api';

export default function Landing() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.listShops().then((d) => setShops(d.shops)).catch((e) => setError(e.message));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="rounded-2xl bg-amber-900 px-6 py-12 text-amber-50 sm:px-12">
        <h1 className="text-3xl font-bold sm:text-5xl">A fresh cut, booked in a minute.</h1>
        <p className="mt-4 max-w-xl text-lg text-amber-100">
          Pick a shop, pick a barber, pick a time. Live availability — the slot you see is the slot you get.
          Confirmation by WhatsApp, only if you ask for it.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="#shops" className="rounded-lg bg-amber-50 px-5 py-3 font-semibold text-amber-900">Find a shop</a>
          <Link to="/setup" className="rounded-lg border border-amber-200 px-5 py-3 font-semibold">Open a new shop</Link>
        </div>
      </section>

      {/* Shop directory */}
      <section id="shops" className="mt-10">
        <h2 className="text-2xl font-bold">Barber shops</h2>
        {error && <p className="mt-2 text-red-700">{error}</p>}
        {shops.length === 0 && !error && (
          <p className="mt-3 rounded-lg border bg-white p-4 text-stone-600">
            No shops listed yet — be the first. <Link to="/setup" className="font-semibold text-amber-800 underline">Open a new shop</Link> and
            it will appear here once you finish setup.
          </p>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((s) => (
            <Link key={s.id} to={`/shop/${s.slug}`} className="rounded-xl border bg-white p-5 shadow-sm hover:shadow">
              <div className="flex items-center gap-3">
                {s.logo_url ? (
                  <img src={s.logo_url} alt={`${s.name} logo`} className="h-12 w-12 rounded-full object-cover" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-full text-xl font-bold text-white" style={{ background: s.brand_colour || '#b45309' }}>
                    {s.name.charAt(0)}
                  </span>
                )}
                <div>
                  <p className="font-bold">{s.name}</p>
                  {s.address && <p className="text-sm text-stone-500">{s.address}</p>}
                </div>
              </div>
              {s.tagline && <p className="mt-3 text-sm text-stone-600">{s.tagline}</p>}
              <span className="mt-4 inline-block rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white">Book now</span>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold">How it works</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ['1. Choose a service', 'Fade, beard trim, shave — with the real price and how long it takes.'],
            ['2. Pick a barber and a time', 'Only barbers who do that service are shown, only at times they are actually free.'],
            ['3. Confirm', 'Name, phone, one consent tick. WhatsApp confirmation and reminder — only if you opt in.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border bg-white p-5">
              <p className="font-bold">{t}</p>
              <p className="mt-2 text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Owners */}
      <section className="mt-12 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-bold">For shop owners</h2>
        <p className="mt-2 text-stone-600">
          Your shop, your data. Services and prices, barbers and their own rota, holidays and breaks,
          booking rules (deposit, cancellation notice, no-show policy), your logo and photos, your
          WhatsApp templates. Each shop is separate — your customers and bookings are never mixed
          with another shop. No card data is ever stored.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/setup" className="rounded-lg bg-amber-800 px-5 py-3 font-semibold text-white">Open a new shop</Link>
          <Link to="/login" className="rounded-lg border px-5 py-3 font-semibold">Owner sign-in</Link>
        </div>
      </section>
    </div>
  );
}
