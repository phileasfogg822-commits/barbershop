/**
 * Privacy notice. The controller is the SHOP's legal name (passed in by
 * the shop page when viewed from a shop; the platform default is shown
 * here). Hosting location is the ACTUAL location: Kuala Lumpur, Malaysia
 * — NOT London — until a move really happens (SPEC §4, 2026-11-30 decision).
 */
export default function Privacy() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold">Privacy notice</h1>
      <p className="mt-2 text-sm text-stone-500">Last updated: 1 December 2026</p>

      <h2 className="mt-6 text-xl font-bold">Who is in charge of your data</h2>
      <p className="mt-2">
        The controller for your booking data is the barber shop you book with — its legal name is
        shown on that shop&rsquo;s page, and you can contact the shop by the email shown there.
        This platform only hosts the booking system on the shop&rsquo;s behalf.
      </p>

      <h2 className="mt-6 text-xl font-bold">Where your data lives</h2>
      <p className="mt-2">
        Your data is stored on our own server in <strong>Kuala Lumpur, Malaysia</strong>. That means
        UK customer data is stored outside the UK/EEA. Safeguards: encrypted connections (TLS),
        passwords stored as one-way hashes, and role-limited access — a barber only sees their own
        bookings, and customer phone numbers are never shown on public pages.
      </p>

      <h2 className="mt-6 text-xl font-bold">What we collect and why</h2>
      <ul className="mt-2 list-disc pl-6">
        <li>Name and phone number — to run your booking and contact you about it.</li>
        <li>Your consent tick and when you gave it — to prove the booking was lawful.</li>
        <li>WhatsApp reminder opt-in (separate) — only if you tick it. Your booking phone number is <strong>not</strong> marketing consent.</li>
      </ul>

      <h2 className="mt-6 text-xl font-bold">WhatsApp</h2>
      <p className="mt-2">
        We only message you on WhatsApp if you booked and opted in to reminders. We never send
        marketing messages or broadcasts on WhatsApp, and we only reply inside the service window.
        Every WhatsApp send is logged for audit.
      </p>

      <h2 className="mt-6 text-xl font-bold">How long we keep it</h2>
      <p className="mt-2">
        Bookings and customer records are kept for 24 months after your last visit (the shop can
        set a different period in its settings), then deleted or anonymised. No automated deletion
        runs yet — the shop reviews and sweeps old records manually and logs it.
      </p>

      <h2 className="mt-6 text-xl font-bold">Your rights</h2>
      <p className="mt-2">
        You can ask for a copy of your data or for it to be erased — use <a className="underline" href="/my-bookings">My bookings</a> with
        your booking reference and phone number, or contact the shop directly. Past bookings stay in
        the shop&rsquo;s accounts in anonymised form. You can complain to the UK Information
        Commissioner&rsquo;s Office (ICO) if you think your data has been handled badly.
      </p>

      <h2 className="mt-6 text-xl font-bold">Trackers</h2>
      <p className="mt-2">
        None. No Google Analytics, no Meta Pixel, no third-party fonts, no cookies for visitors.
        Fonts are system fonts or hosted on our own domain.
      </p>
    </div>
  );
}
