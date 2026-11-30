import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  image: z
    .string()
    .regex(/^data:image\/(png|jpe?g|webp);base64,/)
    .max(8_000_000),
});

export type Analysis = {
  isBrainScan: boolean;
  tumorDetected: "yes" | "no" | "uncertain";
  confidence: number;
  tumorType: string;
  location: string;
  summary: string;
  findings: string[];
  nextSteps: string[];
};

export const analyzeReport = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<{ result?: Analysis; error?: string }> => {
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const res = await generateResponse({
        model: "openai/gpt-6.1-sol",
        instructions:
          "You are a radiology teaching assistant for a student project. Look at the uploaded brain MRI/CT image or brain report and assess whether a brain tumor appears present. Be honest about uncertainty. Use simple language. If the image is not a brain scan or brain report, set isBrainScan false and tumorDetected 'uncertain'. confidence is 0-100. Use 'N/A' for tumorType/location when no tumor.",
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: "Analyze this brain report/scan." },
              { type: "input_image", image_url: data.image, detail: "auto" },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "analysis",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["isBrainScan", "tumorDetected", "confidence", "tumorType", "location", "summary", "findings", "nextSteps"],
              properties: {
                isBrainScan: { type: "boolean" },
                tumorDetected: { type: "string", enum: ["yes", "no", "uncertain"] },
                confidence: { type: "number" },
                tumorType: { type: "string" },
                location: { type: "string" },
                summary: { type: "string" },
                findings: { type: "array", items: { type: "string" } },
                nextSteps: { type: "array", items: { type: "string" } },
              },
            },
          },
        },
      });
      let text = "";
      for (const item of res.output ?? []) {
        if (item.type === "message") {
          for (const c of item.content) if (c.type === "output_text") text += c.text;
        }
      }
      return { result: JSON.parse(text) as Analysis };
    } catch (e) {
      console.error(e);
      if (e instanceof GatewayError && e.httpStatus === 402) return { error: "AI credits are used up. Please add credits and try again." };
      if (e instanceof GatewayError && e.httpStatus === 429) return { error: "Too many requests. Please wait a moment and try again." };
      return { error: "Could not analyze this file. Please try another image." };
    }
  });
