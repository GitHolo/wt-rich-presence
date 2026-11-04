import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { stripVehiclePrefix } from "./cache";

export const TELEMETRY_BASE_URL = "http://127.0.0.1:8111";

// 8111 only binds ipv4 and drops keep-alive sockets
function get8111<T>(endpoint: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = http.get(
      `${TELEMETRY_BASE_URL}${endpoint}`,
      { agent: false, timeout: 2000, headers: { Connection: "close" } },
      (res) => {
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        let raw = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          try {
            resolve(JSON.parse(raw) as T);
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}

export const CLOG_XOR_KEY = Buffer.from([
  130, 135, 151, 64, 141, 139, 70, 11, 187, 115, 148, 3, 229, 179, 131, 83,
  105, 107, 131, 218, 149, 175, 74, 35, 135, 229, 151, 172, 36, 88, 175, 54,
  78, 225, 90, 249, 241, 1, 75, 177, 173, 182, 76, 76, 250, 116, 40, 105,
  194, 139, 17, 23, 213, 182, 71, 206, 179, 183, 205, 85, 254, 249, 193, 36,
  255, 174, 144, 46, 73, 108, 78, 9, 146, 129, 78, 103, 188, 107, 156, 222,
  177, 15, 104, 186, 139, 128, 68, 5, 135, 94, 243, 78, 254, 9, 151, 50,
  192, 173, 159, 233, 187, 253, 77, 6, 145, 80, 137, 110, 224, 232, 238, 153,
  83, 0, 60, 166, 184, 34, 65, 50, 177, 189, 245, 40, 80, 224, 114, 174,
]);

const CANDIDATE_LOG_DIRS = [
  "D:/Steam/steamapps/common/War Thunder/.game_logs",
  "C:/Program Files (x86)/Steam/steamapps/common/War Thunder/.game_logs",
  "C:/Program Files/Steam/steamapps/common/War Thunder/.game_logs",
  "E:/SteamLibrary/steamapps/common/War Thunder/.game_logs",
  "D:/SteamLibrary/steamapps/common/War Thunder/.game_logs",
  "C:/SteamLibrary/steamapps/common/War Thunder/.game_logs",
  path.join(process.env.LOCALAPPDATA || "", "WarThunder/.game_logs"),
];

export interface StateResponse {
  valid?: boolean;
  type?: string;
}

export interface MapInfoResponse {
  valid?: boolean;
  map?: string;
  map_generation?: number;
  [key: string]: unknown;
}

export interface MissionResponse {
  status?: string;
  objectives?: Array<{
    primary?: boolean;
    status?: string;
    text?: string;
  }> | null;
}

export interface TelemetrySnapshot {
  online: boolean;
  inBattle: boolean;
  vehicleId: string | null;
  mapName: string | null;
  gameMode: string | null;
}

export function sanitizeMapName(rawMap?: string | null): string | null {
  if (!rawMap || typeof rawMap !== "string") return null;

  const cleaned = rawMap
    .trim()
    .replace(/^.*?\blevels\//i, "")
    .replace(/\.(?:bin|blk)$/i, "")
    .replace(/^(?:avg_|air_|gu_|water_)+/i, "")
    .replace(/_/g, " ")
    .trim();

  if (!cleaned || /^hangar\b/i.test(cleaned)) return null;

  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function isMapInfoInBattle(mapInfo: MapInfoResponse | null | undefined): boolean {
  if (!mapInfo || typeof mapInfo !== "object") return false;
  const keys = Object.keys(mapInfo);
  if (keys.length === 0) return false;
  if (mapInfo.valid === false) return false;
  return true;
}

export function resolveGameMode(
  army?: string | null,
  difficulty?: string | null,
  missionPath?: string | null,
  hasObjectives = true
): string {
  const lowerArmy = (army || "").toLowerCase();
  const lowerPath = (missionPath || "").toLowerCase();
  const lowerDiff = (difficulty || "").toLowerCase();

  let domain = "Air";
  if (lowerArmy === "tank" || lowerPath.includes("/tanks/")) {
    domain = "Ground";
  } else if (
    lowerArmy === "boat" ||
    lowerArmy === "ship" ||
    lowerPath.includes("/ships/") ||
    lowerPath.includes("/boats/")
  ) {
    domain = "Naval";
  }

  if (lowerPath.includes("testflight")) {
    return domain === "Ground" ? "Test Drive" : domain === "Naval" ? "Test Sail" : "Test Flight";
  }

  if (lowerDiff === "realistic" || lowerPath.includes("/historical/")) {
    return `${domain} RB`;
  }
  if (lowerDiff === "arcade" || lowerPath.includes("/arcade/")) {
    return `${domain} AB`;
  }
  if (lowerDiff.startsWith("sim") || lowerPath.includes("/simulation/")) {
    return `${domain} SB`;
  }

  if (!hasObjectives && !lowerPath.includes("/cta/")) {
    return domain === "Ground" ? "Test Drive" : domain === "Naval" ? "Test Sail" : "Test Flight";
  }

  return `${domain} Battle`;
}

export function parseClogBuffer(
  buf: Buffer,
  startOffset: number
): {
  rawMap: string | null;
  missionPath: string | null;
  difficulty: string | null;
} {
  for (let i = 0; i < buf.length; i++) {
    buf[i] ^= CLOG_XOR_KEY[(startOffset + i) & 127];
  }

  const text = buf.toString("utf8");
  const levelMatches = [...text.matchAll(/levels\/([a-zA-Z0-9_.-]+)\.(?:bin|blk)/g)]
    .map((m) => m[0])
    .filter((lvl) => !/hangar/i.test(lvl));
  const missionMatches = [
    ...text.matchAll(/(?:gamedata\/missions|training)\/[a-zA-Z0-9_\/.-]+\.blk/g),
  ].map((m) => m[0]);
  const diffMatches = [
    ...text.matchAll(/STARTED at difficulty (arcade|realistic|simulator|simulation)/gi),
  ].map((m) => m[1]);

  return {
    rawMap: levelMatches.at(-1) || null,
    missionPath: missionMatches.at(-1) || null,
    difficulty: diffMatches.at(-1) || null,
  };
}

function readLatestClogMatchInfo(): {
  rawMap: string | null;
  missionPath: string | null;
  difficulty: string | null;
} {
  for (const dir of CANDIDATE_LOG_DIRS) {
    if (!dir || !fs.existsSync(dir)) continue;
    try {
      const clogFiles = fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".clog"))
        .sort()
        .reverse();
      if (clogFiles.length === 0) continue;

      const latestPath = path.join(dir, clogFiles[0]);
      const fd = fs.openSync(latestPath, "r");
      try {
        const size = fs.fstatSync(fd).size;
        if (size <= 0) continue;
        const readLen = Math.min(size, 768 * 1024);
        const startOffset = size - readLen;
        const buf = Buffer.allocUnsafe(readLen);
        fs.readSync(fd, buf, 0, readLen, startOffset);
        return parseClogBuffer(buf, startOffset);
      } finally {
        fs.closeSync(fd);
      }
    } catch {
      continue;
    }
  }
  return { rawMap: null, missionPath: null, difficulty: null };
}

export class TelemetryTracker {
  private lastVehicleId: string | null = null;
  private cachedMapGen: number | null | undefined = undefined;
  private cachedMapName: string | null = null;
  private cachedMissionPath: string | null = null;
  private cachedDifficulty: string | null = null;

  public async poll(): Promise<TelemetrySnapshot> {
    try {
      const [stateData, indData, mapData, missionData] = await Promise.all([
        get8111<StateResponse>("/state"),
        get8111<{ valid?: boolean; type?: string; army?: string }>("/indicators").catch(
          () => ({}) as { valid?: boolean; type?: string; army?: string }
        ),
        get8111<MapInfoResponse>("/map_info.json").catch(() => null),
        get8111<MissionResponse>("/mission.json").catch(() => null),
      ]);

      const hasValidState = Boolean(stateData.valid === true || indData.valid === true);
      const inBattle = isMapInfoInBattle(mapData) && hasValidState;

      let mapName: string | null = null;
      let gameMode: string | null = null;

      if (inBattle) {
        const directRawMap = typeof mapData?.map === "string" ? mapData.map : null;

        if (directRawMap) {
          mapName = sanitizeMapName(directRawMap);
        } else {
          const currentGen = mapData?.map_generation ?? null;
          if (currentGen !== this.cachedMapGen) {
            const clogInfo = readLatestClogMatchInfo();
            this.cachedMapGen = currentGen;
            this.cachedMapName = sanitizeMapName(clogInfo.rawMap);
            this.cachedMissionPath = clogInfo.missionPath;
            this.cachedDifficulty = clogInfo.difficulty;
          }
          mapName = this.cachedMapName;
        }

        const hasObjectives = Boolean(
          missionData?.objectives && missionData.objectives.length > 0
        );
        gameMode = resolveGameMode(
          indData.army,
          this.cachedDifficulty,
          this.cachedMissionPath,
          hasObjectives
        );
      } else {
        this.cachedMapGen = undefined;
        this.cachedMapName = null;
        this.cachedMissionPath = null;
        this.cachedDifficulty = null;
      }

      const rawVehicleId: string | null = stateData.type || indData.type || null;

      const cleanVehicleId =
        rawVehicleId && rawVehicleId !== "dummy_plane"
          ? stripVehiclePrefix(rawVehicleId)
          : null;

      if (cleanVehicleId) {
        this.lastVehicleId = cleanVehicleId;
      }

      return {
        online: true,
        inBattle,
        vehicleId: cleanVehicleId || this.lastVehicleId,
        mapName,
        gameMode,
      };
    } catch {
      return {
        online: false,
        inBattle: false,
        vehicleId: this.lastVehicleId,
        mapName: null,
        gameMode: null,
      };
    }
  }
}
