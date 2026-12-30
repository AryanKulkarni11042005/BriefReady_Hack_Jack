import type { Metadata } from "next";
import { Source_Sans_3, Source_Serif_4 } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { ServerNotice } from "@/components/ServerNotice";
import { appTitle } from "@/lib/about";
import { AuthProvider } from "@/lib/auth";
import { themeScript } from "@/lib/themeScript";
import "./globals.css";

const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-body" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-title" });

export const metadata: Metadata = {
  title: appTitle,
  description:
    "See what a client's message confirms, leaves unclear or doesn't mention.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${serif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-page focus:p-3"
        >
          Skip to content
        </a>
        <AuthProvider>
          <AuthGate>
            <AppShell>{children}</AppShell>
            <ServerNotice />
          </AuthGate>
        </AuthProvider>
      </body>
    </html>
  );
}
