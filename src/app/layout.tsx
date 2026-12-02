import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Student Assignment Tracker",
  description: "Local weekly assignment tracker (read-only slice)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
