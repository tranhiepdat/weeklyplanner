import { createContext, useContext } from "react";

export const SkinContext = createContext("cozy");
export const useSkin = () => useContext(SkinContext);
export const illustrated = (theme) => theme !== "cozy" && theme !== "cutie";

// The palette fetches compact thumbnails, leaving full-resolution artwork
// for the currently selected theme.
export const scene = (theme, thumbnail = false) =>
  "/scenes/" + theme + (illustrated(theme) ? (thumbnail ? "-thumb.webp" : ".webp") : ".svg");
