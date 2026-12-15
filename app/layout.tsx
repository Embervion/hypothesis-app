import "./globals.css";
import { ThemeProvider } from "./theme-provider";
import { Navigation } from "./navigation";
export const metadata = {
  title: "Hypothesis",
  description:
    "Document and explore scientific hypotheses and replication results.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <Navigation />
          <div className="pages">{children}</div>
        </ThemeProvider>
      </body>
    </html>
  );
}
