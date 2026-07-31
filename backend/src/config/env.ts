import "dotenv/config";

export interface AppConfig {
  port: number;
  nodeEnv: string;
  corsOrigin: string;
  limsTestingProjectPath: string | undefined;
}

export const config: AppConfig = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  limsTestingProjectPath: process.env.LIMS_TESTING_PROJECT_PATH,
};
