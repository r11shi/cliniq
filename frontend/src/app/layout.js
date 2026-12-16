import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/lib/strings";
import Header from "@/components/Header";

export const metadata = {
  title: "ClinIQ — Pre-consultation clinical copilot",
  description:
    "Lab report + symptoms in English, Hindi or Marathi → red flags, guideline findings, calibrated risk estimates and a cited doctor brief.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased min-h-screen">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <LanguageProvider>
            <Header />
            <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">{children}</main>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
