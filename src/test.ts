import assert from "node:assert";
import { VehicleCache, stripVehiclePrefix } from "./cache";
import { getFlagUrl, RUSSIA_FLAG_URL, USSR_FLAG_URL } from "./flags";
import {
  CLOG_XOR_KEY,
  isMapInfoInBattle,
  parseClogBuffer,
  sanitizeMapName,
  resolveGameMode,
} from "./telemetry";
import { AppConfig } from "./config";

function runSelfCheck(): void {
  const russiaConfig: AppConfig = {
    client_id: "1567556369677164554",
    ussr_flag_style: "russia",
  };
  const ussrConfig: AppConfig = {
    client_id: "1567556369677164554",
    ussr_flag_style: "ussr",
  };

  // 1. Tank/Ship prefix stripping check
  assert.strictEqual(stripVehiclePrefix("tankModels/ussr_is_2_1944"), "ussr_is_2_1944");
  assert.strictEqual(stripVehiclePrefix("ships/ussr_pr_206"), "ussr_pr_206");
  assert.strictEqual(stripVehiclePrefix("su_30sm2"), "su_30sm2");

  // 2. Map string sanitization & gamemode resolution check
  assert.strictEqual(sanitizeMapName("avg_afghanistan"), "Afghanistan");
  assert.strictEqual(sanitizeMapName("stalingrad_factory"), "Stalingrad Factory");
  assert.strictEqual(sanitizeMapName("levels/avg_stalingrad_factory.bin"), "Stalingrad Factory");
  assert.strictEqual(sanitizeMapName("levels/air_vietnam.bin"), "Vietnam");
  assert.strictEqual(sanitizeMapName("gu_normandy.bin"), "Normandy");
  assert.strictEqual(sanitizeMapName("water_norway"), "Norway");
  assert.strictEqual(sanitizeMapName("levels/hangar_field_winter.bin"), null);

  assert.strictEqual(
    resolveGameMode("air", "realistic", "gamedata/missions/cta/planes/historical/bfd_ec/spain.blk", true),
    "Air RB"
  );
  assert.strictEqual(
    resolveGameMode("tank", "arcade", "gamedata/missions/cta/tanks/greece_dom.blk", true),
    "Ground AB"
  );
  // Real match with empty /mission.json objectives must not be mislabeled as Test Drive
  assert.strictEqual(
    resolveGameMode("tank", "realistic", "gamedata/missions/cta/tanks/historical/normandy.blk", false),
    "Ground RB"
  );
  assert.strictEqual(resolveGameMode("air", null, null, false), "Test Flight");

  // 2b. Binary .clog XOR decryption check at non-zero file offset
  const sampleLog =
    "load levels/hangar_field.bin\n" +
    "mission gamedata/missions/cta/tanks/historical/stalingrad.blk\n" +
    "load levels/avg_stalingrad_factory.bin\n" +
    "STARTED at difficulty realistic\n";
  const startOffset = 37;
  const encryptedBuf = Buffer.from(sampleLog, "utf8");
  for (let i = 0; i < encryptedBuf.length; i++) {
    encryptedBuf[i] ^= CLOG_XOR_KEY[(startOffset + i) & 127];
  }
  const parsedClog = parseClogBuffer(encryptedBuf, startOffset);
  assert.strictEqual(parsedClog.rawMap, "levels/avg_stalingrad_factory.bin");
  assert.strictEqual(
    parsedClog.missionPath,
    "gamedata/missions/cta/tanks/historical/stalingrad.blk"
  );
  assert.strictEqual(parsedClog.difficulty, "realistic");

  // 3. Wikimedia 330px 1:1 square flag URLs & USSR left-crop / Russia override check
  assert.strictEqual(getFlagUrl("ussr", russiaConfig), RUSSIA_FLAG_URL);
  assert.strictEqual(getFlagUrl("ussr", ussrConfig), USSR_FLAG_URL);
  assert.ok(USSR_FLAG_URL.includes("330px-Flag_of_the_Soviet_Union.svg.png&w=330&h=330&fit=cover&a=left"));
  assert.ok(getFlagUrl("venezuela", russiaConfig).includes("330px-Flag_of_Venezuela.svg.png&w=330&h=330&fit=cover"));
  assert.ok(getFlagUrl("germany", russiaConfig).includes("330px-Flag_of_Germany.svg.png&w=330&h=330&fit=cover"));
  assert.ok(getFlagUrl("usa", russiaConfig).includes("330px-Flag_of_the_United_States.svg.png&w=330&h=330&fit=cover&a=left"));

  // 4. Local cache lookup + RPC payload formatting with gamemode & sanitized map name
  const cache = new VehicleCache();
  cache.populateFromRaw(
    [
      {
        identifier: "ussr_is_2_1944",
        country: "ussr",
        operator_country: "ussr",
        realistic_br: 6.7,
      },
      {
        identifier: "su_30mk2v_venezuela",
        country: "ussr",
        operator_country: "venezuela",
        realistic_br: 13.3,
      },
    ],
    {
      ussr_is_2_1944_short: "IS-2 (1944)",
      su_30mk2v_venezuela_short: "▄Su-30MK2 AMV",
    }
  );

  const battlePayload = cache.buildRpcPayload(
    "tankModels/ussr_is_2_1944",
    true,
    russiaConfig,
    sanitizeMapName("levels/avg_stalingrad_factory.bin"),
    "Ground RB"
  );
  assert.strictEqual(battlePayload.details, "In Battle (Ground RB) - Stalingrad Factory");
  assert.strictEqual(battlePayload.state, "IS-2 (1944) (6.7)");
  assert.strictEqual(
    battlePayload.large_image,
    "https://wsrv.nl/?url=wtvehiclesapi.duckdns.org/assets/images/ussr_is_2_1944.png&w=512&h=512&fit=contain"
  );
  assert.strictEqual(battlePayload.small_image, RUSSIA_FLAG_URL);

  const hangarPayload = cache.buildRpcPayload("tankModels/ussr_is_2_1944", false, russiaConfig, null, null);
  assert.strictEqual(hangarPayload.details, "In Hangar");
  assert.strictEqual(hangarPayload.state, "IS-2 (1944) (6.7)");

  // 5. Hangar detection check
  assert.strictEqual(isMapInfoInBattle(null), false);
  assert.strictEqual(isMapInfoInBattle({}), false);
  assert.strictEqual(isMapInfoInBattle({ valid: false }), false);
  assert.strictEqual(isMapInfoInBattle({ valid: true, grid_steps: [1000, 1000] }), true);

  console.log("All self-checks passed.");
}

runSelfCheck();
