import { nativePlatform } from '@/lib/nativeApp';
import { isLite } from '@/lib/perf';
import { readStoredUser } from '@/lib/feedClient';
import { bootCrashes } from '@/lib/bootGuard';

/** Раз на добу (і при зміні збірки) шле серверу відомості про збірку та пристрій. Помилки ігноруємо. */
export async function sendAppPing(): Promise<void> {
  try {
    const platform = nativePlatform();
    if (platform === 'web') return;
    const cap: any = (window as any).Capacitor;
    const plugins: string[] = (cap?.PluginHeaders || []).map((h: { name: string }) => h.name);
    let version: string | undefined, build: string | undefined, model: string | undefined, maker: string | undefined, os: string | undefined, webview: string | undefined;
    try { const { App } = await import('@capacitor/app'); const i = await App.getInfo(); version = i.version; build = i.build; } catch { /* немає плагіна */ }
    try { const { Device } = await import('@capacitor/device'); const d: any = await Device.getInfo(); model = d.model; maker = d.manufacturer; os = d.osVersion; webview = d.webViewVersion; } catch { /* немає плагіна */ }
    const day = new Date().toISOString().slice(0, 10);
    const stamp = `${build || plugins.length}-${day}`;
    try { if (localStorage.getItem('svoi_ping') === stamp) return; } catch { /* ignore */ }
    const n: any = navigator;
    await fetch('/api/app/ping', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ uid: readStoredUser()?.id, platform, version, build, plugins: plugins.length, push: plugins.includes('PushNotifications'), lite: isLite(), crashes: bootCrashes(), model, maker, os, webview, mem: n.deviceMemory, cores: n.hardwareConcurrency }),
    });
    try { localStorage.setItem('svoi_ping', stamp); } catch { /* ignore */ }
  } catch { /* діагностика не повинна ламати застосунок */ }
}
