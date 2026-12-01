/**
 * Minimal typed API client. Token lives in localStorage (staff JWT).
 * Google sign-in is DEFERRED — see googleSignIn() below.
 */
export interface Shop {
  id: string;
  slug: string;
  name: string;
  legal_name?: string | null;
  tagline?: string | null;
  email?: string | null;
  address?: string | null;
  phone?: string | null;
  whatsapp_number?: string | null;
  brand_colour?: string | null;
  currency?: string;
  logo_url?: string | null;
  opening_hours?: Record<string, { start_time: string; end_time: string } | null>;
  slot_length_min?: number;
  deposit_amount_pence?: number;
  deposit_note?: string | null;
  cancellation_notice_hours?: number;
  no_show_policy?: string | null;
  instagram_url?: string | null;
  facebook_url?: string | null;
  google_maps_url?: string | null;
  whatsapp_reminder_hours?: number[];
  whatsapp_confirm_template?: string | null;
  whatsapp_reminder_template?: string | null;
  whatsapp_verification_status?: string;
}

export interface Service {
  id: string;
  name: string;
  description?: string | null;
  price_pence: number;
  duration_min: number;
  active?: boolean;
}

export interface Barber {
  id: string;
  name: string;
  role?: string | null;
  bio?: string | null;
  photo_url?: string | null;
}

export interface Booking {
  id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  customer_name: string;
  customer_phone: string;
  service_name?: string;
  barber_name?: string;
}

const API = '';

async function req(path: string, opts: RequestInit = {}) {
  const token = localStorage.getItem('barber_token');
  const res = await fetch(`${API}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  listShops: (): Promise<{ shops: Shop[] }> => req('/api/public/shops'),
  getShop: (slug: string): Promise<{ shop: Shop; services: Service[]; barbers: Barber[] }> =>
    req(`/api/public/shops/${slug}`),
  availability: (slug: string, serviceId: string, date: string, barberId?: string) =>
    req(`/api/public/shops/${slug}/availability?service_id=${serviceId}&date=${date}${barberId ? `&barber_id=${barberId}` : ''}`),
  createBooking: (slug: string, body: Record<string, unknown>) =>
    req(`/api/public/shops/${slug}/bookings`, { method: 'POST', body: JSON.stringify(body) }),
  cancelBooking: (slug: string, id: string, phone: string) =>
    req(`/api/public/shops/${slug}/bookings/${id}/cancel`, { method: 'POST', body: JSON.stringify({ customer_phone: phone }) }),
  exportMe: (shop: string, phone: string, bookingId: string) =>
    req(`/api/me/export?shop=${encodeURIComponent(shop)}&phone=${encodeURIComponent(phone)}&booking_id=${bookingId}`),
  eraseMe: (shop: string, phone: string, bookingId: string) =>
    req(`/api/me/erase?shop=${encodeURIComponent(shop)}&phone=${encodeURIComponent(phone)}&booking_id=${bookingId}`, { method: 'DELETE' }),
  createShop: (body: Record<string, unknown>) =>
    req('/api/shops', { method: 'POST', body: JSON.stringify(body) }),
  login: (shop_slug: string, email: string, password: string) =>
    req('/api/auth/login', { method: 'POST', body: JSON.stringify({ shop_slug, email, password }) }),

  /**
   * Google sign-in — DEFERRED (SPEC 2026-12-01 00:22 PKT). The button is
   * shown in the UI; the endpoint returns 501 GOOGLE_SIGNIN_DEFERRED and
   * no credentials are invented. This function surfaces that honestly.
   */
  googleSignIn: async (): Promise<never> => {
    await req('/api/auth/google', { method: 'POST', body: JSON.stringify({}) });
    throw new Error('Google sign-in is not set up yet.');
  },

  staff: (shopId: string, path: string, opts: RequestInit = {}) =>
    req(`/api/shops/${shopId}${path}`, opts),
};

export function gbp(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

export function getSession(): { token: string; shop: Shop; user: { name: string; role: string; barber_id?: string | null } } | null {
  try {
    const raw = localStorage.getItem('barber_session');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
