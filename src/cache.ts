import { AppConfig } from "./config";
import { getFlagUrl } from "./flags";

export const VEHICLES_API_URL = "https://wtvehiclesapi.duckdns.org/api/vehicles";
export const LOCALES_URL = "https://wtvehiclesapi.duckdns.org/assets/locales/en.json";

export interface RawVehicle {
  identifier: string;
  name?: string;
  country?: string;
  operator_country?: string | null;
  realistic_br?: number;
  arcade_br?: number;
  simulator_br?: number;
}

export interface VehicleRecord {
  identifier: string;
  name: string;
  br: string;
  country: string;
  operator_country: string;
}

export interface RpcPayload {
  details: string;
  state: string;
  large_image: string;
  small_image: string;
  largeImageText: string;
  smallImageText: string;
}

const KNOWN_OPERATOR_SUFFIXES = [
  "south_africa",
  "venezuela",
  "finland",
  "hungary",
  "belgium",
  "netherlands",
  "thailand",
  "malaysia",
  "argentina",
  "switzerland",
  "australia",
  "romania",
  "canada",
  "poland",
  "norway",
  "denmark",
  "greece",
  "austria",
  "turkey",
  "india",
  "taiwan",
];

export function stripVehiclePrefix(rawId: string): string {
  return (rawId.split("/").pop() || rawId).trim().toLowerCase();
}

export function buildVehicleImageUrl(vehicleId: string): string {
  const cleanId = stripVehiclePrefix(vehicleId);
  return `https://wsrv.nl/?url=wtvehiclesapi.duckdns.org/assets/images/${cleanId}.png&w=512&h=512&fit=contain`;
}

function cleanLocalizedName(raw: string): string {
  // Strip War Thunder private-use/block nation prefix glyphs from wt_symbols.ttf
  return raw.replace(/^[^\x20-\x7E\u00A0-\u024F\u0400-\u04FF]+/u, "").trim();
}

function inferOperatorFromIdentifier(identifier: string): string | null {
  const lower = stripVehiclePrefix(identifier);
  for (const suffix of KNOWN_OPERATOR_SUFFIXES) {
    if (lower.endsWith(`_${suffix}`) || lower.includes(`_${suffix}_`)) {
      return suffix;
    }
  }
  return null;
}

export class VehicleCache {
  private readonly vehicles = new Map<string, VehicleRecord>();

  public populateFromRaw(rawVehicles: RawVehicle[], localeMap: Record<string, string> = {}): void {
    for (const item of rawVehicles) {
      if (!item?.identifier) continue;
      const id = stripVehiclePrefix(item.identifier);
      const rawLocaleName =
        item.name ||
        localeMap[`${id}_short`] ||
        localeMap[`${item.identifier}_short`] ||
        localeMap[`${id}_extended`] ||
        item.identifier;
      const name = cleanLocalizedName(rawLocaleName) || id;
      const brVal = item.realistic_br ?? item.arcade_br ?? item.simulator_br;
      const br = typeof brVal === "number" ? brVal.toFixed(1) : "N/A";
      const country = (item.country || "usa").toLowerCase();
      const operator_country =
        item.operator_country || inferOperatorFromIdentifier(id) || country;

      this.vehicles.set(id, {
        identifier: id,
        name,
        br,
        country,
        operator_country,
      });
    }
  }

  public async init(): Promise<void> {
    const fetchPage = async (page: number): Promise<RawVehicle[]> => {
      const url = `${VEHICLES_API_URL}?limit=200&page=${page}&excludeEventVehicles=false&excludeKillstreak=false`;
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as unknown;
      return Array.isArray(data) ? (data as RawVehicle[]) : [];
    };

    const fetchLocales = async (): Promise<Record<string, string>> => {
      try {
        const res = await fetch(LOCALES_URL, { signal: AbortSignal.timeout(15000) });
        if (!res.ok) return {};
        const data = (await res.json()) as { vehicles?: Record<string, string> };
        return data?.vehicles || {};
      } catch {
        return {};
      }
    };

    const [firstPage, localeMap] = await Promise.all([fetchPage(0), fetchLocales()]);

    const allRaw: RawVehicle[] = [...firstPage];

    // Sgambe33 /api/vehicles caps responses at 200 items per page; paginate on startup only if capped.
    if (firstPage.length === 200) {
      for (let page = 1; page < 30; page++) {
        const items = await fetchPage(page);
        allRaw.push(...items);
        if (items.length < 200) break;
      }
    }

    this.populateFromRaw(allRaw, localeMap);
  }

  public get(vehicleId?: string | null): VehicleRecord | undefined {
    if (!vehicleId) return undefined;
    return this.vehicles.get(stripVehiclePrefix(vehicleId));
  }

  public get size(): number {
    return this.vehicles.size;
  }

  public buildRpcPayload(
    vehicleId: string | null | undefined,
    inBattle: boolean,
    config: AppConfig,
    mapName?: string | null,
    gameMode?: string | null
  ): RpcPayload {
    const cleanMap = mapName?.trim();
    const cleanMode = gameMode?.trim();
    let details = "In Hangar";
    if (inBattle) {
      const prefix = cleanMode ? `In Battle (${cleanMode})` : "In Battle";
      details = cleanMap ? `${prefix} - ${cleanMap}` : prefix;
    }

    if (!vehicleId) {
      const fallbackImg = buildVehicleImageUrl("a-20g");
      const fallbackFlag = getFlagUrl("ussr", config);
      return {
        details,
        state: "In Hangar",
        large_image: fallbackImg,
        small_image: fallbackFlag,
        largeImageText: "War Thunder",
        smallImageText: "In Hangar",
      };
    }

    const normalizedId = stripVehiclePrefix(vehicleId);
    const record = this.get(normalizedId);
    const vehicleName = record?.name || normalizedId;
    const br = record?.br || "N/A";
    const operatorCountry =
      record?.operator_country || inferOperatorFromIdentifier(normalizedId) || record?.country || "usa";

    const large_image = buildVehicleImageUrl(normalizedId);
    const small_image = getFlagUrl(operatorCountry, config);
    const state = `${vehicleName} (${br})`;

    return {
      details,
      state,
      large_image,
      small_image,
      largeImageText: `${vehicleName} (${br})`,
      smallImageText: operatorCountry.toUpperCase(),
    };
  }
}
