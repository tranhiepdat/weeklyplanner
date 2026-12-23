import Head from "next/head";
import "@fontsource-variable/manrope";
import "@fontsource-variable/nunito";
import "@fontsource-variable/lora";
import "@fontsource-variable/cormorant-garamond";
import "../styles/planner.css";
import "../styles/board.css";
import "../styles/completed.css";
import "../styles/skins.css";
import "../styles/motion.css";
import "../styles/task-hit.css";
import "../styles/art.css";
import "../styles/dock.css";
import "../styles/priority.css";
import "../styles/studio.css";
import "../styles/gestures.css";
import "../styles/ambience.css";
import "../styles/desk.css";
import "../styles/collection.css";
import "../styles/wellbeing.css";
import "../styles/cosmic.css";
import { PlannerProvider } from "../components/PlannerProvider";

export default function App({ Component, pageProps }) {
  return (
    <>
      <Head>
        <title>Weekly Planner · Đạt</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <link rel="icon" href="/apple.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
      </Head>
      <PlannerProvider>
        <Component {...pageProps} />
      </PlannerProvider>
    </>
  );
}
