"use client";
import { useSyncExternalStore } from "react";
import { i18n } from "./index";

/** Active texts (`m`), formatters (`fmt`) and locale; re-renders when the language changes. */
export const useI18n = () => useSyncExternalStore(i18n.subscribe, i18n.get, i18n.get);
