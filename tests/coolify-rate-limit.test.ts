import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, describe, it } from "node:test";
import { CoolifyClient } from "@/providers/deployment/coolify/coolify-client";

describe("Coolify: limite de requisições (429)", () => {
  let hits = 0;
  let failFirst = 2;
  const server = createServer((req, res) => {
    hits++;
    if (failFirst > 0) {
      failFirst--;
      res.statusCode = 429;
      res.setHeader("retry-after", "0");
      res.end("{}");
      return;
    }
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ version: "4.0" }));
  });
  after(() => server.close());

  it("reenvia após 429 e depois reaproveita GET idêntico feito em seguida", async () => {
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const { port } = server.address() as { port: number };
    const client = new CoolifyClient(`http://127.0.0.1:${port}`, "token-abcdefgh", "Coolify");
    const [a, b] = await Promise.all([client.getVersion(), client.getVersion()]);
    assert.deepEqual(a, { version: "4.0" });
    assert.deepEqual(b, a);
    assert.equal(hits, 3); // 2 × 429 + 1 sucesso; o segundo GET compartilhou a chamada
  });

  it("desiste depois de algumas tentativas e devolve o erro 429 claro", async () => {
    failFirst = 99;
    hits = 0;
    const { port } = server.address() as { port: number };
    const client = new CoolifyClient(`http://127.0.0.1:${port}`, "token-zzzzzzzz", "Coolify");
    await assert.rejects(client.getVersion(), /rate limiting/);
    assert.equal(hits, 4);
  });
});
