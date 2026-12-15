import "./globals.css";
import { ThemeProvider } from "./theme-provider";
import {AccountProvider} from "./account/provider";
import { Navigation } from "./navigation";
export const metadata = {
  title: "Falsovane",
  applicationName: "Falsovane",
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
          <AccountProvider><Navigation />
          <div className="pages">{children}</div></AccountProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
