import { useSyncExternalStore } from "react";

const KEY = "scrap.presentations-enabled";
const EVENT = "scrap:presentations-enabled";
let snapshot = typeof localStorage === "undefined" ? true : localStorage.getItem(KEY) !== "false";

function read() {
  if (typeof localStorage === "undefined") return true;
  return localStorage.getItem(KEY) !== "false";
}
function subscribe(callback: () => void) {
  const update = () => { snapshot = read(); callback(); };
  window.addEventListener(EVENT, update);
  window.addEventListener("storage", update);
  return () => { window.removeEventListener(EVENT, update); window.removeEventListener("storage", update); };
}
export function usePresentationsEnabled() {
  return useSyncExternalStore(subscribe, () => snapshot, () => true);
}
export function setPresentationsEnabled(enabled: boolean) {
  snapshot = enabled;
  localStorage.setItem(KEY, String(enabled));
  window.dispatchEvent(new Event(EVENT));
}
export function initializePresentationsEnabled() {
  snapshot = read();
}
