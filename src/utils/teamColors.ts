/**
 * Plain colour pairs for team tiles: [fill, stripe].
 * Deliberately not club artwork: every team gets the same square tile with its
 * abbreviation. Do not add crests, kit patterns, fonts or downloaded logos here;
 * those are club trademarks and need a licence. Unknown teams get a neutral tile.
 */
const Y = "#FFD21F", R = "#C8102E", N = "#14284B", B = "#1455A4", K = "#1A1A1A", W = "#FFFFFF", G = "#00703C", S = "#6CABDD", M = "#7A1F3D", O = "#F26A21";

const COLORS: Record<string, readonly [string, string]> = {
  // Türkiye
  galatasaray: ["#A3162E", "#FDB912"], fenerbahce: [N, Y], besiktas: [K, W], trabzonspor: [M, S],
  basaksehir: [N, O], alanyaspor: [O, G], amedspor: [G, R], rizespor: [G, B], erzurumspor: [B, W],
  eyupspor: ["#6A2C8C", Y], gaziantep: [R, K], genclerbirligi: [R, K], goztepe: [Y, R], kasimpasa: [N, W],
  kocaelispor: [G, K], konyaspor: [G, W], samsunspor: [R, W], "corum-fk": [R, K],
  // Europe
  "aek-athens": [Y, K], roma: ["#8E1F2F", "#F0BC42"], "az-alkmaar": [R, W], anderlecht: ["#4B2E83", W], arsenal: [R, W],
  "aston-villa": [M, S], "atletico-de-madrid": [R, N], barcelona: [B, "#A50044"], "bayern-munchen": [R, W], benfica: [R, W],
  "real-betis": [G, W], "bodo-glimt": [Y, K], "borussia-dortmund": [Y, K], bournemouth: [R, K], "crystal-palace": [B, R],
  celje: [B, Y], celta: [S, R], celtic: [G, W], "club-brugge": [B, K], como: [B, W], "dinamo-zagreb": [B, W],
  porto: [B, W], ferencvaros: [G, W], feyenoord: [R, K], "hapoel-beer-sheva": [R, W], hoffenheim: [B, W],
  inter: [B, K], jagiellonia: [Y, R], juventus: [K, W], lask: [K, W], "lech-poznan": [B, W], leipzig: [W, R],
  lens: [Y, R], leverkusen: [R, K], "levski-sofia": [B, W], lille: [R, N], lillestrom: [Y, K], liverpool: [R, W],
  lyon: [W, B], "manchester-city": [S, W], "manchester-united": [R, K], marseille: [W, S], milan: [R, K],
  "n-e-c-nijmegen": [R, G], napoli: [S, W], "ofi-crete": [K, W], olympiacos: [R, W], omonia: [G, W],
  "paris-saint-germain": [N, R], "psv-eindhoven": [R, W], salzburg: [R, W], "real-madrid": [W, "#C9A227"],
  "real-sociedad": [B, W], rennes: [R, K], "shakhtar-donetsk": [O, K], "slavia-praha": [R, W], "slovan-bratislava": [S, W],
  "sparta-praha": [M, Y], "sporting-cp": [G, W], "sturm-graz": [K, W], stuttgart: [W, R], sunderland: [R, K],
  "union-sg": [Y, B], viking: [N, W], "viktoria-plzen": [B, R], villarreal: [Y, B],
};

/** Ids that earlier data sources used; still stored on devices as favourites. */
const ALIASES: Record<string, string> = {
  "istanbul-bb": "basaksehir", "amed-sfk": "amedspor", "caykur-rizespor": "rizespor", erzurum: "erzurumspor", genclerbirli: "genclerbirligi",
  "as-roma": "roma", "atl-tico": "atletico-de-madrid", bayern: "bayern-munchen", betis: "real-betis", dortmund: "borussia-dortmund",
  "c-palace": "crystal-palace", "nk-celje": "celje", "celta-vigo": "celta", "gnk-dinamo": "dinamo-zagreb", "fc-porto": "porto",
  "hapoel-be-er": "hapoel-beer-sheva", "inter-milan": "inter", "lask-linz": "lask", "rb-leipzig": "leipzig", "man-city": "manchester-city",
  "man-utd": "manchester-united", nec: "n-e-c-nijmegen", psg: "paris-saint-germain", psv: "psv-eindhoven", "rb-salzburg": "salzburg",
  shakhtar: "shakhtar-donetsk", "slavia-prague": "slavia-praha", "s-bratislava": "slovan-bratislava", sparta: "sparta-praha",
  sporting: "sporting-cp", "viking-fk": "viking",
};

export const canonicalTeamId = (id: string) => (Object.hasOwn(ALIASES, id) ? ALIASES[id] : id);

const luminance = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);

export type TeamColors = { fill: string; stripe: string; text: string };
export const KNOWN_TEAM_IDS = [...Object.keys(COLORS), ...Object.keys(ALIASES)];

export function teamColors(id: string): TeamColors | null {
  const key = canonicalTeamId(id);
  if (!Object.hasOwn(COLORS, key)) return null;
  const [fill, stripe] = COLORS[key];
  // 0.179 is where black and white text have equal WCAG contrast.
  return { fill, stripe, text: luminance(fill) > 0.179 ? "#000000" : "#FFFFFF" };
}
