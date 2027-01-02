import type { LanguageCode } from "./translations";

const languages: LanguageCode[] = ["tr", "en", "de", "fr", "es", "it", "pt-BR", "nl", "ar", "ja"];
const labels = {
  upcoming: ["Yaklaşan", "Upcoming", "Demnächst", "À venir", "Próximos", "Prossime", "Próximos", "Komend", "القادمة", "予定"],
  live: ["Canlı", "Live", "Live", "Direct", "En vivo", "Live", "Ao vivo", "Live", "مباشر", "ライブ"],
  results: ["Sonuçlar", "Results", "Ergebnisse", "Résultats", "Resultados", "Risultati", "Resultados", "Uitslagen", "النتائج", "結果"],
  filter: ["Filtrele", "Filter", "Filtern", "Filtrer", "Filtrar", "Filtra", "Filtrar", "Filteren", "تصفية", "絞り込み"],
  search: ["Ara", "Search", "Suchen", "Rechercher", "Buscar", "Cerca", "Buscar", "Zoeken", "بحث", "検索"],
  calendar: ["Takvim", "Calendar", "Kalender", "Calendrier", "Calendario", "Calendario", "Calendário", "Kalender", "التقويم", "カレンダー"],
  clear: ["Temizle", "Clear", "Zurücksetzen", "Effacer", "Borrar", "Cancella", "Limpar", "Wissen", "مسح", "クリア"],
  teams: ["Takımlar", "Teams", "Teams", "Équipes", "Equipos", "Squadre", "Times", "Teams", "الفرق", "チーム"],
  leagues: ["Ligler ve kupalar", "Leagues and cups", "Ligen und Pokale", "Ligues et coupes", "Ligas y copas", "Campionati e coppe", "Ligas e copas", "Competities en bekers", "الدوريات والكؤوس", "リーグ・カップ"],
  channel: ["Yayın", "Broadcast", "Übertragung", "Diffusion", "Emisión", "Trasmissione", "Transmissão", "Uitzending", "البث", "放送"],
  more: ["Diğer", "More", "Weitere", "Autres", "Otros", "Altro", "Outros", "Overig", "أخرى", "その他"],
  highlights: ["Derbi ve Süper Kupa", "Derbies and Super Cup", "Derbys und Supercup", "Derbys et Supercoupe", "Derbis y Supercopa", "Derby e Supercoppa", "Dérbis e Supercopa", "Derby's en Supercup", "الديربي وكأس السوبر", "ダービー・スーパーカップ"],
  tracked: ["Takip ettiğim maçlar", "Matches I follow", "Verfolgte Spiele", "Matchs suivis", "Partidos seguidos", "Partite seguite", "Jogos seguidos", "Gevolgde wedstrijden", "المباريات المتابعة", "フォロー中の試合"],
  show: ["Maçları göster ({n})", "Show matches ({n})", "Spiele anzeigen ({n})", "Voir les matchs ({n})", "Ver partidos ({n})", "Mostra partite ({n})", "Ver jogos ({n})", "Toon wedstrijden ({n})", "عرض المباريات ({n})", "試合を表示 ({n})"],
} satisfies Record<string, string[]>;

export type FilterLabel = keyof typeof labels;
export const filterLabel = (lang: LanguageCode, key: FilterLabel): string => labels[key][Math.max(0, languages.indexOf(lang))];
