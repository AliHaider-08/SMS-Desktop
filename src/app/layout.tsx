import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "School Manager — School Management System",
  description: "Complete school management: student fees, teacher salaries, attendance, exams, timetable and expenses. Protected by product key.",
  keywords: ["School Management", "Fees", "Salary", "Attendance", "Exams", "Timetable", "Expenses"],
  authors: [{ name: "School Manager" }],
  icons: {
    icon: [{ url: "/ncs-logo.jpg", type: "image/jpeg" }],
    shortcut: "/ncs-logo.jpg",
    apple: "/ncs-logo.jpg",
  },
};

export const viewport: Viewport = {
  themeColor: "#059669",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased bg-background text-foreground font-sans">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
