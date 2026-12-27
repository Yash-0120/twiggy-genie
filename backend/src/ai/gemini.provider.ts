import { createGoogleGenerativeAI } from "@ai-sdk/google";

import { aiConfig } from "./ai.config.js";

const google = createGoogleGenerativeAI({
  apiKey: aiConfig.apiKey,
});

export function getGenieModel(modelName: string) {
  return google(modelName);
}

export const genieModel = getGenieModel(aiConfig.model);
