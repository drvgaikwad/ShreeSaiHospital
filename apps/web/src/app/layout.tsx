import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "BhoomiTrace | Property Intelligence", description: "Evidence-led property discovery, document research and intelligence for India." };
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
