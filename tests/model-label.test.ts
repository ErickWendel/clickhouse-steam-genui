import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { config } from "../config.ts";
import { modelLabel } from "../lib/model-label.ts";

describe("model chip in the header", () => {
  it("turns OpenRouter ids into readable names", () => {
    assert.deepEqual(modelLabel("nvidia/nemotron-3-ultra-550b-a55b:free"), {
      id: "nvidia/nemotron-3-ultra-550b-a55b:free",
      provider: "nvidia",
      name: "Nemotron 3 Ultra",
      free: true,
    });
    assert.equal(
      modelLabel("nvidia/nemotron-3.5-super-vl:free").name,
      "Nemotron 3.5 Super VL",
    );
    assert.equal(modelLabel("anthropic/claude-sonnet-4").free, false);
  });

  it("labels every model in config.ts", () => {
    for (const id of config.llm.models) {
      assert.ok(modelLabel(id).name.length > 0, id);
    }
  });
});
