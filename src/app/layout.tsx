import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "CohortStudy OS · Your learning, in sync", description: "A focused study workspace for ambitious learners." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
