import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: 'CogniSync — RAG-Powered Knowledge Assistant',
  description: 'Connect your Outline wiki to a high-performance RAG pipeline. Deploy intelligent chatbots that answer questions with precision and speed.',
  icons: {
    icon: '/favicon.svg',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="h-full">
      <body className="bg-[#09090b] text-white font-sans h-full m-0 p-0 antialiased">
        {children}
      </body>
    </html>
  )
}
