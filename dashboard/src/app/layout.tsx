import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { ApiStoreProvider } from "@/lib/store-api";
import Shell from "@/components/Shell";

export const metadata: Metadata = {
  title: "Valida — Management Console",
  description: "VALIDA, MB internal management console: payroll, payslips, audit and tax rules.",
};

/**
 * Demo mode exists ONLY behind the explicit APP_MODE=demo flag
 * (PRODUCTION-SPEC §7.6). Every other build is the production build:
 * real API, real auth, no demo data path.
 */
const DEMO = process.env.NEXT_PUBLIC_APP_MODE === "demo";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const Provider = DEMO ? StoreProvider : ApiStoreProvider;
  return (
    <html lang="en">
      <body>
        <Provider>
          <Shell>{children}</Shell>
        </Provider>
      </body>
    </html>
  );
}
