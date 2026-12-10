import { isMobileApp } from '@/lib/mobile';
import { initAccount, useAccount } from '@/lib/account';
import { localMode } from '@/lib/local-mode';
import { useEffect } from 'react';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, HashRouter, Navigate, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";

const Router = (import.meta.env.MODE === 'extension' || isMobileApp) ? HashRouter : BrowserRouter;

const queryClient = new QueryClient();

const AccountIndex = () => {
  const account = useAccount();
  useEffect(() => { if (localMode) initAccount(); }, []);
  if (localMode && !account.ready) return <p className="p-8">Opening OrganizeMe…</p>;
  return <Index key={account.user?.id || 'guest'} />;
};
const App = () => (
  <QueryClientProvider client={queryClient}>
    <Toaster />
    <Sonner duration={5000} />
    <Router>
      <Routes>
        <Route path="/" element={<AccountIndex />} />
        <Route path="/auth" element={localMode ? <Navigate to="/" replace /> : <Auth />} />
        <Route path="/reset-password" element={localMode ? <Navigate to="/" replace /> : <ResetPassword />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  </QueryClientProvider>
);

export default App;
