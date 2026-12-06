import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { Shell } from "@/components/shell";
import { Toaster } from "@/components/toaster";

export const metadata: Metadata = {
  title: "FEFO Inventory — first-expired, first-out control tower",
  description:
    "Web app for batch-level inventory control: FEFO picking, expiry radar, write-offs and an auditable movement ledger.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-full font-sans antialiased">
        <StoreProvider>
          <Shell>{children}</Shell>
          <Toaster />
        </StoreProvider>
      </body>
    </html>
  );
}
