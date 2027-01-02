// Save Worker Manager
// Manages a Web Worker for off-main-thread serialization, compression, and decompression
// Uses Next.js built-in worker bundling (bundles lz-string with the worker)

import { compressToUTF16, decompressFromUTF16, compressToEncodedURIComponent } from 'lz-string';

type PendingRequest = {
  resolve: (value: any) => void;
  reject: (error: Error) => void;
  timeoutId: ReturnType<typeof setTimeout>;
};

let worker: Worker | null = null;
let requestId = 0;
const pendingRequests = new Map<number, PendingRequest>();

/**
 * Initialize the save worker using Next.js worker bundling
 * @returns true if worker was created, false if workers not supported
 */
function initWorker(): boolean {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return false;
  if (worker) return true;
  
  try {
    // Next.js/Webpack bundles the worker file and its dependencies (lz-string)
    // when using new URL() with import.meta.url
    worker = new Worker(new URL('./saveWorker.ts', import.meta.url));
    
    worker.onmessage = (event) => {
      const { type, id, compressed, state, error } = event.data;
      
      const pending = pendingRequests.get(id);
      if (!pending) return;
      
      clearTimeout(pending.timeoutId);
      pendingRequests.delete(id);
      
      if (error) {
        pending.reject(new Error(error));
      } else if (type === 'serialized-compressed') {
        pending.resolve(compressed);
      } else if (type === 'serialized-compressed-uri') {
        pending.resolve(compressed);
      } else if (type === 'compressed-transferred') {
        pending.resolve(compressed);
      } else if (type === 'compressed-transferred-uri') {
        pending.resolve(compressed);
      } else if (type === 'decompressed-parsed') {
        pending.resolve(state);
      }
    };
    
    worker.onerror = (error) => {
      console.error('Save worker error:', error);
      // Reject all pending requests
      pendingRequests.forEach((pending) => {
        clearTimeout(pending.timeoutId);
        pending.reject(new Error('Worker error'));
      });
      pendingRequests.clear();
      // Terminate and clear worker so we fall back to main thread
      worker?.terminate();
      worker = null;
    };
    
    return true;
  } catch (error) {
    console.warn('Failed to create save worker, falling back to main thread:', error);
    return false;
  }
}

// A city is plain JSON. Keep property order and JSON's omission of undefined
// fields, but never stringify a large grid or building list in one frame.
export async function cityJsonParts(state: object & { grid: unknown[] }): Promise<string[]> {
  const parts: string[] = ['{'];
  let start = performance.now();
  for (const [key, value] of Object.entries(state)) {
    const entries = (key === 'grid' || key === 'freeBuildings') && Array.isArray(value) ? value : null;
    const json = entries ? '[' : JSON.stringify(value);
    if (json === undefined) continue;
    if (parts.length > 1) parts.push(',');
    parts.push(JSON.stringify(key), ':', json);
    if (!entries) continue;
    // 地形按行，手建建筑按批。去掉每批数组的外层方括号以保持原始 JSON 字节不变。
    const stride = key === 'grid' ? 1 : 128;
    for (let i = 0; i < entries.length; i += stride) {
      if (i) parts.push(',');
      parts.push(stride === 1 ? JSON.stringify(entries[i]) ?? 'null'
        : JSON.stringify(entries.slice(i, i + stride)).slice(1, -1));
      // Avoid throttled background timers when the tab isn't visible.
      if (((i / stride) % 32 === 31 || performance.now() - start >= 4) &&
          (typeof document === 'undefined' || !document.hidden)) {
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        start = performance.now();
      }
    }
    parts.push(']');
  }
  parts.push('}');
  return parts;
}

export async function serializeAndCompressAsync(state: unknown, options?: { chunkGrid: boolean }): Promise<string> {
  const parts = options?.chunkGrid && state && typeof state === 'object' &&
    'grid' in state && Array.isArray(state.grid)
    ? await cityJsonParts(state as { grid: unknown[] })
    : undefined;
  const fallback = () => compressToUTF16(parts ? parts.join('') : JSON.stringify(state));
  // Try to initialize worker if not already done
  if (!worker && !initWorker()) {
    return fallback();
  }
  
  const id = ++requestId;
  
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      const pending = pendingRequests.get(id);
      if (pending) {
        pendingRequests.delete(id);
        console.warn('Save worker timeout, falling back to main thread');
        try {
          resolve(fallback());
        } catch (error) {
          reject(error);
        }
      }
    }, 15000); // 15 second timeout for larger states
    
    pendingRequests.set(id, { resolve, reject, timeoutId });
    
    try {
      if (parts) {
        // Join in the worker to avoid allocating/encoding the entire JSON string here.
        worker!.postMessage({ type: 'compress-json-parts', id, parts });
        return;
      }
      // PERF: Serialize to JSON string, then encode to ArrayBuffer for zero-copy transfer
      // This avoids the expensive structuredClone that postMessage does on complex objects
      const jsonString = JSON.stringify(state);
      const encoder = new TextEncoder();
      const buffer = encoder.encode(jsonString).buffer;
      
      // Transfer the buffer (zero-copy, ownership moves to worker)
      worker!.postMessage(
        { type: 'compress-transferred', id, buffer },
        [buffer] // Transfer list - buffer ownership moves to worker
      );
    } catch (error) {
      clearTimeout(timeoutId);
      pendingRequests.delete(id);
      try {
        resolve(fallback());
      } catch (fallbackError) {
        reject(fallbackError);
      }
    }
  });
}

