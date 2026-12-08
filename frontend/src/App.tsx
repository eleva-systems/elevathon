import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { MonitorShell } from "@/components/layout/MonitorShell";
import { AuthProvider } from "@/contexts/AuthContext";
import { AdminPage } from "@/pages/AdminPage";
import { ComplaintsPage } from "@/pages/ComplaintsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { LoginPage } from "@/pages/LoginPage";
import { MapPage } from "@/pages/MapPage";

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <MonitorShell>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/mapa" element={<MapPage />} />
            <Route path="/relatos" element={<ComplaintsPage />} />
            <Route path="/denuncias" element={<Navigate to="/relatos" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/administracao" element={<AdminPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </MonitorShell>
        <Toaster position="top-right" richColors closeButton />
      </AuthProvider>
    </BrowserRouter>
  );
}
