import "./globals.css";
import {Navigation} from "./navigation";
export const metadata={title:"Hypothesis",description:"Document and explore scientific hypotheses and replication results."};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en"><body><Navigation/><div className="pages">{children}</div></body></html>
}
