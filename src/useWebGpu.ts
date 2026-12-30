import { useEffect, useState } from 'react';

interface Gpu {
  requestAdapter: () => Promise<{ requestDevice: () => Promise<{ destroy: () => void }> } | null>;
}

async function askForWebGpu() {
  if (!('gpu' in navigator)) return false;
  const adapter = await (navigator.gpu as Gpu).requestAdapter();
  if (!adapter) return false;
  // Chrome can need seconds until the graphics card is free again after another page. The charts start when it is.
  (await adapter.requestDevice()).destroy();
  return true;
}

/** Whether this browser can draw with WebGPU, undefined until it has answered. */
export function useWebGpu() {
  const [found, setFound] = useState<boolean>();

  useEffect(() => {
    let mounted = true;
    askForWebGpu().catch(() => false).then(answer => { if (mounted) setFound(answer); });
    return () => { mounted = false; };
  }, []);

  return found;
}
