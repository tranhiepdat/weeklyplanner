import { createContext, useContext } from "react";

export const collection = {
  radish: "Apple Picnic",
  apple: "Apple Web",
  meadow: "Meadow",
  ribbon: "Ribbon",
  radar: "Orbit FM",
  flight: "Skyline",
};
export const inCollection = (key) => Object.hasOwn(collection, key);

export const SkinContext = createContext("cozy");
export const useSkin = () => useContext(SkinContext);
export const illustrated = (theme) => !["cozy", "cutie", "radish", "ribbon"].includes(theme);

// Separate document URLs keep Chromium from freezing a live SVG when the
// same artwork also appears as a static thumbnail in the picker.
export const scene = (theme, live = false) => "/scenes/" + theme + ".svg" + (live ? "?motion=1#live" : "");
