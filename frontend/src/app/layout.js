import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/fraunces/full.css";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/lib/strings";
import AppShell from "@/components/AppShell";

export const metadata = {
  title: "ClinIQ · Understand your lab report, screen your risk, keep your health record",
  description: "Multilingual AI health assistant: explains blood reports against medical guidelines, screens risk for diabetes, hypertension, heart disease, stroke and asthma with calibrated ML, and keeps a shareable health record.",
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
