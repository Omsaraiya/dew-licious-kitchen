import { z } from "zod";

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z.string().url().refine(
    (value) => value.startsWith("mysql://"),
    "DATABASE_URL must be a MySQL connection URL."
  ),
  ADMIN_API_KEY: z.string().trim().min(32),
  CORS_ORIGINS: z.string().default(""),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0)
}).superRefine((config, context) => {
  if (config.NODE_ENV === "production" && config.ADMIN_API_KEY.toLowerCase().includes("replace-this")) {
    context.addIssue({
      code: "custom",
      path: ["ADMIN_API_KEY"],
      message: "Set a unique, random ADMIN_API_KEY before starting in production."
    });
  }
});

const parsedConfig = configSchema.safeParse(process.env);

if (!parsedConfig.success) {
  const issues = parsedConfig.error.issues
    .map((issue) => `${issue.path.join(".") || "configuration"}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid application configuration:\n${issues}`);
}

export const config = {
  environment: parsedConfig.data.NODE_ENV,
  port: parsedConfig.data.PORT,
  databaseUrl: parsedConfig.data.DATABASE_URL,
  adminApiKey: parsedConfig.data.ADMIN_API_KEY,
  corsOrigins: parsedConfig.data.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean),
  trustProxyHops: parsedConfig.data.TRUST_PROXY_HOPS
};