/**
 * Decompress and parse a game state using the worker (off main thread)
 * Both LZ-string decompression and JSON.parse happen in the worker
 * Falls back to main thread if worker is not available
 */
export async function decompressAndParseAsync<T = unknown>(compressed: string): Promise<T | null> {
  // Try to initialize worker if not already done
  if (!worker && !initWorker()) {
    // Fallback: decompress and parse on main thread
    try {
      let jsonString = decompressFromUTF16(compressed);
      if (!jsonString || !jsonString.startsWith('{')) {
        if (compressed.startsWith('{')) {
          jsonString = compressed;
        } else {
          return null;
        }
      }
      return JSON.parse(jsonString) as T;
    } catch {
      return null;
    }
  }
  
  const id = ++requestId;
  
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      const pending = pendingRequests.get(id);
      if (pending) {
        pendingRequests.delete(id);
        console.warn('Save worker timeout, falling back to main thread');
        try {
          let jsonString = decompressFromUTF16(compressed);
          if (!jsonString || !jsonString.startsWith('{')) {
            if (compressed.startsWith('{')) {
              jsonString = compressed;
            } else {
              resolve(null);
              return;
            }
          }
          resolve(JSON.parse(jsonString) as T);
        } catch {
          resolve(null);
        }
      }
    }, 15000);
    
    pendingRequests.set(id, { resolve, reject, timeoutId });
    
    try {
      worker!.postMessage({ type: 'decompress-parse', id, compressed });
    } catch (error) {
      clearTimeout(timeoutId);
      pendingRequests.delete(id);
      try {
        let jsonString = decompressFromUTF16(compressed);
        if (!jsonString || !jsonString.startsWith('{')) {
          if (compressed.startsWith('{')) {
            jsonString = compressed;
          } else {
            resolve(null);
            return;
          }
        }
        resolve(JSON.parse(jsonString) as T);
      } catch {
        resolve(null);
      }
    }
  });
}

// Legacy export for backward compatibility
export const compressAsync = (data: string): Promise<string> => {
  return serializeAndCompressAsync(data);
};

/**
 * Serialize and compress for Supabase database (URI-safe encoding)
 * PERF: Uses Transferable ArrayBuffer to avoid expensive structuredClone!
 * Falls back to main thread if worker is not available
 */
export async function serializeAndCompressForDBAsync(state: unknown): Promise<string> {
  // Try to initialize worker if not already done
  if (!worker && !initWorker()) {
    // Fallback: serialize and compress on main thread
    return compressToEncodedURIComponent(JSON.stringify(state));
  }
  
  const id = ++requestId;
  
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      const pending = pendingRequests.get(id);
      if (pending) {
        pendingRequests.delete(id);
        console.warn('Save worker timeout, falling back to main thread');
        try {
          const compressed = compressToEncodedURIComponent(JSON.stringify(state));
          resolve(compressed);
        } catch (error) {
          reject(error);
        }
      }
    }, 15000); // 15 second timeout for larger states
    
    pendingRequests.set(id, { resolve, reject, timeoutId });
    
    try {
      // PERF: Serialize to JSON string, then encode to ArrayBuffer for zero-copy transfer
      const jsonString = JSON.stringify(state);
      const encoder = new TextEncoder();
      const buffer = encoder.encode(jsonString).buffer;
      
      // Transfer the buffer (zero-copy, ownership moves to worker)
      worker!.postMessage(
        { type: 'compress-transferred-uri', id, buffer },
        [buffer]
      );
    } catch (error) {
      clearTimeout(timeoutId);
      pendingRequests.delete(id);
      try {
        const compressed = compressToEncodedURIComponent(JSON.stringify(state));
        resolve(compressed);
      } catch (fallbackError) {
        reject(fallbackError);
      }
    }
  });
}

/**
 * Terminate the worker and clean up resources
 */
export function terminateWorker(): void {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  pendingRequests.forEach((pending) => {
    clearTimeout(pending.timeoutId);
  });
  pendingRequests.clear();
}
