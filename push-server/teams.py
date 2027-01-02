"""Provider team names -> stable MatchDial ids, display names and abbreviations.

Ids are stored on devices (favourites, widgets), so never rename an existing one.
"""
import re, unicodedata

TR = {
    "galatasaray": ("Galatasaray", "GAL"), "fenerbahce": ("Fenerbahçe", "FEN"), "besiktas": ("Beşiktaş", "BEŞ"),
    "trabzonspor": ("Trabzonspor", "TRA"), "basaksehir": ("Başakşehir", "BAŞ"), "samsunspor": ("Samsunspor", "SAM"),
    "eyupspor": ("Eyüpspor", "EYÜ"), "goztepe": ("Göztepe", "GÖZ"), "kasimpasa": ("Kasımpaşa", "KAS"),
    "konyaspor": ("Konyaspor", "KON"), "rizespor": ("Rizespor", "RİZ"), "alanyaspor": ("Alanyaspor", "ALA"),
    "gaziantep": ("Gaziantep", "GAZ"), "kocaelispor": ("Kocaelispor", "KOC"), "genclerbirligi": ("Gençlerbirliği", "GEN"),
    "amedspor": ("Amedspor", "AME"), "erzurumspor": ("Erzurumspor", "ERZ"), "corum-fk": ("Çorum FK", "ÇOR"),
}
TR_ALIASES = {
    "amed": "amedspor", "amed-sk": "amedspor", "amed-sfk": "amedspor", "erzurum-bb": "erzurumspor", "erzurumspor-fk": "erzurumspor",
    "gazisehir-gaziantep": "gaziantep", "gaziantep-fk": "gaziantep", "kocaelispor-fk": "kocaelispor",
    "yeni-corumspor": "corum-fk", "corum": "corum-fk", "istanbul-basaksehir": "basaksehir", "caykur-rizespor": "rizespor",
}
# slug of provider name: (id, display name, abbreviation)
FOREIGN = {
    "aek-athens-fc": ("aek-athens", "AEK Athens", "AEK"), "as-roma": ("roma", "Roma", "ROM"), "arsenal": ("arsenal", "Arsenal", "ARS"),
    "aston-villa": ("aston-villa", "Aston Villa", "AVL"), "atletico-madrid": ("atletico-de-madrid", "Atlético Madrid", "ATM"),
    "barcelona": ("barcelona", "Barcelona", "BAR"), "bayern-munich": ("bayern-munchen", "Bayern Münih", "BAY"),
    "bodo-glimt": ("bodo-glimt", "Bodø/Glimt", "BOD"), "borussia-dortmund": ("borussia-dortmund", "Borussia Dortmund", "BVB"),
    "club-brugge-kv": ("club-brugge", "Club Brugge", "BRU"), "como": ("como", "Como", "COM"), "fc-porto": ("porto", "Porto", "POR"),
    "feyenoord": ("feyenoord", "Feyenoord", "FEY"), "inter": ("inter", "Inter", "INT"), "lask-linz": ("lask", "LASK", "LASK"),
    "lens": ("lens", "Lens", "RCL"), "lille": ("lille", "Lille", "LIL"), "liverpool": ("liverpool", "Liverpool", "LIV"),
    "manchester-city": ("manchester-city", "Manchester City", "MCI"), "manchester-united": ("manchester-united", "Manchester United", "MUN"),
    "napoli": ("napoli", "Napoli", "NAP"), "psv-eindhoven": ("psv-eindhoven", "PSV Eindhoven", "PSV"),
    "paris-saint-germain": ("paris-saint-germain", "Paris Saint-Germain", "PSG"), "rb-leipzig": ("leipzig", "RB Leipzig", "RBL"),
    "real-betis": ("real-betis", "Real Betis", "BET"), "real-madrid": ("real-madrid", "Real Madrid", "RMA"),
    "sabah-fa": ("sabah", "Sabah", "SAB"), "shakhtar-donetsk": ("shakhtar-donetsk", "Shakhtar Donetsk", "SHK"),
    "slavia-praha": ("slavia-praha", "Slavia Praha", "SLP"), "slovan-bratislava": ("slovan-bratislava", "Slovan Bratislava", "SLO"),
    "sporting-cp": ("sporting-cp", "Sporting CP", "SCP"), "vfb-stuttgart": ("stuttgart", "Stuttgart", "VFB"),
    "viking": ("viking", "Viking", "VIK"), "villarreal": ("villarreal", "Villarreal", "VIL"),
    "1899-hoffenheim": ("hoffenheim", "Hoffenheim", "TSG"), "ac-milan": ("milan", "Milan", "MIL"), "az-alkmaar": ("az-alkmaar", "AZ Alkmaar", "AZ"),
    "anderlecht": ("anderlecht", "Anderlecht", "AND"), "ararat-armenia": ("ararat-armenia", "Ararat-Armenia", "ARA"),
    "bayer-leverkusen": ("leverkusen", "Bayer Leverkusen", "B04"), "benfica": ("benfica", "Benfica", "BEN"),
    "bournemouth": ("bournemouth", "Bournemouth", "BOU"), "celje": ("celje", "Celje", "CLJ"), "celta-de-vigo": ("celta", "Celta Vigo", "CEL"),
    "celtic": ("celtic", "Celtic", "CEL"), "crystal-palace": ("crystal-palace", "Crystal Palace", "CRY"),
    "dinamo-zagreb": ("dinamo-zagreb", "Dinamo Zagreb", "DZG"), "ferencvarosi-tc": ("ferencvaros", "Ferencváros", "FER"),
    "hapoel-beer-sheva": ("hapoel-beer-sheva", "Hapoel Beer Sheva", "HBS"), "jagiellonia": ("jagiellonia", "Jagiellonia", "JAG"),
    "juventus": ("juventus", "Juventus", "JUV"), "lech-poznan": ("lech-poznan", "Lech Poznań", "LPO"),
    "levski-sofia": ("levski-sofia", "Levski Sofia", "LEV"), "lillestrom": ("lillestrom", "Lillestrøm", "LSK"),
    "lyon": ("lyon", "Lyon", "LYO"), "marseille": ("marseille", "Marseille", "OM"), "nec-nijmegen": ("n-e-c-nijmegen", "NEC Nijmegen", "NEC"),
    "ofi-crete": ("ofi-crete", "OFI Crete", "OFI"), "olympiakos-piraeus": ("olympiacos", "Olympiakos", "OLY"),
    "omonia-nicosia": ("omonia", "Omonia", "OMO"), "plzen": ("viktoria-plzen", "Viktoria Plzeň", "PLZ"),
    "rb-salzburg": ("salzburg", "Salzburg", "SAL"), "real-sociedad": ("real-sociedad", "Real Sociedad", "RSO"),
    "rennes-fc": ("rennes", "Rennes", "REN"), "sparta-praha": ("sparta-praha", "Sparta Praha", "SPP"),
    "sturm-graz": ("sturm-graz", "Sturm Graz", "STU"), "sunderland": ("sunderland", "Sunderland", "SUN"),
    "torreense": ("torreense", "Torreense", "TOR"), "union-saint-gilloise": ("union-sg", "Union SG", "USG"),
    "atalanta": ("atalanta", "Atalanta", "ATA"), "ajax": ("ajax", "Ajax", "AJA"), "sc-braga": ("braga", "Braga", "BRA"),
    "fc-copenhagen": ("copenhagen", "Kopenhag", "FCK"), "sc-freiburg": ("freiburg", "Freiburg", "SCF"),
    "borussia-monchengladbach": ("monchengladbach", "Mönchengladbach", "BMG"), "eintracht-frankfurt": ("frankfurt", "Eintracht Frankfurt", "SGE"),
    "fc-augsburg": ("augsburg", "Augsburg", "AUG"), "fc-koln": ("koln", "Köln", "KÖL"), "fc-schalke-04": ("schalke", "Schalke 04", "S04"),
    "fsv-mainz-05": ("mainz", "Mainz 05", "M05"), "hamburger-sv": ("hamburg", "Hamburg", "HSV"), "sc-paderborn-07": ("paderborn", "Paderborn", "PAD"),
    "sv-elversberg": ("elversberg", "Elversberg", "ELV"), "sevilla-fc": ("sevilla", "Sevilla", "SEV"), "estac-troyes": ("troyes", "Troyes", "TRO"),
    "le-havre-ac": ("le-havre", "Le Havre", "HAC"), "stade-brestois-29": ("brest", "Brest", "BRE"), "newcastle-united": ("newcastle", "Newcastle", "NEW"),
    "nottingham-forest": ("nottingham-forest", "Nottingham Forest", "NFO"), "athletic-club": ("athletic-club", "Athletic Bilbao", "ATH"),
    "monza": ("monza", "Monza", "MNZ"), "monaco": ("monaco", "Monaco", "ASM"), "paris-fc": ("paris-fc", "Paris FC", "PFC"), "parma": ("parma", "Parma", "PRM"),
    "deportivo-la-coruna": ("deportivo", "Deportivo", "DEP"), "racing-santander": ("racing-santander", "Racing Santander", "RAC"),
}

def slug(value):
    value = value.casefold().replace("ı", "i").replace("ø", "o").replace("ł", "l").replace("đ", "d").replace("ß", "ss")
    plain = "".join(c for c in unicodedata.normalize("NFKD", value) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")

def code(name):
    words = [w for w in re.split(r"[\s/-]+", name) if w and w.upper() not in ("FC", "FK", "SC", "SK", "AC", "CF", "AS")]
    return ((words or [name])[0][:3]).upper()

def team(name, country=None):
    """Return the MatchDial team record, or None for an unusable name."""
    if not isinstance(name, str) or not 0 < len(name.strip()) <= 80: return None
    name = name.strip(); key = slug(name)
    if not key: return None
    tr = TR_ALIASES.get(key, key)
    if tr in TR: return dict(id=tr, name=TR[tr][0], shortName=TR[tr][1], country="TR")
    if key in FOREIGN:
        tid, label, short = FOREIGN[key]
        return dict(id=tid, name=label, shortName=short, country="EU")
    # Lower-division Turkish clubs appear in the cup only.
    return dict(id=key, name=name, shortName=code(name), country="TR" if country == "TR" else "EU")
