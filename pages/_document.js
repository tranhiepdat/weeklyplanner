import { collection, defaultSkin, skinKeys, wellbeing } from "../lib/skin";
import { Head, Html, Main, NextScript } from "next/document";

// Apply the stored palette before first paint, including while React loads.
const skin = `try {
  const saved = localStorage.getItem("dat-theme")
  const keys = ${JSON.stringify(skinKeys)}
  const key = Object.hasOwn(keys, saved) ? keys[saved] : ${JSON.stringify(defaultSkin)}
  document.documentElement.dataset.skin = key
  if (${JSON.stringify(Object.keys({ ...collection, ...wellbeing }))}.includes(key)) document.documentElement.setAttribute("data-collection", "")
  if (${JSON.stringify(Object.keys(wellbeing))}.includes(key)) document.documentElement.setAttribute("data-wellbeing", "")
  if (saved !== key && Object.hasOwn(keys, saved)) localStorage.setItem("dat-theme", key)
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
