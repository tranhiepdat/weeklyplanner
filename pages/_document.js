import { Head, Html, Main, NextScript } from "next/document";

// Apply the stored palette before first paint, including while React loads.
const skin = `try {
  const key = localStorage.getItem("dat-theme")
  if (key) document.documentElement.dataset.skin = key
} catch {}`;

export default function Document() {
  return (
    <Html lang="vi">
      <Head />
      <body>
        <script dangerouslySetInnerHTML={{ __html: skin }} />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
