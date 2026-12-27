
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BOOTFETE 2K27 | Organizer Portal",
  description:
    "Organizer portal for BOOTFETE 2K27 symposium and quiz management.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
