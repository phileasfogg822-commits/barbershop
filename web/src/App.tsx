import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Header, Footer } from './components/Layout';
import Landing from './pages/Landing';
import ShopPage from './pages/ShopPage';
import Book from './pages/Book';
import Login from './pages/Login';
import MyBookings from './pages/MyBookings';
import Dashboard from './pages/Dashboard';
import Privacy from './pages/Privacy';
import Setup from './pages/Setup';

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/shop/:slug" element={<ShopPage />} />
            <Route path="/book" element={<Book />} />
            <Route path="/login" element={<Login />} />
            <Route path="/my-bookings" element={<MyBookings />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/setup" element={<Setup />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
