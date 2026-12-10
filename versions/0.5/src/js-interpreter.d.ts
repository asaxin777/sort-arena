declare module "js-interpreter" {
  export default class Interpreter {
    constructor(code: string, init: (interpreter: Interpreter, global: object) => void);
    stateStack: { node: { type: string; start: number } }[];
    REGEXP_MODE: number;
    step(): boolean;
    setProperty(target: object, key: string, value: unknown): void;
    createNativeFunction(callback: (...args: number[]) => unknown, constructible: boolean): unknown;
  }
}
