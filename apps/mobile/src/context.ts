import { createContext, useContext } from "react";
import type { Account, Grant, Range, Requester, Session } from "./contracts";
import type { Page } from "./core";
export const light = {
  bg: "#f3f6f4",
  ink: "#102f30",
  muted: "#526769",
  card: "#ffffff",
  line: "#d6e3dd",
  accent: "#006657",
  action: "#083f3a",
  on: "#c4ffae",
};
export const dark = {
  bg: "#091d1e",
  ink: "#eff8f1",
  muted: "#b1c6be",
  card: "#142e30",
  line: "#325051",
  accent: "#9eebc2",
  action: "#c4ffae",
  on: "#083f3a",
};
export const Palette = createContext(light);
export const Scope = createContext(
  {} as {
    a: Account;
    user: Session;
    grant: Grant;
    api: Requester;
    base: string;
    p: Range;
    now: string;
    demo: boolean;
    hidden: boolean;
    fmt: (n?: number | null) => string;
    go: (s: Page) => void;
    filter: (category?: string, merchant?: string) => void;
    refresh: () => void;
    budget?: number;
    setBudget: (v: number) => void;
  },
);
export const useScope = () => useContext(Scope);
export const usePalette = () => useContext(Palette);
