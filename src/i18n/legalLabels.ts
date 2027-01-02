import type { LanguageCode } from "./translations";

const notice: Record<LanguageCode, string> = {
  tr: "MatchDial bağımsız bir uygulamadır. Kulüpler, ligler, federasyonlar ve yayıncılarla bağlantılı değildir; onlar tarafından onaylanmamıştır. Adlar yalnızca maçları tanıtmak için kullanılır.",
  en: "MatchDial is an independent app. It is not affiliated with or endorsed by any club, league, federation or broadcaster. Names are used only to identify matches.",
  de: "MatchDial ist eine unabhängige App. Sie steht in keiner Verbindung zu Vereinen, Ligen, Verbänden oder Sendern und wird von diesen nicht unterstützt. Namen dienen nur zur Kennzeichnung der Spiele.",
  fr: "MatchDial est une application indépendante. Elle n'est ni affiliée à un club, une ligue, une fédération ou un diffuseur, ni approuvée par eux. Les noms servent uniquement à identifier les matchs.",
  es: "MatchDial es una app independiente. No está afiliada a ningún club, liga, federación o emisora ni cuenta con su respaldo. Los nombres se usan solo para identificar los partidos.",
  it: "MatchDial è un'app indipendente. Non è affiliata a club, leghe, federazioni o emittenti, né approvata da essi. I nomi servono solo a identificare le partite.",
  "pt-BR": "O MatchDial é um app independente. Não é afiliado a nenhum clube, liga, federação ou emissora nem endossado por eles. Os nomes são usados apenas para identificar os jogos.",
  nl: "MatchDial is een onafhankelijke app. De app is niet verbonden aan of goedgekeurd door clubs, competities, bonden of omroepen. Namen worden alleen gebruikt om wedstrijden aan te duiden.",
  ar: "MatchDial تطبيق مستقل، وهو غير تابع لأي نادٍ أو دوري أو اتحاد أو جهة بث وغير معتمد من أي منها. تُستخدم الأسماء فقط للتعريف بالمباريات.",
  ja: "MatchDialは独立したアプリです。クラブ、リーグ、連盟、放送局との提携や承認はありません。名称は試合を識別する目的でのみ使用しています。",
};
export const independenceNotice = (lang: LanguageCode): string => notice[lang];
