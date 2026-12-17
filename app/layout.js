import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", weight: ["500", "700", "800"] });
// Figtree: clear on a projector, and its zero has no slash (unlike Atkinson Hyperlegible).
const body = Figtree({ subsets: ["latin"], variable: "--font-body", weight: ["400", "600", "700"] });

export const metadata = {
  title: "Room GPT",
  description: "Join the room and see how RAG answers questions about the people in it.",
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#15193B" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
