/**
 * Strict allowlist of the 6 image models authorized for ScriptShot V1.
 * No video models or unauthorized endpoints may be called through the server.
 */

export type ModelTask = "text-to-image" | "image-to-image";

export interface AllowedModel {
  id: string;
  label: string;
  shortLabel: string;
  task: ModelTask;
  description: string;
  tier: "fast" | "balanced" | "quality";
}

export const ALLOWED_MODELS: readonly AllowedModel[] = [
  {
    id: "fal-ai/flux/schnell",
    label: "FLUX Schnell",
    shortLabel: "FLUX Schnell",
    task: "text-to-image",
    description: "Fastest & lowest cost — great for quick drafts",
    tier: "fast",
  },
  {
    id: "fal-ai/flux/dev",
    label: "FLUX Dev",
    shortLabel: "FLUX Dev",
    task: "text-to-image",
    description: "Higher detail & prompt adherence",
    tier: "balanced",
  },
  {
    id: "google/nano-banana-2.1",
    label: "Nano Banana 2.1",
    shortLabel: "Nano Banana",
    task: "text-to-image",
    description: "Versatile creative generation by Google",
    tier: "quality",
  },
  {
    id: "openai/gpt-image-2",
    label: "GPT Image 2",
    shortLabel: "GPT Image 2",
    task: "text-to-image",
    description: "Strong text rendering & complex compositions",
    tier: "quality",
  },
  {
    id: "google/nano-banana-2.1/edit",
    label: "Nano Banana 2.1 Edit",
    shortLabel: "Nano Banana Edit",
    task: "image-to-image",
    description: "Edit or restyle an attached image",
    tier: "quality",
  },
  {
    id: "openai/gpt-image-2/edit",
    label: "GPT Image 2 Edit",
    shortLabel: "GPT Image Edit",
    task: "image-to-image",
    description: "Precision edits on an attached image",
    tier: "quality",
  },
] as const;

export const DEFAULT_GENERATE_MODEL_ID = "fal-ai/flux/schnell";
export const DEFAULT_EDIT_MODEL_ID = "google/nano-banana-2.1/edit";

export const ALLOWED_MODEL_IDS = new Set(ALLOWED_MODELS.map((m) => m.id));

export function getAllowedModel(id: string | undefined | null): AllowedModel | undefined {
  if (!id) return undefined;
  return ALLOWED_MODELS.find((m) => m.id === id);
}

export function isAllowedModelId(id: string | undefined | null): id is string {
  return typeof id === "string" && ALLOWED_MODEL_IDS.has(id);
}
