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
import FullPageStatus from "@/components/common/FullPageStatus";
import ProtectedRoute from "@/components/common/ProtectedRoute";

function App() {
  const { user, loading, login, logout, checkAuth, refreshUser } = useAuth();

  return (
    <div>
      <Toaster
        position="bottom-center"
        theme="dark"
        toastOptions={{
          style: {
            background: 'var(--panel)',
            border: '1px solid #35535c',
            color: 'var(--fog)',
            fontFamily: '"Archivo Variable", sans-serif',
            fontSize: '0.9375rem'
          }
        }}
      />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={
            user ? <Navigate to="/dashboard" replace />
              // Someone returning with a session shouldn't see the landing page flash by.
              : loading && localStorage.getItem('gitkeeper_token') ? <FullPageStatus title="Loading GitKeeper" />
              : <LandingPage onLogin={login} />
          } />
          <Route path="/about-public" element={<PublicAboutPage />} />
          <Route path="/auth/callback" element={<AuthCallback onAuthSuccess={checkAuth} />} />
          <Route path="/dashboard/:view?" element={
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
              <PricingPage user={user} onLogout={logout} />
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
