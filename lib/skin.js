import { createContext, useContext } from "react";

export const wellbeing = {
  trail: "Forest Walk",
  tide: "Still Water",
  lime: "Lime",
  haze: "Blue Mist",
  peach: "Peach",
};
export const defaultSkin = "trail";
export const isWellbeing = (key) => Object.hasOwn(wellbeing, key);

export const collection = {
  radish: "Apple Picnic",
  apple: "Apple Web",
  meadow: "Meadow",
  ribbon: "Ribbon",
};
export const classics = {
  cutie: "Cutie",
  light: "Sacred",
  nature: "Nature",
};
const featured = { ...wellbeing, cosmic: "Cosmic" };
export const themeGroups = [
  ["Bộ sưu tập mới", featured],
  ["Tranh minh họa", collection],
  ["Giao diện trước đây", classics],
];
export const themes = { ...featured, ...collection, ...classics };

// Only saved preferences use the retired IDs. Keep the picker and postcards
// on the active keys so a replacement never appears twice.
export const skinKeys = {
  ...Object.fromEntries(Object.keys(themes).map((key) => [key, key])),
  azure: "trail",
  signal: "tide",
  dark: "lime",
  lunar: "peach",
  koi: "cosmic",
  aura: "cosmic",
  radar: "cosmic",
  flight: "cosmic",
  cozy: "radish",
};
export const resolveSkin = (key) => (Object.hasOwn(skinKeys, key) ? skinKeys[key] : defaultSkin);
export const inCollection = (key) => isWellbeing(key) || Object.hasOwn(collection, key);

export const SkinContext = createContext(defaultSkin);
export const useSkin = () => useContext(SkinContext);
export const illustrated = (theme) => !["cutie", "radish", "ribbon"].includes(theme);

// Separate document URLs keep Chromium from freezing a live SVG when the
// same artwork also appears as a static thumbnail in the picker.
export const scene = (theme, live = false) => "/scenes/" + theme + ".svg" + (live ? "?motion=1#live" : "");
