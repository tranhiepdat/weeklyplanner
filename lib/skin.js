import { createContext, useContext } from "react";

export const SkinContext = createContext("cozy");
export const useSkin = () => useContext(SkinContext);
export const illustrated = (theme) => theme !== "cozy" && theme !== "cutie";

// Separate document URLs keep Chromium from freezing a live SVG when the
// same artwork also appears as a static thumbnail in the picker.
export const scene = (theme, live = false) => "/scenes/" + theme + ".svg" + (live ? "?motion=1#live" : "");
