import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Property Intelligence | Property information, made clearer",
  description: "Search property information by person, parcel, or document reference. Informational records with clear sources and limitations."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
