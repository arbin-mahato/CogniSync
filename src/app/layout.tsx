import "./globals.css";

export const metadata = {
  title: 'Nitro Bot AI',
  description: 'Grok-style AI Chat Interface',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="h-full">
      <body className="bg-white text-black font-sans h-full m-0 p-0 antialiased">
        {children}
      </body>
    </html>
  )
}
