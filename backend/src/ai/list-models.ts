import "dotenv/config";

interface GeminiModel {
  name: string;
  displayName: string;
  supportedGenerationMethods?: string[];
}

interface ModelsResponse {
  models?: GeminiModel[];
  nextPageToken?: string;
}

async function listModels(): Promise<void> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  if (!apiKey) {
    throw new Error("Gemini API key is missing from .env");
  }

  console.log("\nTWIGGY GENIE - GEMINI MODEL DISCOVERY\n");

  let pageToken: string | undefined;

  do {
    const url = new URL(
      "https://generativelanguage.googleapis.com/v1beta/models",
    );

    url.searchParams.set("pageSize", "100");

    if (pageToken) {
      url.searchParams.set("pageToken", pageToken);
    }

    const response = await fetch(url, {
      headers: {
        "x-goog-api-key": apiKey,
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Gemini API request failed: HTTP ${response.status}`);
    }

    const data = (await response.json()) as ModelsResponse;

    const models = (data.models ?? []).filter((model) =>
      model.supportedGenerationMethods?.includes("generateContent"),
    );

    for (const model of models) {
      console.log(
        `${model.name.replace("models/", "")} | ${model.displayName}`,
      );
    }

    pageToken = data.nextPageToken;
  } while (pageToken);

  console.log("\nGemini model discovery completed.");
}

listModels().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unknown error");

  process.exitCode = 1;
});
