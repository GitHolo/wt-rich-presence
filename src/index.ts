import DiscordRPC from "discord-rpc";
import { loadConfig } from "./config";
import { VehicleCache } from "./cache";
import { TelemetryTracker } from "./telemetry";

const POLL_INTERVAL_MS = 5000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function startRichPresence(): Promise<void> {
  const config = loadConfig();
  const cache = new VehicleCache();
  const telemetry = new TelemetryTracker();

  console.log(`[WT-RPC] Loading master vehicle database into memory...`);
  try {
    await cache.init();
    console.log(`[WT-RPC] Cached ${cache.size} vehicles in memory.`);
  } catch (err) {
    console.warn(
      `[WT-RPC] Warning: Could not reach vehicle API on startup (${(err as Error).message}). Proceeding with fallback identifiers.`
    );
  }

  let rpcClient: DiscordRPC.Client | null = null;
  let rpcReady = false;
  let lastLoggedSummary = "";
  let offlineStreak = 0;

  async function ensureRpcConnected(): Promise<boolean> {
    if (rpcReady && rpcClient) return true;
    const client = new DiscordRPC.Client({ transport: "ipc" });
    try {
      client.on("disconnected", () => {
        rpcReady = false;
        rpcClient = null;
        lastLoggedSummary = "";
        console.warn("[WT-RPC] Disconnected from Discord IPC. Will reconnect on next poll.");
      });
      await client.login({ clientId: config.client_id });
      rpcClient = client;
      rpcReady = true;
      console.log(`[WT-RPC] Connected to Discord RPC.`);
      return true;
    } catch {
      await client.destroy().catch(() => undefined);
      rpcReady = false;
      rpcClient = null;
      lastLoggedSummary = "";
      return false;
    }
  }

  await ensureRpcConnected();
  console.log(`[WT-RPC] Starting 5s telemetry polling loop on http://localhost:8111 ...`);

  while (true) {
    const snapshot = await telemetry.poll();

    if (!snapshot.online) {
      offlineStreak += 1;
      if (offlineStreak >= 3 && rpcReady && rpcClient) {
        const activeClient = rpcClient as DiscordRPC.Client;
        await activeClient.clearActivity().catch(() => undefined);
        if (lastLoggedSummary !== "OFFLINE") {
          console.log("[WT-RPC] Port 8111 unreachable (game closed). Presence cleared; sleeping...");
          lastLoggedSummary = "OFFLINE";
        }
      }
      await sleep(POLL_INTERVAL_MS);
      continue;
    }

    offlineStreak = 0;
    const payload = cache.buildRpcPayload(
      snapshot.vehicleId,
      snapshot.inBattle,
      config,
      snapshot.mapName,
      snapshot.gameMode
    );
    const summary = `${payload.details} | ${payload.state}`;

    if ((await ensureRpcConnected()) && summary !== lastLoggedSummary) {
      await rpcClient!
        .setActivity({
          details: payload.details,
          state: payload.state,
          largeImageKey: payload.large_image,
          largeImageText: payload.largeImageText,
          smallImageKey: payload.small_image,
          smallImageText: payload.smallImageText,
          instance: false,
        })
        .then(() => {
          console.log(`[WT-RPC] Updated -> ${summary}`);
          lastLoggedSummary = summary;
        })
        .catch(async (err: unknown) => {
          console.warn(`[WT-RPC] setActivity error: ${(err as Error).message}`);
          await rpcClient?.destroy().catch(() => undefined);
          rpcReady = false;
          rpcClient = null;
          lastLoggedSummary = "";
        });
    }

    await sleep(POLL_INTERVAL_MS);
  }
}

if (require.main === module) {
  startRichPresence().catch((err) => {
    console.error("[WT-RPC] Fatal startup error:", err);
    process.exit(1);
  });
}
