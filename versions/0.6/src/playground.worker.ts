import Interpreter from "js-interpreter";
import type { SortEvent } from "./engine";
import type { CustomSortReply } from "./customSort";

const worker = self as unknown as {
  onmessage: (event: MessageEvent<{ code: string; input: number[] }>) => void;
  postMessage(reply: CustomSortReply): void;
};

worker.onmessage = ({ data: { code, input } }) => {
  const values = [...input];
  const tape: SortEvent[] = [];
  const n = values.length;
  const matchesInput = [...input].sort((a, b) => a - b);
  function index(value: number): number {
    if (!Number.isInteger(value) || value < 0 || value >= n) throw new Error(`索引 ${value} 超出 0～${n - 1}。`);
    return value;
  }
  function number(value: number): number {
    if (!Number.isInteger(value) || value < 1 || value > 100) throw new Error("數值必須是 1～100 的整數。");
    return value;
  }

  try {
    const engine = new Interpreter(code + "\n;sort();", (interpreter, global) => {
      function line(): number {
        for (let i = interpreter.stateStack.length - 1; i >= 0; i--) {
          const node = interpreter.stateStack[i].node;
          if (node.type === "CallExpression" && node.start < code.length) {
            return code.slice(0, node.start).split("\n").length - 1;
          }
        }
        return 0;
      }
      function record(event: SortEvent) {
        if (tape.length >= 30000) throw new Error("超過 30,000 次比較、交換或寫入。");
        tape.push(event);
      }
      const api = {
        size: () => n,
        read: (i: number) => values[index(i)],
        compare: (i: number, j: number) => {
          const a = index(i), b = index(j);
          record({ type: "compare", indices: [a, b], line: line(), message: `比較索引 ${a} 的 ${values[a]} 和索引 ${b} 的 ${values[b]}。` });
          return values[a] - values[b];
        },
        compareValue: (i: number, value: number) => {
          const a = index(i), b = number(value);
          record({ type: "compare", indices: [a, a], line: line(), message: `比較索引 ${a} 的 ${values[a]} 和暫存值 ${b}。` });
          return values[a] - b;
        },
        swap: (i: number, j: number) => {
          const a = index(i), b = index(j);
          if (a === b) return;
          [values[a], values[b]] = [values[b], values[a]];
          record({ type: "swap", indices: [a, b], line: line(), message: `交換索引 ${a} 與 ${b}。` });
        },
        write: (i: number, value: number) => {
          const a = index(i), b = number(value);
          values[a] = b;
          record({ type: "write", index: a, value: b, line: line(), message: `將 ${b} 寫入索引 ${a}。` });
        },
      };
      for (const [name, operation] of Object.entries(api)) {
        interpreter.setProperty(global, name, interpreter.createNativeFunction(operation, false));
      }
    });
    engine.REGEXP_MODE = 0;
    let instructions = 0;
    while (engine.step()) {
      if (++instructions > 900000) throw new Error("已達執行上限，請檢查是否有無限迴圈或過深遞迴。");
    }
    if (values.some((value, i) => value !== matchesInput[i])) {
      throw new Error("結果必須由小到大，並保留原資料中所有數值及出現次數。");
    }

    const line = tape.at(-1)?.line ?? 0;
    tape.push(
      { type: "markSorted", indices: values.map((_, i) => i), line, message: "所有元素已就位。" },
      { type: "done", line, message: "自訂演算法已完成排序。" },
    );
    worker.postMessage({ tape, values });
  } catch (error) {
    worker.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
