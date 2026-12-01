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
      {/* Hero — for barbers thinking of registering */}
      <section className="rounded-2xl bg-amber-900 px-6 py-14 text-amber-50 sm:px-12">
        <p className="text-sm font-semibold uppercase tracking-widest text-amber-300">BarberBook — online booking for barber shops</p>
        <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl">
          Your chairs, full. Your phone, quiet.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-amber-100">
          BarberBook puts your shop online so customers book themselves — while you are cutting,
          after closing time, even at midnight. No more missed calls, no more paper diary,
          no more empty chairs from no-shows. Set your shop up in minutes and start taking
          bookings today.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/setup" className="rounded-lg bg-amber-50 px-5 py-3 font-semibold text-amber-900">Open your shop — register now</Link>
          <a href="#shops" className="rounded-lg border border-amber-200 px-5 py-3 font-semibold">Find a shop to book</a>
        </div>
        <p className="mt-4 text-sm text-amber-200">
          Your shop, your name, your prices. Your customers and bookings are never mixed with another shop.
        </p>
      </section>

      {/* The problems — what barbers face today */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold">Running a shop without online booking costs you money every day</h2>
        <p className="mt-2 max-w-3xl text-stone-600">
          If any of this sounds familiar, it is not your fault — it is the diary, the phone and the
          paper doing the work that software should do.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Missed calls while you cut', 'A customer rings while your hands are full. You cannot answer, they ring the next shop — and that shop takes the booking. Every missed call is a cut walking out the door.'],
            ['Double-bookings in the paper diary', 'Two names in one slot, one customer turned away at the door. A crossed-out diary cannot check itself — and the argument it causes costs you the customer twice.'],
            ['No-shows eat your day', 'A chair sits empty for 30 minutes because nobody reminded the customer. You cannot sell that slot again once the hour has passed.'],
            ['Nobody can book after hours', 'Customers decide on a haircut at 9pm, on the sofa. If your shop can only be booked by phone, they book the shop that lets them tap and done.'],
            ['Cash confusion at the till', 'Who paid, who still owes, what came in today? Without a record, the end of the day is guesswork — and takings leak away unnoticed.'],
            ['Invisible online', 'New customers search first and walk in second. A shop with no online presence and no way to book simply does not exist for them.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="font-bold">{t}</p>
              <p className="mt-2 text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* The solution — what BarberBook does about each problem */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold">What changes when your shop is on BarberBook</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Live online booking, day and night', 'Customers see real availability and book a barber, a service and a time themselves — at midnight, on a Sunday, whenever they decide. The slot they see is the slot they get; two people can never take the same chair.'],
            ['WhatsApp confirmations and reminders', 'Every booking gets a WhatsApp confirmation, then a reminder before the appointment — only to customers who asked for it, and only about their own booking. No broadcasts, no marketing, no spam.'],
            ['Deposits and booking rules that protect you', 'Set a deposit, a cancellation notice period and a no-show policy. Customers see the rules before they confirm, so a late cancel or a no-show is their choice, not your loss.'],
            ['A rota that knows your barbers', 'Each barber has his own working days, breaks and holidays. A barber only appears for the services he actually does, and only at times he is really free.'],
            ['Customers come back', 'Customers sign in with Google, keep their favourite barber, see their own bookings and rebook in seconds. A customer who can rebook in one tap is a customer you keep.'],
            ['A dashboard instead of a diary', 'Today’s day book, every booking, every customer, takings recorded — on your phone, in the shop or at home. You always know what the day is worth before it starts.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="font-bold">{t}</p>
              <p className="mt-2 text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Benefits / profitability — honest framing: what the features enable */}
      <section className="mt-12 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-2xl font-bold">What that means for your bottom line</h2>
        <p className="mt-2 max-w-3xl text-stone-600">
          BarberBook does not promise miracles — it removes the leaks that are already costing you.
          Every fix below is something the features above actually do.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {[
            ['Fewer empty chairs', 'Reminders cut down no-shows, and a cancelled slot goes straight back on sale for someone else to book. Chairs that used to sit empty get filled.'],
            ['Bookings while you sleep', 'Your shop takes bookings 24 hours a day. The customers who decide at night stop going to the shop that is open online — because now that shop is yours.'],
            ['Less time on the phone, more time cutting', 'Every booking a customer makes themselves is a call you did not have to take mid-cut. That time goes back into the chair, where it earns.'],
            ['More repeat customers', 'Favourites, saved details and one-tap rebooking turn a one-off walk-in into a regular. Regulars are the most profitable customers a shop has — they book, they turn up, they tell friends.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border bg-stone-50 p-5">
              <p className="font-bold">{t}</p>
              <p className="mt-2 text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How registering works */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold">Registering your shop takes minutes</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ['1. Open your shop', 'Fill in your shop name, address, hours and WhatsApp number. Add your logo and your brand colour — the page becomes yours, not ours.'],
            ['2. Add services and barbers', 'Your services with real £ prices and times, your barbers with their own rota, breaks and holidays, and which barber does which service.'],
            ['3. Share your link and take bookings', 'Your shop appears in the directory below. Customers book, you get notified, WhatsApp confirms it. That is the whole job.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border bg-white p-5">
              <p className="font-bold">{t}</p>
              <p className="mt-2 text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/setup" className="rounded-lg bg-amber-800 px-5 py-3 font-semibold text-white">Open a new shop</Link>
          <Link to="/login" className="rounded-lg border px-5 py-3 font-semibold">Owner sign-in</Link>
        </div>
      </section>

      {/* Shop directory — customers book here */}
      <section id="shops" className="mt-12">
        <h2 className="text-2xl font-bold">Barber shops on BarberBook</h2>
        <p className="mt-2 text-stone-600">Pick a shop, pick a barber, pick a time. Live availability — the slot you see is the slot you get.</p>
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

      {/* How booking works for customers */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold">Booking as a customer — three steps</h2>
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

      {/* Trust / white-label / GDPR */}
      <section className="mt-12 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-bold">Your shop, your data</h2>
        <p className="mt-2 text-stone-600">
          Your shop page carries your name, your logo and your colours — customers see your business,
          not ours. Each shop is separate: your customers and bookings are never mixed with another
          shop. Your data is hosted in Kuala Lumpur, Malaysia, with no trackers and no third-party
          fonts, and no card data is ever stored. Owners, managers, barbers and receptionists each
          get their own login for the same shop, seeing only what their role allows.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/setup" className="rounded-lg bg-amber-800 px-5 py-3 font-semibold text-white">Register your shop</Link>
          <Link to="/privacy" className="rounded-lg border px-5 py-3 font-semibold">Read the privacy notice</Link>
        </div>
      </section>
    </div>
  );
}
