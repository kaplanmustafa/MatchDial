import { LanguageCode } from "./translations";
const languages: LanguageCode[] = ["tr","en","de","fr","es","it","pt-BR","nl","ar","ja"];
const labels = {
  "next": [
    "Sıradaki maç",
    "Next match",
    "Nächstes Spiel",
    "Prochain match",
    "Próximo partido",
    "Prossima partita",
    "Próximo jogo",
    "Volgende wedstrijd",
    "المباراة القادمة",
    "次の試合"
  ],
  "myTeam": [
    "Takımım",
    "My team",
    "Mein Team",
    "Mon équipe",
    "Mi equipo",
    "La mia squadra",
    "Meu time",
    "Mijn team",
    "فريقي",
    "マイチーム"
  ],
  "fixture": [
    "Fikstür",
    "Fixtures",
    "Spielplan",
    "Calendrier",
    "Calendario",
    "Calendario",
    "Calendário",
    "Programma",
    "المباريات",
    "試合日程"
  ],
  "widgetTeam": [
    "Widget takımı",
    "Widget team",
    "Widget-Team",
    "Équipe du widget",
    "Equipo del widget",
    "Squadra widget",
    "Time do widget",
    "Widgetteam",
    "فريق الأداة",
    "ウィジェットのチーム"
  ],
  "allTeams": [
    "Tüm takımlar",
    "All teams",
    "Alle Teams",
    "Toutes les équipes",
    "Todos los equipos",
    "Tutte le squadre",
    "Todos os times",
    "Alle teams",
    "كل الفرق",
    "全チーム"
  ],
  "recent": [
    "Son maçlar",
    "Recent form",
    "Letzte Spiele",
    "Derniers matchs",
    "Últimos partidos",
    "Ultime partite",
    "Últimos jogos",
    "Laatste wedstrijden",
    "آخر المباريات",
    "最近の試合"
  ],
  "date": [
    "Tarih ve saat",
    "Date & time",
    "Datum und Uhrzeit",
    "Date et heure",
    "Fecha y hora",
    "Data e ora",
    "Data e hora",
    "Datum en tijd",
    "التاريخ والوقت",
    "日時"
  ],
  "matchCount": [
    "Maç sayısı",
    "Matches",
    "Spiele",
    "Matchs",
    "Partidos",
    "Partite",
    "Jogos",
    "Wedstrijden",
    "المباريات",
    "試合数"
  ],
  "refreshing": [
    "Yenileniyor…",
    "Refreshing…",
    "Aktualisierung…",
    "Actualisation…",
    "Actualizando…",
    "Aggiornamento…",
    "Atualizando…",
    "Vernieuwen…",
    "جارٍ التحديث…",
    "更新中…"
  ],
  "selected": [
    "Seçili",
    "Selected",
    "Ausgewählt",
    "Sélectionnée",
    "Seleccionado",
    "Selezionata",
    "Selecionado",
    "Geselecteerd",
    "محدد",
    "選択済み"
  ],
  "select": [
    "Seç",
    "Select",
    "Wählen",
    "Choisir",
    "Elegir",
    "Scegli",
    "Selecionar",
    "Kiezen",
    "اختيار",
    "選択"
  ],
  "widgetHint": [
    "Bir takım seç; ana ekran ve widget ona odaklansın.",
    "Choose a team to focus the app and widget.",
    "Wähle ein Team für App und Widget.",
    "Choisissez une équipe pour l’app et le widget.",
    "Elige un equipo para la app y el widget.",
    "Scegli una squadra per app e widget.",
    "Escolha um time para o app e widget.",
    "Kies een team voor app en widget.",
    "اختر فريقًا للتطبيق والأداة.",
    "アプリとウィジェットのチームを選択。"
  ],
  "scheduled": [
    "Başlama saati geçti",
    "Kickoff time passed",
    "Anstoßzeit vorbei",
    "Heure de début passée",
    "Hora de inicio pasada",
    "Orario di inizio superato",
    "Horário de início passou",
    "Aftraptijd voorbij",
    "مر وقت البداية",
    "開始時刻経過"
  ],
  "shareMatch": ["Maçı paylaş","Share match","Spiel teilen","Partager le match","Compartir partido","Condividi partita","Compartilhar jogo","Wedstrijd delen","مشاركة المباراة","試合を共有"],
  "shareError": ["Paylaşım açılamadı. Tekrar deneyin.","Could not open sharing. Try again.","Teilen nicht möglich. Erneut versuchen.","Partage impossible. Réessayez.","No se pudo compartir. Inténtalo de nuevo.","Impossibile condividere. Riprova.","Não foi possível compartilhar. Tente novamente.","Delen mislukt. Probeer opnieuw.","تعذرت المشاركة. حاول مجددًا.","共有できませんでした。再試行してください。"]
};
export function designLabel(lang: LanguageCode, key: keyof typeof labels): string { return labels[key][Math.max(0, languages.indexOf(lang))]; }
