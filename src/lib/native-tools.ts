import { registerPlugin, PluginListenerHandle } from '@capacitor/core';
export const NativeTools = registerPlugin<{
  takeShare(): Promise<{text?: string; title?: string}>;
  addListener(event: 'shareReceived', callback: () => void): Promise<PluginListenerHandle>;
  saveBackup(options: {data: string}): Promise<{cancelled?: boolean}>;
  openBackup(): Promise<{cancelled?: boolean; data?: string}>;
}>('OrganizeMe');

export function sharedLink(text: string, title?: string) {
  // eslint-disable-next-line no-control-regex -- Strip unsafe filename control characters.
  const match = text.match(/https?:\/\/[^\s<>"\u0000-\u001f]+/i);
  if (!match) return null;
  const url = match[0].replace(/[.,;!?)]+$/, '');
  try { const parsed = new URL(url); return {url: parsed.href, name: title?.trim() || parsed.hostname}; }
  catch { return null; }
}
