import React from "react";
import { AuthSideBanner } from "@/features/auth";
import { ThemeToggle, BrandLogo } from "@/shared/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-cairo" dir="rtl">
      {/* Top Bar */}
      <header className="max-w-7xl w-full mx-auto p-4 sm:px-8 flex items-center justify-between">
        <BrandLogo href="/" variant="minimal" size="sm" />
        <ThemeToggle />
      </header>

      {/* Main Split Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 flex items-center justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 xl:gap-16 w-full items-center">
          <div className="flex justify-center lg:justify-end">{children}</div>
          <AuthSideBanner />
        </div>
      </main>
    </div>
  );
}
