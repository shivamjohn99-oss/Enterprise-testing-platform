import "dotenv/config";

export interface AppConfig {
  port: number;
  nodeEnv: string;
  corsOrigin: string;
  limsTestingProjectPath: string | undefined;
  limsTestingBaseUrl: string;
  databasePath: string;
  ai: {
    apiKey: string | undefined;
    model: string;
    maxTokens: number;
    timeoutMs: number;
  };
}

export const config: AppConfig = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  limsTestingProjectPath: process.env.LIMS_TESTING_PROJECT_PATH,
  limsTestingBaseUrl: process.env.LIMS_TESTING_BASE_URL ?? "http://pacific-uat.itdoseinfo.com:8088",
  databasePath: process.env.DATABASE_PATH ?? "data/portal.db",
  ai: {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.AI_MODEL ?? "claude-opus-5",
    maxTokens: Number(process.env.AI_MAX_TOKENS ?? 4096),
    timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 60000),
  },
};
