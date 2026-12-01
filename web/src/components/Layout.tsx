import { Link } from 'react-router-dom';

export function Header() {
  return (
    <header className="bg-amber-900 text-amber-50">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-xl font-bold tracking-tight">BarberBook</Link>
        <nav className="flex gap-4 text-sm">
          <Link to="/" className="hover:underline">Find a shop</Link>
          <Link to="/my-bookings" className="hover:underline">My bookings</Link>
          <Link to="/login" className="hover:underline">Sign in</Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t bg-stone-100 text-sm text-stone-600">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <p className="font-bold text-stone-800">BarberBook</p>
          <p className="mt-2">Online booking for barber shops. Live availability, no double-booking, WhatsApp confirmation. Register your shop and fill your chairs.</p>
          <p className="mt-2"><Link to="/privacy" className="underline">Privacy notice</Link></p>
        </div>
        <div>
          <p className="font-bold text-stone-800">Customers</p>
          <ul className="mt-2 space-y-1">
            <li><Link to="/" className="underline">Find a barber shop</Link></li>
            <li><Link to="/my-bookings" className="underline">My bookings</Link></li>
            <li><Link to="/login" className="underline">Customer sign-in with Google</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-bold text-stone-800">Shops</p>
          <ul className="mt-2 space-y-1">
            <li><Link to="/login" className="underline">Shop owner sign-in</Link></li>
            <li><Link to="/login" className="underline">Staff sign-in</Link></li>
            <li><Link to="/setup" className="underline">Open a new shop</Link></li>
          </ul>
        </div>
      </div>
      <p className="border-t px-4 py-3 text-center text-xs">
        Data is hosted in Kuala Lumpur, Malaysia. No trackers, no third-party fonts.
      </p>
    </footer>
  );
}
