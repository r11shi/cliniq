import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/lib/strings";
import AppShell from "@/components/AppShell";

export const metadata = {
  title: "ClinIQ · Asha, your visit-prep guide",
  description:
    "Chat in English, Hindi or Marathi. Upload a lab report. ClinIQ checks warning signs, explains your values, asks the questions your doctor will ask, and hands your doctor a brief where every line is sourced.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <LanguageProvider>
            <AppShell>{children}</AppShell>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
