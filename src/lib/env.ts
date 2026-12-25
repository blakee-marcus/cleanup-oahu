import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_MAP_STYLE_URL: z.string().min(1),
});

type Env = z.infer<typeof envSchema>;

let validatedEnv: Env | null = null;

export function validateEnv(
  input: Record<string, string | undefined> = process.env,
): Env {
  const result = envSchema.safeParse(input);

  if (!result.success) {
    const messages = result.error.issues.map((e) => {
      const path = Array.isArray(e.path) ? e.path.join(".") : String(e.path);
      return `${path}: ${e.message}`;
    });
    throw new Error(
      `Invalid environment configuration: ${messages.join(", ")}`,
    );
  }

  validatedEnv = result.data;
  return result.data;
}

export function getMapStyleUrl(): string {
  if (!validatedEnv) {
    // Default to the local oahu.json style when no env override is set.
    return "/maps/styles/oahu.json";
  }
  return validatedEnv.NEXT_PUBLIC_MAP_STYLE_URL;
}

export type { Env };
