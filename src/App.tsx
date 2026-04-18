import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/AppLayout";
import { AutoRefreshProvider } from "@/context/AutoRefreshContext";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import StoragesPage from "./pages/StoragesPage.tsx";
import HardwarePage from "./pages/HardwarePage.tsx";
import AlertsPage from "./pages/AlertsPage.tsx";
import ReportsPage from "./pages/ReportsPage.tsx";
import SettingsPage from "./pages/SettingsPage.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AutoRefreshProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<Index />} />
              <Route path="/storages" element={<StoragesPage />} />
              <Route path="/storages/:id" element={<StoragesPage />} />
              <Route path="/hardware" element={<HardwarePage />} />
              <Route path="/alarms" element={<AlertsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AutoRefreshProvider>
  </QueryClientProvider>
);

export default App;
