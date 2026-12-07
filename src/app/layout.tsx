import type { Metadata } from "next";
import "./globals.css";
import { APP_CONFIG } from "@/config/app";
import { AuthProvider } from "@/components/auth/AuthContext";
import { TopNav } from "@/components/layout/TopNav";

export const metadata: Metadata = {
  title: `${APP_CONFIG.name} — ${APP_CONFIG.tagline}`,
  description:
    "Plataforma cívica de monitoramento da qualidade da água, saneamento municipal e denúncias ambientais na Bacia Hidrográfica do Rio Ceará-Mirim (RN).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans antialiased flex flex-col">
        <AuthProvider>
          <TopNav />
          <main className="flex-1">{children}</main>
          <footer className="no-print border-t border-slate-200 bg-white mt-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                <p className="font-semibold text-slate-700">
                  {APP_CONFIG.name} — {APP_CONFIG.committeeName}
                </p>
                <p className="mt-0.5">
                  {APP_CONFIG.dataModeBadge}
                </p>
              </div>
              <div className="flex items-center gap-4 text-slate-500">
                <span>16 Municípios • RN</span>
                <span>•</span>
                <span>Censo IBGE 2022 &amp; SINISA 2024</span>
              </div>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
