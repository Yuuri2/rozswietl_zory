// Wszystkie teksty UI (R25). Dodanie EN: plik en.ts o tym samym kształcie (typ Texts).

const pl = {
  appName: 'Rozświetl Żory',

  onboarding: {
    title: 'Rozświetl Żory',
    intro: 'Spaceruj po Żorach, rozświetlaj heksy spod mgły, zbieraj Żorki i walcz o teren razem z gildią.',
    nickLabel: 'Twój nick',
    nickPlaceholder: '3–16 znaków',
    nickHint: 'Nick widzą inni gracze w rankingu.',
    submit: 'Zaczynam',
    submitting: 'Zakładam konto…',
    screenTitle: 'Nie wygaszaj ekranu',
    screenInfo:
      'Gra liczy kroki tylko przy włączonym ekranie. Trzymaj telefon odblokowany z otwartą kartą gry podczas spaceru.',
    accountInfo: 'Konto jest zapisane tylko w tym telefonie. Wyczyszczenie danych przeglądarki usuwa konto.',
    nickTooShort: 'Nick musi mieć co najmniej 3 znaki.',
    nickTooLong: 'Nick może mieć najwyżej 16 znaków.',
  },

  hud: {
    balance: 'Saldo',
    total: 'Suma',
    hexes: (count: number, max: number) => `Heksy ${count} / ${max}`,
    noGuild: 'Bez gildii',
    points: (n: number) => `${formatPoints(n)} pkt`,
  },

  nav: {
    map: 'Mapa',
    guild: 'Gildia',
    ranking: 'Ranking',
    collection: 'Kolekcja',
  },

  map: {
    locateMe: 'Pokaż moją lokalizację',
    noLocation: 'Brak lokalizacji',
  },

  location: {
    deniedTitle: 'Lokalizacja wyłączona',
    deniedBody:
      'Tryb przeglądania: możesz oglądać mapę, ranking i kolekcję, ale nie odkryjesz heksów ani nie przejmiesz terenu.',
    unavailableTitle: 'Brak sygnału GPS',
    unavailableBody: 'Włącz lokalizację w telefonie (szybkie ustawienia → Lokalizacja) i odśwież stronę.',
    howToTitle: 'Jak włączyć lokalizację w Chrome na Androidzie:',
    howToSteps: [
      'Dotknij ikony obok adresu strony (kłódka lub suwaki).',
      'Wybierz „Uprawnienia” → „Lokalizacja” → „Zezwól”.',
      'Sprawdź, czy lokalizacja jest włączona w szybkich ustawieniach telefonu.',
      'Odśwież stronę.',
    ],
    pending: 'Czekam na sygnał GPS…',
    reload: 'Odśwież',
  },

  demoLocation: {
    panelLabel: 'Sterowanie lokalizacją demonstracyjną',
    sourceLabel: 'Źródło lokalizacji',
    simulation: 'Symulacja',
    gps: 'Prawdziwy GPS',
    simulationActive: 'Symulowana lokalizacja',
    loadingGrid: 'Ładowanie siatki miasta…',
    gpsActive: 'Prawdziwy GPS',
    speedLabel: 'Prędkość',
    speedValue: (speed: number) => `${speed} km/h`,
    keyboardHelp: 'Strzałki przesuwają znacznik. Ruch zatrzymuje się na granicy Żor.',
    gridError: 'Nie udało się pobrać siatki miasta. Odśwież stronę, aby spróbować ponownie.',
  },

  hex: {
    title: 'Heks',
    current: 'Jesteś tutaj',
    free: 'Wolny heks',
    yours: 'Twój heks',
    loneOwner: 'Samotny gracz',
    ownerNick: (nick: string) => `Właściciel: ${nick}`,
    zorekHex: 'Heks Żorka',
    claim: 'Przejmij',
    claimHint: 'Przejęcie wolnego heksa jest bezpłatne.',
    mustBePresent: 'Musisz być w tym heksie',
    limitInfo: (max: number) => `Masz już ${max} heksów.`,
    level: (n: number) => `Poziom ${n}`,
    path: 'Ścieżka',
    pathNone: 'brak',
    pathIncome: 'Przychód',
    pathDefense: 'Obrona',
    chooseIncome: 'Ulepsz Przychód',
    chooseDefense: 'Ulepsz Obronę',
    choosePathInfo: 'Pierwsze ulepszenie wybiera ścieżkę na stałe.',
    upgrade: 'Ulepsz',
    nextCost: (cost: number) => `Koszt: ${cost} pkt`,
    maxLevel: 'Maksymalny poziom',
    abandon: 'Porzuć',
    abandonConfirm: 'Porzucić heks? Punkty nie wracają.',
    income: (perHour: number) => `Przychód: ${formatPoints(perHour)} pkt/h`,
    defense: (n: number) => `Obrona: ${n}`,
    damage: (n: number) => `Uszkodzenia: ${n}`,
    shield: (left: string) => `Tarcza: jeszcze ${left}`,
    attack: 'Atakuj',
    attackPoints: 'Punkty ataku',
    attackSameGuild: 'Heks Twojej gildii',
    attackShielded: 'Heks ma tarczę',
    attackTooMuch: 'Nie masz tylu punktów',
    attackCaptured: 'Heks przejęty!',
    attackFailed: (damage: number, defense: number) => `Porażka. Uszkodzenia ${damage} / obrona ${defense}.`,
    collect: 'Odbierz',
    collectAvailableIn: (left: string) => `Dostępne za ${left}`,
    collected: (points: number) => `+${points} pkt`,
    collectedFirstTime: 'Nowy w kolekcji!',
    close: 'Zamknij',
  },

  time: {
    hoursMinutes: (h: number, m: number) => (h > 0 ? `${h} h ${m} min` : `${m} min`),
  },

  guild: {
    title: 'Gildia',
    none: 'Nie należysz do gildii.',
    createTitle: 'Załóż gildię',
    nameLabel: 'Nazwa gildii',
    namePlaceholder: '3–24 znaki',
    create: 'Załóż',
    joinTitle: 'Dołącz do gildii',
    codeLabel: 'Kod dołączenia',
    codePlaceholder: '6 znaków',
    join: 'Dołącz',
    leave: 'Wyjdź z gildii',
    leaveConfirm: 'Wyjść z gildii? Twoje heksy zostają przy Tobie.',
    code: 'Kod dołączenia',
    members: (n: number, max: number) => `Członkowie ${n} / ${max}`,
    hexCount: (n: number) => `Heksy: ${n}`,
    memberHexes: (n: number) => `${n} hex.`,
    nameTooShort: 'Nazwa musi mieć co najmniej 3 znaki.',
    nameTooLong: 'Nazwa może mieć najwyżej 24 znaki.',
    codeInvalid: 'Kod ma 6 znaków.',
    notFound: 'Nie ma gildii z tym kodem.',
    noColors: 'Wszystkie kolory gildii są zajęte. Dołącz do istniejącej gildii.',
  },

  ranking: {
    title: 'Ranking',
    players: 'Gracze',
    guilds: 'Gildie',
    total: 'Suma',
    hexes: 'Heksy',
    noGuild: '—',
    empty: 'Jeszcze nikt nie zdobył punktów.',
  },

  collection: {
    title: 'Kolekcja Żorków',
    counter: (n: number, max: number) => `${n} / ${max}`,
    collectedAt: (date: string) => `Odebrany ${date}`,
    unknown: '???',
    funFact: 'Ciekawostka',
    noPhoto: 'Brak zdjęcia',
  },

  common: {
    loading: 'Ładowanie…',
    retry: 'Spróbuj ponownie',
    cancel: 'Anuluj',
    confirm: 'Potwierdź',
  },

  errors: {
    NOT_PRESENT: 'Musisz być w tym heksie.',
    LIMIT_REACHED: 'Masz już maksymalną liczbę heksów (5).',
    NOT_ENOUGH_POINTS: 'Za mało punktów.',
    SHIELDED: 'Heks ma tarczę. Spróbuj później.',
    SAME_GUILD: 'Nie możesz atakować swojej gildii.',
    PATH_LOCKED: 'Ten heks ma już inną ścieżkę ulepszeń.',
    MAX_LEVEL: 'Heks ma już maksymalny poziom.',
    COOLDOWN: 'Ten Żorek jeszcze się ładuje.',
    NOT_FREE: 'Ten heks ma już właściciela.',
    NOT_OWNER: 'To nie jest Twój heks.',
    NOT_IN_CITY: 'Ten heks jest poza Żorami.',
    NICK_TAKEN: 'Ten nick jest zajęty. Wybierz inny.',
    NAME_TAKEN: 'Ta nazwa gildii jest zajęta.',
    GUILD_FULL: 'Gildia jest pełna (30 członków).',
    ALREADY_IN_GUILD: 'Już należysz do gildii.',
    INVALID: 'Niepoprawne dane.',
    RATE_LIMITED: 'Za dużo zapytań. Spróbuj za chwilę.',
    EVENT_CONFLICT: 'Inne wydarzenie koliduje z tym terminem na wybranym heksie.',
    UNAUTHORIZED: 'Sesja wygasła. Załóż konto ponownie.',
    NETWORK: 'Brak połączenia z serwerem.',
    UNKNOWN: 'Coś poszło nie tak. Spróbuj ponownie.',
  } as Record<string, string>,
}

function formatPoints(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',')
}

/** Tekst błędu dla kodu z API; nieznany kod → ogólny komunikat. */
export function errorText(code: string | undefined): string {
  return (code && pl.errors[code]) || pl.errors.UNKNOWN
}

export type Texts = typeof pl
export default pl
