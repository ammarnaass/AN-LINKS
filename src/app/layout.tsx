import React from "react";
import type { Metadata } from "next";
import {
  Cairo,
  Tajawal,
  IBM_Plex_Sans_Arabic,
  Almarai,
  Readex_Pro,
} from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/features/auth";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { hasNextAuthSessionCookie } from "@/features/auth/server";
import { cookies } from "next/headers";
import {
  I18nProvider,
  LOCALE_COOKIE_NAME,
  normalizeLocale,
  getDirection,
  getFontClass,
  getDictionary,
} from "@/shared/i18n";
import { CookieConsentBanner, PwaInstallPrompt } from "@/shared/ui";
import { UserCurrencyProvider } from "@/shared/currency/UserCurrencyProvider";
import { getActiveCurrencyCatalog, toPublicCurrencyDTO } from "@/shared/server/currency-catalog.server";
import { CURRENCY_COOKIE_NAME, resolveEffectiveCurrencyAsync } from "@/shared/server/currency-preference.server";
import { NotificationToastContainer } from "@/features/notifications";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-cairo",
});

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "700", "800", "900"],
  display: "swap",
  variable: "--font-tajawal",
});

const plex = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
  variable: "--font-plex",
});

const almarai = Almarai({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "700", "800"],
  display: "swap",
  variable: "--font-almarai",
});

const readex = Readex_Pro({
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-readex",
});

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
  const dict = getDictionary(locale);
  const title = `AN LINKS | ${dict.common.tagline}`;
  return {
    metadataBase: new URL(process.env.NEXTAUTH_URL || "https://anlinks.dev"),
    title,
    description: dict.hero.subtitle,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: "/favicon.svg",
      shortcut: "/favicon.svg",
      apple: "/logo-icon.svg",
    },
    openGraph: {
      title,
      description: dict.hero.subtitle,
      images: [{ url: "/og-image.svg", width: 1200, height: 630, alt: "AN LINKS Platform" }],
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const session = hasNextAuthSessionCookie(cookieStore)
    ? await getServerSession(authOptions)
    : null;
  const rawLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const initialLocale = normalizeLocale(rawLocale);
  const initialDir = getDirection(initialLocale);
  const initialFontClass = getFontClass(initialLocale);

  const cookieCurrency = cookieStore.get(CURRENCY_COOKIE_NAME)?.value || null;
  const currencyCatalog = await getActiveCurrencyCatalog();
  const currencyResolution = await resolveEffectiveCurrencyAsync({
    catalog: currencyCatalog,
    userId: session?.user?.id,
    cookieCurrency,
  });
  const initialCurrencyDtos = currencyCatalog.currencies.map(toPublicCurrencyDTO);

  return (
    <html
      lang={initialLocale}
      dir={initialDir}
      className={`dark ${initialFontClass} ${cairo.variable} ${tajawal.variable} ${plex.variable} ${almarai.variable} ${readex.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var mode = localStorage.getItem('theme_mode') || 'dark';
                  if (mode === 'dark') {
                    document.documentElement.classList.add('dark');
                    document.documentElement.classList.remove('light');
                  } else {
                    document.documentElement.classList.add('light');
                    document.documentElement.classList.remove('dark');
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router root layout replaces pages/_document.js */}
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={`${initialFontClass} antialiased min-h-screen bg-surface-container-lowest text-on-surface selection:bg-primary-container selection:text-on-primary-container`}>
        <AuthProvider session={session}>
          <I18nProvider initialLocale={initialLocale}>
            <UserCurrencyProvider
              initialCurrencyCode={currencyResolution.effectiveCurrency}
              initialBaseCurrency={currencyResolution.baseCurrency}
              initialCurrencies={initialCurrencyDtos}
            >
              {children}
              <CookieConsentBanner />
              <NotificationToastContainer />
              <PwaInstallPrompt />
            </UserCurrencyProvider>
          </I18nProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
