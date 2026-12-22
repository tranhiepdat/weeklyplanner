import { createContext, useContext } from "react";

export const SkinContext = createContext("cozy");
export const useSkin = () => useContext(SkinContext);
export const illustrated = (theme) => theme !== "cozy" && theme !== "cutie";

export const scene = (theme) => "/scenes/" + theme + ".svg";
