import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const navigationButtons = [
  {
    name: "Home",
    link: "/"
  },
  {
    name: "Progressions",
    link: "/progressions"
  }
];

export const metadata: Metadata = {
  title: "Repo Progression",
  description: "The one-stop place for team repo management",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <header className="border-b border-border bg-card">
          <nav
            aria-label="Main navigation"
            className="flex h-16 items-center justify-between px-5 sm:px-8"
          >
            <div className="flex items-center gap-2">
              {navigationButtons.map(({ name, link }) => (
                <Link
                  href={link}
                  key={name}
                  className={buttonVariants({ variant: "ghost", className: "h-10 px-4" })}
                >
                  {name}
                </Link>
              ))}
            </div>
            
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className={buttonVariants({ className: "h-10 px-4" })}
              >
                Log In
              </Link>

              <Link
                href="/signup"
                className={buttonVariants({ className: "h-10 px-4" })}
              >
                Sign Up
              </Link>
            </div>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
