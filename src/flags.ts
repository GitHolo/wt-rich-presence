import { AppConfig } from "./config";

const WIKI_THUMB = "https://wsrv.nl/?url=upload.wikimedia.org/wikipedia/commons/thumb/";

function sq(thumbPath: string): string {
  return `${WIKI_THUMB}${thumbPath}&w=330&h=330&fit=cover`;
}

function sqLeft(thumbPath: string): string {
  return `${WIKI_THUMB}${thumbPath}&w=330&h=330&fit=cover&a=left`;
}

export const USSR_FLAG_URL = sqLeft(
  "a/a9/Flag_of_the_Soviet_Union.svg/330px-Flag_of_the_Soviet_Union.svg.png"
);
export const RUSSIA_FLAG_URL = sq("f/f3/Flag_of_Russia.svg/330px-Flag_of_Russia.svg.png");

const NATION_TO_FLAG_URL: Record<string, string> = {
  usa: sqLeft("a/a4/Flag_of_the_United_States.svg/330px-Flag_of_the_United_States.svg.png"),
  united_states: sqLeft(
    "a/a4/Flag_of_the_United_States.svg/330px-Flag_of_the_United_States.svg.png"
  ),
  germany: sq("b/ba/Flag_of_Germany.svg/330px-Flag_of_Germany.svg.png"),
  russia: RUSSIA_FLAG_URL,
  russian_federation: RUSSIA_FLAG_URL,
  britain: sq(
    "8/83/Flag_of_the_United_Kingdom_%283-5%29.svg/330px-Flag_of_the_United_Kingdom_%283-5%29.svg.png"
  ),
  uk: sq(
    "8/83/Flag_of_the_United_Kingdom_%283-5%29.svg/330px-Flag_of_the_United_Kingdom_%283-5%29.svg.png"
  ),
  united_kingdom: sq(
    "8/83/Flag_of_the_United_Kingdom_%283-5%29.svg/330px-Flag_of_the_United_Kingdom_%283-5%29.svg.png"
  ),
  japan: sq("9/9e/Flag_of_Japan.svg/330px-Flag_of_Japan.svg.png"),
  china: sqLeft(
    "f/fa/Flag_of_the_People%27s_Republic_of_China.svg/330px-Flag_of_the_People%27s_Republic_of_China.svg.png"
  ),
  taiwan: sqLeft(
    "7/72/Flag_of_the_Republic_of_China.svg/330px-Flag_of_the_Republic_of_China.svg.png"
  ),
  republic_of_china: sqLeft(
    "7/72/Flag_of_the_Republic_of_China.svg/330px-Flag_of_the_Republic_of_China.svg.png"
  ),
  italy: sq("0/03/Flag_of_Italy.svg/330px-Flag_of_Italy.svg.png"),
  france: sq("c/c3/Flag_of_France.svg/330px-Flag_of_France.svg.png"),
  sweden: sqLeft("4/4c/Flag_of_Sweden.svg/330px-Flag_of_Sweden.svg.png"),
  israel: sq("d/d4/Flag_of_Israel.svg/330px-Flag_of_Israel.svg.png"),
  venezuela: sq("0/06/Flag_of_Venezuela.svg/330px-Flag_of_Venezuela.svg.png"),
  south_africa:
    "https://wsrv.nl/?url=upload.wikimedia.org/wikipedia/commons/a/af/Flag_of_South_Africa.svg&w=330&h=330&fit=cover&a=left&output=png",
  india: sq("4/41/Flag_of_India.svg/330px-Flag_of_India.svg.png"),
  finland: sqLeft("b/bc/Flag_of_Finland.svg/330px-Flag_of_Finland.svg.png"),
  hungary: sq("c/c1/Flag_of_Hungary.svg/330px-Flag_of_Hungary.svg.png"),
  poland: sq("1/12/Flag_of_Poland.svg/330px-Flag_of_Poland.svg.png"),
  canada: sq("c/cf/Flag_of_Canada.svg/330px-Flag_of_Canada.svg.png"),
  australia: sqLeft("b/b9/Flag_of_Australia.svg/330px-Flag_of_Australia.svg.png"),
  belgium: sq("6/65/Flag_of_Belgium.svg/330px-Flag_of_Belgium.svg.png"),
  netherlands: sq("2/20/Flag_of_the_Netherlands.svg/330px-Flag_of_the_Netherlands.svg.png"),
  norway: sqLeft("d/d9/Flag_of_Norway.svg/330px-Flag_of_Norway.svg.png"),
  denmark: sqLeft("9/9c/Flag_of_Denmark.svg/330px-Flag_of_Denmark.svg.png"),
  greece: sqLeft("5/5c/Flag_of_Greece.svg/330px-Flag_of_Greece.svg.png"),
  thailand: sq("a/a9/Flag_of_Thailand.svg/330px-Flag_of_Thailand.svg.png"),
  malaysia: sqLeft("6/66/Flag_of_Malaysia.svg/330px-Flag_of_Malaysia.svg.png"),
  argentina: sq("1/1a/Flag_of_Argentina.svg/330px-Flag_of_Argentina.svg.png"),
  switzerland: sq("f/f3/Flag_of_Switzerland.svg/330px-Flag_of_Switzerland.svg.png"),
  austria: sq("4/41/Flag_of_Austria.svg/330px-Flag_of_Austria.svg.png"),
  romania: sq("7/73/Flag_of_Romania.svg/330px-Flag_of_Romania.svg.png"),
  turkey: sq("b/b4/Flag_of_Turkey.svg/330px-Flag_of_Turkey.svg.png"),
  czechoslovakia: sqLeft(
    "c/cb/Flag_of_the_Czech_Republic.svg/330px-Flag_of_the_Czech_Republic.svg.png"
  ),
  czech_republic: sqLeft(
    "c/cb/Flag_of_the_Czech_Republic.svg/330px-Flag_of_the_Czech_Republic.svg.png"
  ),
};

export function normalizeCountryKey(rawCountry?: string | null): string {
  if (!rawCountry) return "";
  return rawCountry
    .trim()
    .toLowerCase()
    .replace(/^country_/, "")
    .replace(/[\s-]+/g, "_")
    .replace(/_(modern|ww2|ww1|early|late|empire|kingdom|republic)$/, "");
}

export function getFlagUrl(operatorCountry: string | null | undefined, config: AppConfig): string {
  const normalized = normalizeCountryKey(operatorCountry);

  if (normalized === "ussr" || normalized === "soviet_union") {
    return config.ussr_flag_style?.trim().toLowerCase() === "russia"
      ? RUSSIA_FLAG_URL
      : USSR_FLAG_URL;
  }

  return NATION_TO_FLAG_URL[normalized] || NATION_TO_FLAG_URL.usa;
}
