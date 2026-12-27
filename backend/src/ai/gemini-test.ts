import { generateText, APICallError } from "ai";

import { genieModel } from "./gemini.provider.js";

import { aiConfig } from "./ai.config.js";

async function testGemini() {
  console.log("\nTWIGGY GENIE - AI CONNECTION TEST\n");

  console.log("Model:", aiConfig.model);

  const startTime = Date.now();

  try {
    const result = await generateText({
      model: genieModel,

      system: "You are Genie, an AI food ordering assistant.",

      prompt: "Introduce yourself in one short sentence.",

      maxOutputTokens: 1024,

      maxRetries: 0,
    });

    console.log("\nResponse:", result.text);

    console.log("Latency:", Date.now() - startTime, "ms");

    console.log("Token usage:", result.usage);

    console.log("\nGEMINI CONNECTION SUCCESSFUL");
  } catch (error) {
    console.error("\nGEMINI CONNECTION FAILED");

    if (APICallError.isInstance(error)) {
      console.error("Status code:", error.statusCode);

      console.error("Message:", error.message);

      console.error("Retryable:", error.isRetryable);

      console.error("Response body:", error.responseBody);
    } else if (error instanceof Error) {
      console.error("Error name:", error.name);

      console.error("Message:", error.message);
    } else {
      console.error("Unknown error");
    }

    process.exitCode = 1;
  }
}

testGemini();
