import { Routes, Route, BrowserRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect, useState } from "react";
import { useUserStore, bootSequence } from "@/store/user-store";
import { LoadingScreen } from "@/components/LoadingScreen";
import { CompareBar } from "@/components/CompareBar";
import { useLocalizationStore } from "@/stores/localization-store";
import { useThemeStore } from "@/stores/theme-store";

import Home from "@/pages/Home";
import Products from "@/pages/Products";
import ProductDetail from "@/pages/ProductDetail";
import Cart from "@/pages/Cart";
import Contact from "@/pages/Contact";
import Account from "@/pages/Account";
import Deals from "@/pages/Deals";
import PCBuilder from "@/pages/PCBuilder";
import Compare from "@/pages/Compare";
import Platinum from "@/pages/Platinum";
import Wishlist from "@/pages/Wishlist";
import Dashboard from "@/pages/Dashboard";
import ManagerPanel from "@/pages/ManagerPanel";
import GatewaySettings from "@/pages/GatewaySettings";
import Bundles from "@/pages/Bundles";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5,
    },
  },
});

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function AuthInit() {
  const { fetchMe } = useUserStore();
  const { loadRates, detectFromIp } = useLocalizationStore();
  const { init: initTheme } = useThemeStore();
  useEffect(() => {
    const base = import.meta.env.BASE_URL || "/";
    bootSequence(base).then(() => fetchMe());
    loadRates();
    detectFromIp();
    initTheme();
  }, [fetchMe, loadRates, detectFromIp, initTheme]);
  return null;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/products" element={<Products />} />
      <Route path="/products/:id" element={<ProductDetail />} />
      <Route path="/cart" element={<Cart />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/account" element={<Account />} />
      <Route path="/deals" element={<Deals />} />
      <Route path="/build" element={<PCBuilder />} />
      <Route path="/compare" element={<Compare />} />
      <Route path="/platinum" element={<Platinum />} />
      <Route path="/wishlist" element={<Wishlist />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/manager" element={<ManagerPanel />} />
      <Route path="/admin/gateways" element={<GatewaySettings />} />
      <Route path="/bundles" element={<Bundles />} />
      <Route path="/bundles/:slug" element={<Bundles />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function App() {
  const [loading, setLoading] = useState(true);

  const handleLoadComplete = () => {
    setLoading(false);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        {loading && <LoadingScreen onComplete={handleLoadComplete} />}
        <BrowserRouter basename={base}>
          <ScrollToTop />
          <AuthInit />
          <AppRoutes />
          <CompareBar />
        </BrowserRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
