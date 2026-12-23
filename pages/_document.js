import { collection, defaultSkin, wellbeing } from "../lib/skin";
import { Head, Html, Main, NextScript } from "next/document";

// Apply the stored palette before first paint, including while React loads.
const skin = `try {
  const key = localStorage.getItem("dat-theme") || ${JSON.stringify(defaultSkin)}
  document.documentElement.dataset.skin = key
  if (${JSON.stringify(Object.keys({ ...collection, ...wellbeing }))}.includes(key)) document.documentElement.setAttribute("data-collection", "")
  if (${JSON.stringify(Object.keys(wellbeing))}.includes(key)) document.documentElement.setAttribute("data-wellbeing", "")
} catch {}`;

export default function Document() {
  return (
    <Html lang="vi" suppressHydrationWarning>
      <Head />
      <body>
        <script dangerouslySetInnerHTML={{ __html: skin }} />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
