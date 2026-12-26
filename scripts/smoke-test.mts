/**
 * Step 0 Smoke Test — verifies your FAL_KEY and inspects the live response shape
 * from the fal Agent SDK (alpha: @fal-ai/client@1.11.0-alpha.4).
 *
 * Run with:
 *   npm run smoke-test
 *
 * Requires FAL_KEY in .env.local (with the AGENT permission preset).
 */

import { createFalClient, isAgentStopped, isAgentTerminal } from "@fal-ai/client";

const falKey = process.env.FAL_KEY?.trim();

if (!falKey) {
  console.error("Missing FAL_KEY. Copy .env.example to .env.local and set your AGENT key.");
  process.exit(1);
}

const client = createFalClient({ credentials: falKey });

async function main() {
  console.log("Submitting test prompt to fal Agent SDK...");
  const startedAt = Date.now();

  const response = await client.agent.run(
    {
      input:
        'Generate a studio product photo of a matte blue ceramic coffee mug on a warm oak table. [Use only text-to-image model "fal-ai/flux/schnell". Image-only mode: do not generate video.]',
      fal: {
        on_ambiguity: "ask",
        generation_settings_overrides: {
          preferredModels: {
            "text-to-image": "fal-ai/flux/schnell",
          },
        },
      },
    },
    {
      onAccepted(accepted) {
        console.log(`Accepted! response_id=${accepted.id} conversation_id=${accepted.fal.conversation_id}`);
      },
    }
  );

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\nFinished in ${elapsedSec}s`);
  console.log("status:", response.status);
  console.log("phase:", response.fal.phase);
  console.log("isTerminal:", isAgentTerminal(response), "isStopped:", isAgentStopped(response));
  console.log("conversation_id:", response.fal.conversation_id);
  console.log("output_text:", response.output_text || "(empty)");
  console.log("artifacts:", response.artifacts.length);
  console.log("pending_inputs:", response.pending_inputs.length);
  console.log("error:", response.error);

  if (response.artifacts.length > 0) {
    console.log("\nArtifact details:");
    console.log(JSON.stringify(response.artifacts, null, 2));
  }

  if (response.pending_inputs.length > 0) {
    console.log("\nPending input requests:");
    console.log(JSON.stringify(response.pending_inputs, null, 2));
  }

  if (response.fal.conversation_id) {
    try {
      const summary = await client.agent.conversations.generationSummary(
        response.fal.conversation_id
      );
      const usd = summary.totalCostNanoUsd / 1_000_000_000;
      console.log(`\nGeneration summary: ${summary.totalCount} items, $${usd.toFixed(4)} USD`);
    } catch (err) {
      console.warn("Could not fetch generationSummary:", err);
    }
  }
}

main().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
