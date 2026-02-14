import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";

// Hooks
import useAuth from "@/hooks/useAuth";

// Pages
import LandingPage from "@/pages/LandingPage";
import PublicAboutPage from "@/pages/PublicAboutPage";
import AboutPage from "@/pages/AboutPage";
import Dashboard from "@/pages/Dashboard";
import SettingsPage from "@/pages/SettingsPage";
import RepositoryDetail from "@/pages/RepositoryDetail";
import ScanDetail from "@/pages/ScanDetail";
import AuthCallback from "@/pages/AuthCallback";
import PricingPage from "@/pages/PricingPage";
import PaymentSuccess from "@/pages/PaymentSuccess";

// Components
import ProtectedRoute from "@/components/common/ProtectedRoute";

function App() {
  const { user, loading, login, logout, checkAuth, refreshUser } = useAuth();

  return (
    <div className="App">
      <Toaster
        position="top-right"
        richColors
        toastOptions={{
          style: {
            background: '#000',
            border: '1px solid rgba(34, 211, 238, 0.3)',
            color: '#22d3ee'
          }
        }}
      />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <LandingPage onLogin={login} />} />
          <Route path="/about-public" element={<PublicAboutPage />} />
          <Route path="/auth/callback" element={<AuthCallback onAuthSuccess={checkAuth} />} />
          <Route path="/dashboard" element={
            <ProtectedRoute user={user} loading={loading}>
              <Dashboard user={user} onLogout={logout} />
            </ProtectedRoute>
          } />
          <Route path="/repository/:repoId" element={
            <ProtectedRoute user={user} loading={loading}>
              <RepositoryDetail user={user} onLogout={logout} />
            </ProtectedRoute>
          } />
          <Route path="/scan/:scanId" element={
            <ProtectedRoute user={user} loading={loading}>
              <ScanDetail user={user} onLogout={logout} />
            </ProtectedRoute>
          } />
          <Route path="/settings" element={
            <ProtectedRoute user={user} loading={loading}>
              <SettingsPage user={user} onLogout={logout} />
            </ProtectedRoute>
          } />
          <Route path="/about" element={
            <ProtectedRoute user={user} loading={loading}>
              <AboutPage user={user} onLogout={logout} />
            </ProtectedRoute>
          } />
          <Route path="/pricing" element={
            <ProtectedRoute user={user} loading={loading}>
              <PricingPage user={user} onLogout={logout} refreshUser={refreshUser} />
            </ProtectedRoute>
          } />
          <Route path="/payment/success" element={
            <ProtectedRoute user={user} loading={loading}>
              <PaymentSuccess refreshUser={refreshUser} />
            </ProtectedRoute>
          } />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
