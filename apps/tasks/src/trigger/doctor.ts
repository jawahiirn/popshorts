import { logger, schedules } from "@trigger.dev/sdk";
import { missingKeys, realProviders } from "@popshorts/providers";

/**
 * Weekly: one tiny call to each configured model, so a retired or renamed model shows up here as a
 * failed run before a user meets it. Costs well under a cent. Does nothing until a key exists;
 * with only some of the keys it fails, because every video would quietly be a placeholder.
 */
export const doctor = schedules.task({
  id: "doctor",
  cron: "0 6 * * 1",
  run: async () => {
    const missing = missingKeys(process.env);
    if (!process.env.OPENAI_API_KEY && !process.env.ELEVENLABS_API_KEY) {
      logger.log("Skipped: provider keys not set", { missing });
      return { checked: [] as string[], skipped: missing };
    }
    const p = realProviders(process.env);
    const problems: string[] = [];
    const checked: string[] = [];
    const check = async (name: string, model: string, run: () => Promise<unknown>) => {
      try {
        await run();
        checked.push(`${name}: ${model}`);
      } catch (e) {
        problems.push(`${name} ${model}: ${e instanceof Error ? e.message : String(e)}`);
      }
    };
    await check("script", p.script.model, () => p.script.write({ topic: "a cat", kind: "fun fact", style: "cartoon", seconds: 15, scenes: 1, wordsPerScene: 8, language: "English" }));
    await check("voice", p.voice.model, () => p.voice.speak({ text: "Hello." }));
    await check("image", p.image.model, () => p.image.draw({ prompt: "a small red ball on a table", line: "A ball.", style: "cartoon" }));
    logger.log("doctor", { checked, problems });
    if (problems.length) throw new Error(`Provider check failed: ${problems.join("; ")}`);
    return { checked, skipped: [] as string[] };
  },
});
