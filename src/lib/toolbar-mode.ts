import { useSyncExternalStore } from 'react';
export type ToolbarMode = 'dynamic' | 'docked';
export function parseToolbarMode(value: string | null): ToolbarMode { return value === 'docked' ? 'docked' : 'dynamic'; }
const subscribe = (notify: () => void) => { window.addEventListener('scrap:toolbar', notify); window.addEventListener('storage', notify); return () => { window.removeEventListener('scrap:toolbar', notify); window.removeEventListener('storage', notify); }; };
export function setToolbarMode(value: ToolbarMode) { localStorage.setItem('scrap.toolbar', value); window.dispatchEvent(new Event('scrap:toolbar')); }
export function useToolbarMode() { return useSyncExternalStore(subscribe, () => parseToolbarMode(localStorage.getItem('scrap.toolbar')), () => 'dynamic' as ToolbarMode); }
