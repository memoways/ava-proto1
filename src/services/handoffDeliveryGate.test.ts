import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createHandoffDeliveryGate } from "./handoffDeliveryGate";
import { HandoffConflictError } from "./sessionHandoff";

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe("handoff delivery gate (latency lot 2)", () => {
  it("holds what the model streams until the write succeeded, then delivers it in order", async () => {
    const write = deferred<string>();
    const heard: string[] = [];
    let clock = 100;
    const gate = createHandoffDeliveryGate<string, string>(write.promise, event => heard.push(event), () => clock);
    gate.push("intent");
    gate.push("Je me souviens");
    await flush();
    expect(heard).toEqual([]);
    clock = 160;
    write.resolve("saved");
    await expect(gate.ready).resolves.toBe("saved");
    expect(heard).toEqual(["intent", "Je me souviens"]);
    gate.push("de la ferme.");
    expect(heard).toEqual(["intent", "Je me souviens", "de la ferme."]);
    expect(gate.heldMs()).toBe(60);
  });

  it("forwards at once when the write finished before the first phrase", async () => {
    const heard: string[] = [];
    const gate = createHandoffDeliveryGate<string, string>(Promise.resolve("saved"), event => heard.push(event));
    await gate.ready;
    gate.push("segment");
    expect(heard).toEqual(["segment"]);
    expect(gate.heldMs()).toBeNull();
  });

  it("a refused write delivers nothing, before or after, and rejects ready", async () => {
    const write = deferred<string>();
    const heard: string[] = [];
    const gate = createHandoffDeliveryGate<string, string>(write.promise, event => heard.push(event));
    gate.push("segment");
    write.reject(new HandoffConflictError());
    await expect(gate.ready).rejects.toBeInstanceOf(HandoffConflictError);
    gate.push("later");
    expect(heard).toEqual([]);
  });

  it("a turn that ended first never delivers what it held", async () => {
    const write = deferred<string>();
    const heard: string[] = [];
    const gate = createHandoffDeliveryGate<string, string>(write.promise, event => heard.push(event));
    gate.push("segment");
    gate.dispose();
    write.resolve("saved");
    await gate.ready;
    gate.push("later");
    expect(heard).toEqual([]);
  });

  it("the page starts the model before its own write ends and awaits the write before any delivery", () => {
    const page = readFileSync(resolve(process.cwd(), "src/pages/IndexPRD4.tsx"), "utf8");
    const start = page.indexOf("const handoffWaitStartedAt");
    const call = page.indexOf("await streamPRD4Turn(", start);
    expect(start).toBeGreaterThan(0);
    expect(call).toBeGreaterThan(start);
    const beforeModel = page.slice(start, call);
    // The previous write is still awaited (order kept); the turn's own write is not.
    expect(beforeModel).toMatch(/await handoffWriteRef\.current\?\.catch/);
    expect(beforeModel).not.toMatch(/await write\b|await ownWrite|await gate\.ready|await handoffGate/);
    // Streamed events pass through the gate, and the batch result waits for it before rendering.
    expect(page.slice(call, call + 200)).toMatch(/handoffGate\.push\(event\)/);
    const afterModel = page.slice(call, page.indexOf("if (!isCurrentTurn()) return;", call));
    expect(afterModel).toMatch(/await handoffGate\.ready/);
  });
});
