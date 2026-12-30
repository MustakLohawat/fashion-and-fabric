import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErpProvider, useErp } from './context/ErpContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import AppShell from './components/AppShell';
import SignInScreen from './components/SignInScreen';
import Dashboard from './pages/Dashboard';
import Pos from './pages/Pos';
import Products from './pages/Products';
import Brands from './pages/Brands';
import Offers from './pages/Offers';
import PurchasePage from './pages/Purchase';
import Stock from './pages/Stock';
import Transfers from './pages/Transfers';
import Returns from './pages/Returns';
import Parties from './pages/Parties';
import Accounts from './pages/Accounts';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

function ErpRouter() {
  const { user, authReady } = useErp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#EEF6FB] flex items-center justify-center">
        <div className="text-sm font-semibold text-slate-600">Loading Fashion &amp; Fabric ERP...</div>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/pos" element={<Pos />} />
        <Route path="/products" element={<Products />} />
        <Route path="/brands" element={<Brands />} />
        <Route path="/offers" element={<Offers />} />
        <Route path="/purchase" element={<PurchasePage />} />
        <Route path="/stock" element={<Stock />} />
        <Route path="/transfers" element={<Transfers />} />
        <Route path="/returns" element={<Returns />} />
        <Route path="/customers" element={<Parties kind="CUSTOMER" />} />
        <Route path="/suppliers" element={<Parties kind="SUPPLIER" />} />
        <Route path="/accounts" element={<Accounts />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <BrowserRouter>
          <ErpRouter />
        </BrowserRouter>
      </ErpProvider>
    </ErrorBoundary>
  );
}
