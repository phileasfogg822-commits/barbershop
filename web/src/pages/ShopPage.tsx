import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, Shop, Service, Barber, gbp } from '../api';

export default function ShopPage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<{ shop: Shop; services: Service[]; barbers: Barber[] } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (slug) api.getShop(slug).then(setData).catch((e) => setError(e.message));
  }, [slug]);

  if (error) return <p className="text-red-700">{error}</p>;
  if (!data) return <p>Loading…</p>;
  const { shop, services, barbers } = data;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        {shop.logo_url ? (
          <img src={shop.logo_url} alt={`${shop.name} logo`} className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <span className="flex h-20 w-20 items-center justify-center rounded-full text-3xl font-bold text-white" style={{ background: shop.brand_colour || '#b45309' }}>
            {shop.name.charAt(0)}
          </span>
        )}
        <div>
          <h1 className="text-3xl font-bold">{shop.name}</h1>
          {shop.tagline && <p className="text-stone-600">{shop.tagline}</p>}
          {shop.address && <p className="text-sm text-stone-500">{shop.address}</p>}
          {shop.phone && <p className="text-sm text-stone-500">{shop.phone}</p>}
        </div>
      </div>

      {(shop.instagram_url || shop.facebook_url || shop.google_maps_url) && (
        <div className="mt-4 flex gap-4 text-sm">
          {shop.instagram_url && <a className="underline" href={shop.instagram_url} target="_blank" rel="noreferrer">Instagram</a>}
          {shop.facebook_url && <a className="underline" href={shop.facebook_url} target="_blank" rel="noreferrer">Facebook</a>}
          {shop.google_maps_url && <a className="underline" href={shop.google_maps_url} target="_blank" rel="noreferrer">Find us on Google Maps</a>}
        </div>
      )}

      <h2 className="mt-8 text-2xl font-bold">Services &amp; prices</h2>
      {services.length === 0 && <p className="mt-2 text-stone-600">No services listed yet.</p>}
      <ul className="mt-3 divide-y rounded-xl border bg-white">
        {services.map((s) => (
          <li key={s.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="font-semibold">{s.name} <span className="text-sm font-normal text-stone-500">· {s.duration_min} min</span></p>
              {s.description && <p className="text-sm text-stone-500">{s.description}</p>}
            </div>
            <span className="font-bold">{gbp(s.price_pence)}</span>
          </li>
        ))}
      </ul>

      {shop.deposit_amount_pence !== undefined && shop.deposit_amount_pence > 0 && (
        <p className="mt-3 rounded-lg border bg-amber-50 p-3 text-sm">
          Deposit: {gbp(shop.deposit_amount_pence)}.{shop.deposit_note ? ` ${shop.deposit_note}` : ''}
        </p>
      )}
      {shop.no_show_policy && <p className="mt-3 text-sm text-stone-600">No-show policy: {shop.no_show_policy}</p>}
      {shop.cancellation_notice_hours !== undefined && (
        <p className="mt-1 text-sm text-stone-600">Cancellations need at least {shop.cancellation_notice_hours} hours&rsquo; notice.</p>
      )}

      <h2 className="mt-8 text-2xl font-bold">Barbers</h2>
      {barbers.length === 0 && <p className="mt-2 text-stone-600">No barbers listed yet.</p>}
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {barbers.map((b) => (
          <div key={b.id} className="rounded-xl border bg-white p-4">
            {b.photo_url ? (
              <img src={b.photo_url} alt={b.name} className="h-32 w-full rounded-lg object-cover" />
            ) : (
              <div className="flex h-32 items-center justify-center rounded-lg bg-stone-200 text-3xl font-bold text-stone-500">
                {b.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}
              </div>
            )}
            <p className="mt-3 font-bold">{b.name}</p>
            {b.role && <p className="text-sm text-stone-500">{b.role}</p>}
            {b.bio && <p className="mt-1 text-sm text-stone-600">{b.bio}</p>}
          </div>
        ))}
      </div>

      <Link to={`/book?shop=${shop.slug}`} className="mt-8 inline-block rounded-lg bg-amber-800 px-6 py-3 font-semibold text-white">
        Book at {shop.name}
      </Link>
    </div>
  );
}
