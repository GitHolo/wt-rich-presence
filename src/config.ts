import fs from "node:fs";
import path from "node:path";

export interface AppConfig {
  client_id: string;
  ussr_flag_style: "ussr" | "russia" | string;
}

const DEFAULT_CONFIG: AppConfig = {
  client_id: "1567556369677164554",
  ussr_flag_style: "russia",
};

export function loadConfig(configPath?: string): AppConfig {
  const candidates = configPath
    ? [configPath]
    : [
        path.resolve(process.cwd(), "config.json"),
        path.resolve(path.dirname(process.execPath), "config.json"),
      ];

  for (const candidate of candidates) {
    try {
      const raw = fs.readFileSync(candidate, "utf8");
      const parsed = JSON.parse(raw) as Partial<AppConfig>;
      return {
        client_id: parsed.client_id || DEFAULT_CONFIG.client_id,
        ussr_flag_style: parsed.ussr_flag_style || DEFAULT_CONFIG.ussr_flag_style,
      };
    } catch {
      continue;
    }
  }
  return { ...DEFAULT_CONFIG };
}
