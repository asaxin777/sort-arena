import type { SortEvent } from "./engine";

export type CustomProgram = { name: string; code: string };
export type CustomSortReply = { tape: SortEvent[]; values: number[] } | { error: string };

export function readCustomProgram(raw: string | null): CustomProgram | null {
  try {
    const value = raw ? JSON.parse(raw) : null;
    if (typeof value?.name === "string" && value.name.trim() && value.name.length <= 32 &&
      typeof value.code === "string" && value.code.trim() && value.code.length <= 12000) {
      return { name: value.name, code: value.code };
    }
  } catch {
    // Ignore invalid data from an older session.
  }
  return null;
}

export function runCustomSort(code: string, input: readonly number[], signal?: AbortSignal): Promise<{ tape: SortEvent[]; values: number[] }> {
  return new Promise((resolve, reject) => {
    if (!code.trim() || code.length > 12000) {
      reject(new Error("請輸入 1～12,000 個字元的程式碼。"));
      return;
    }
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const worker = new Worker(new URL("./playground.worker.ts", import.meta.url), { type: "module" });
    const timeout = window.setTimeout(() => finish(() => reject(new Error("程式執行逾時，請檢查迴圈或遞迴。"))), 6500);
    function finish(callback: () => void) {
      window.clearTimeout(timeout);
      signal?.removeEventListener("abort", abort);
      worker.terminate();
      callback();
    }
    function abort() {
      finish(() => reject(signal?.reason));
    }
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = (event: MessageEvent<CustomSortReply>) => finish(() => {
      if ("error" in event.data) reject(new Error(event.data.error));
      else resolve(event.data);
    });
    worker.onerror = () => finish(() => reject(new Error("無法啟動 Playground 執行環境。")));
    worker.postMessage({ code, input });
  });
}
