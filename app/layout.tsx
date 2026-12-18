import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NotificationProvider } from "./components/NotificationProvider";
import { ProjectTransitionProvider } from "./components/ProjectTransition";
import { SpeedInsights } from "@vercel/speed-insights/next";
import {
  createPageMetadata,
  DEFAULT_SITE_TITLE,
  SITE_DESCRIPTION,
  SITE_NAME,
} from "./metadata";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  ...createPageMetadata(DEFAULT_SITE_TITLE, SITE_DESCRIPTION),
  applicationName: SITE_NAME,
  title: {
    default: DEFAULT_SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} font-mono ${geistMono.variable} h-full antialiased`}
    >
      
      <body className="min-h-full font-sans tracking-tight flex flex-col">
        <SpeedInsights />
        <NotificationProvider>
          <ProjectTransitionProvider>{children}</ProjectTransitionProvider>
        </NotificationProvider>
      </body>
    </html>
  );
}
