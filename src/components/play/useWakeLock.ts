// src/components/play/useWakeLock.ts
// 演奏中に画面が消えないようにする（Screen Wake Lock API。未対応ブラウザでは何もしない）。

import { useEffect } from "react";

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = async () => {
      try {
        const s = await navigator.wakeLock.request("screen");
        if (cancelled) s.release();
        else sentinel = s;
      } catch {
        // 省電力モードなどで拒否されることがある。演奏は続けられるので無視する
      }
    };

    // タブを切り替えるとロックが外れるので、戻ってきたら取り直す
    const onVisible = () => {
      if (document.visibilityState === "visible") request();
    };

    request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      sentinel?.release().catch(() => {});
    };
  }, [active]);
}
