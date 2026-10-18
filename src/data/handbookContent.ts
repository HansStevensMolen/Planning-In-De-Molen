export interface HandbookSectionMeta {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  color: string;
  badge: string;
}

export const HANDBOOK_SECTIONS: HandbookSectionMeta[] = [
  { id: 'algemeen', number: 1, title: '1. Algemene Afspraken & Taakverdeling', subtitle: 'Toogbeleid, kassa, planning en buiten de shift', color: 'text-blue-600 bg-blue-50 border-blue-200', badge: 'Afspraken' },
  { id: 'openen', number: 2, title: '2. Openen van de Zaak', subtitle: 'Sfeer, muziek, verwarming, vaten, wasbakken en zaal', color: 'text-emerald-600 bg-emerald-50 border-emerald-200', badge: 'Start Shift' },
  { id: 'service', number: 3, title: '3. Tijdens de Shift (Service & Barregels)', subtitle: 'Drankvolgorde, schenkregels, ijs, Aperol 3-2-1, cocktailverhoudingen', color: 'text-amber-600 bg-amber-50 border-amber-200', badge: 'Bar & Service' },
  { id: 'voordelen', number: 4, title: '4. Eten & Personeelsvoordelen', subtitle: '50% personeelskorting, drankafspraken, pauzes, shiften > 6 uur', color: 'text-purple-600 bg-purple-50 border-purple-200', badge: 'Personeel' },
  { id: 'npt', number: 5, title: '5. Niet-Prioritaire Taken (NPT\'s)', subtitle: 'Proactief werken bij rustige momenten (koffiehoek, bestek, frigo\'s)', color: 'text-cyan-600 bg-cyan-50 border-cyan-200', badge: 'Onderhoud' },
  { id: 'sluiting', number: 6, title: '6. Checklist voor een Goede Sluiting', subtitle: 'Interactieve sluitingslijst: toog, glazen, koffie, kassa, afval, vaatwasser', color: 'text-orange-600 bg-orange-50 border-orange-200', badge: 'Sluiting' },
  { id: 'lichtplan', number: 7, title: '7. Lichtplan per Ruimte', subtitle: 'Exacte knoplocaties voor toog, lusters, buiten, wagon en vensters', color: 'text-yellow-600 bg-yellow-50 border-yellow-200', badge: 'Techniek' },
  { id: 'verwarming', number: 8, title: '8. Verwarming voor de Nacht', subtitle: 'Nachtstand, thermostaat café op UIT, achterhuis en toiletten', color: 'text-rose-600 bg-rose-50 border-rose-200', badge: 'Energie' },
  { id: 'slotcontrole', number: 9, title: '9. Slotcontrole (Cruciaal voor Veiligheid)', subtitle: '6 cruciale stappen: koelcellen, achterdeur, schuiframen, voordeur, keukendeur trekken', color: 'text-red-600 bg-red-50 border-red-200', badge: 'Veiligheid' }
];

export const HANDBOOK_SUGGESTION_QUESTIONS = [
  "🍹 Hoe maak ik een Aperol Spritz (fles en vat)?",
  "🌙 Welke stappen moet ik doen bij de sluiting van de toog?",
  "🔒 Wat zijn de 6 stappen van de slotcontrole bij vertrek?",
  "🍽️ Hoe werkt personeelseten aan 50% en drank tijdens de shift?",
  "💡 Waar zitten de lichtknoppen voor de toog en de buitenverlichting?",
  "🍻 Wat is de vaste volgorde voor het klaarmaken van bestellingen?",
  "🧊 Welke frisdranken krijgen een citroentje en hoeveel ijsblokjes?",
  "🌡️ Waarop moet de verwarming staan voor de nacht?",
  "📋 Wat moet er in de afwasbakken bij het openen?",
  "🧹 Wat zijn voorbeelden van Niet-Prioritaire Taken (NPT)?"
];

export const HANDBOOK_FULL_TEXT = `
OFFICIEEL PERSONEELSHANDBOEK - EET-STAMINÉE "IN DE MOLEN" TE BIERBEEK (Editie 2026)

RUBRIEK 1: ALGEMENE AFSPRAKEN & TAAKVERDELING (id: algemeen)
- Taakverdeling: Wordt bij de start van de shift vastgelegd door de shiftverantwoordelijke en wordt door iedereen strikt nagekomen.
- Toegang tot de toog: Enkel het personeel voor de tap, afwas, kassa of koffie komt achter de toog. Anderen komen hier enkel op uitdrukkelijk verzoek van de shiftverantwoordelijke.
- Bestellingen & Kassa: Het afrekenen gebeurt steeds door één en dezelfde persoon. Enkel medewerkers met een tablet nemen bestellingen op. Dicteer geen bestellingen door en geef ze niet zelf in op de grote tablet.
- Gerechten: Breng GEEN wijzigingen aan gerechten aan, tenzij in geval van een gediagnosticeerde voedingsallergie.
- Planning & Beschikbaarheden: Geef je beschikbaarheden door vóór woensdagavond 18:00 uur (voor de week daaropvolgend). Bij een voorlopig rooster sta je zelf in voor vervanging (behalve bij ziekte). Een shiftwissel wordt altijd via Hans gecommuniceerd.
- Buiten de shift: Als je niet op de planning staat, ben je klant. Je komt niet achter de toog of in de koelcel, ook niet in het sorteerkot of de berging.

RUBRIEK 2: OPENEN VAN DE ZAAK (id: openen)
- Sfeer & Techniek:
  1. Zet de muziek aan via Spotify.
  2. Schakel de verwarming aan.
  3. Doe de lichten aan (spots en lusters boven toog/tafels, toilet en eventuele spots in de vensters).
- Bar & Voorbereiding:
  1. Vaten: Sluit de vaten aan; controleer of de acide en alle zwarte kraantjes openstaan.
  2. Toebehoren: Vul de ijsemmer. Neem citroenen en appelsienen uit de ijskast en snijd indien nodig verse exemplaren.
  3. Doeken: Neem 5 nieuwe schotelvodden, 2 glazenhanddoeken en 4 gewone handdoeken. Vul de potten met warm water en Dreft.
  4. Wasbakken: Vul bak 1 met koud water, becharein en een dopje ammoniak; vul bak 2 enkel met koud water. Zet de afwasmachine aan.
  5. Zaal: Controleer of er overal menu's liggen en of de bierkaartjeshouders gevuld zijn met propere kaartjes (gebruikte kaartjes opruimen).

RUBRIEK 3: TIJDENS DE SHIFT (SERVICE & BARREGELS) (id: service)
- Volgorde van drankklaarmaking (STRIKT AANHOUDEN):
  Stap 1: Warme dranken (koffie, thee, chocomelk).
  Stap 2: Frisdrank, wijn & sterke drank.
  Stap 3: Flesbieren (nooit uitschenken, altijd met flesje en glas serveren!).
  Stap 4: Tapbieren (als laatste tappen zodat het schuim vers en stevig blijft).
- Tappen & glazen:
  - Tussen twee vaten in spoel je telkens overvloedig (2 à 3 minuten) met water.
  - Glazen worden altijd gekoeld gespoeld en pinten onmiddellijk afgeschuimd met natte schuimspaan.
- Frisdranken & IJs:
  - Grote flessen: Pepsi, Pepsi zero, plat water en bruiswater worden standaard van de grote fles geschonken (tenzij de klant anders vraagt).
  - Standaard: 3 VOLLEDIGE ijsblokjes per glas.
  - Met citroentje + ijs: Pepsi, bruiswater, Gini, Tonic, 7Up, Tonisteiner citroen.
  - Met appelsientje + ijs: Fruitsap, Ice Tea, Agrum, Orangina, Tonisteiner Mirinda, Canada Dry.
  - Geen citroen: Plat water, Perrier of Apollinaris (tenzij op verzoek). Alle frisdranken met glas ijs geserveerd.
- Sterke Dranken & Cocktails:
  - Maatbeker: Gebruik steeds de maatbeker (behalve Martini, Baileys en Amaretto).
  - Mixdranken: Geserveerd met 4 blokjes ijs, 2 rietjes en het flesje apart geserveerd.
  - Martini Bianco, Rosso, Baileys, Amaretto: Géén maatbeker; in klein glas, 3 ijsblokjes en vol schenken. Bianco = schijfje citroen, Rosso = appelsien.
  - Aperol van de fles: Glas vol met ijs, Schijfje appelsien, 1 grote maat spuitwater, 1 grote maat Aperol, 2 grote maten Cava (de bekende 3-2-1 verhouding).
  - Aperol van 't vat: Glas vol met ijs, Schijfje appelsien, tappen tot 1 cm onder de rand.
- Zaalregels & Kleding:
  - Je draagt verplicht een polo van de zaak.
  - Je zit niet constant op je GSM (echte vrienden kunnen wachten).
  - We werken NOOIT met oortjes in! Luister naar de gezelligheid, collega's en klanten.
  - Personeel met tablet verwelkomt de klant en vermeldt het tafelnummer. Vraag na de maaltijd of het gesmaakt heeft.
  - Na 21:30 uur: Dim de lichten lichtjes, zet de muziek een tikkeltje luider (geen harde muziek) en plaats mandjes chips op de tafels.

RUBRIEK 4: ETEN & PERSONEELSVOORDELEN (id: voordelen)
- Drankafspraken tijdens shift:
  - GEEN alcohol tijdens de shift, ook niet als klanten trakteren! Drink een lekkere frisdrank, koffie, thee of water.
  - Vraag drank tijdens je shift even aan de tapper.
  - Na je shift: Je mag 1 normaal drankje drinken op kosten van de zaak. Daarna ben je klant en betaal je je consumpties.
- Eten aan personeelstarief (50% korting):
  - Personeel kan voor, tijdens of na de shift aan de helft van de prijs (50%) eten.
  - Betaling: Je betaalt direct CASH in de keuken en schrijft dit netjes op het personeelsblad.
  - Voorwaarde: Enkel bij shifts langer dan 6 uur en altijd in overleg met de shiftverantwoordelijke.
  - Als je om 18u00 moet starten, verwachten we dat je reeds thuis gegeten hebt.
  - Tijdens piekmomenten hebben klanten altijd voorrang. Op rustige momenten bestellen we niet zomaar eten, maar voeren we NPT's uit.

RUBRIEK 5: NIET-PRIORITAIRE TAKEN (NPT's) (id: npt)
Te verrichten wanneer er geen directe bestellingen zijn (geen stilstand, werk proactief):
- Bierkaartjes & houders aanvullen (met QR-code naar de deur/klanten).
- Peper, zout, pannenkoekensuiker, selderijzout, tabasco & ketchup bijvullen.
- Chips en theedozen aanvullen.
- Broodhoek opkuisen (mandjes, boter, servetten bijvullen).
- Glazenleggers reinigen (ook onder de toog en bij sterke dranken).
- Sanitair controleren: zeepbakje, toiletpapier & handdoekjes aanvullen.
- Koffiehoek opruimen (bonen, melk, suiker, koekjes & koelkast kuisen).
- Bestekken steken in zakjes, leeggoed sorteren & frigo's bijvullen.
- Stoelen en tafels (ook op terras) afkuisen & netjes rechtzetten.

RUBRIEK 6: CHECKLIST VOOR EEN GOEDE SLUITING (id: sluiting)
- Algemene Timing & Aanpak:
  - Volgorde opruim: Tuinterras -> Terras vooraan -> Achterhuis -> Zaaltje -> Café -> Toog -> Achter toog.
  - Tafels symmetrisch zetten. Stoelen pas maximaal een half uur voor reguliere sluitingstijd op tafels zetten.
  - Koffiemachine ten vroegste 1 uur voor sluitingstijd kuisen (rond 00:00).
- Aanvullen & Voorraad:
  - Kleine frigo's: zet koeling af tijdens het werken. Grote flessen frisdrank & wijn bijvullen (rode wijn in kast!).
  - Asbakken uitkuisen in wasbak bijkeuken. Bestek in zakjes steken.
- Koffiehoek & Vaatwasser:
  - Koffiemolens borstelen, bakjes afwassen & bonen/deca bijvullen.
  - Elke kop kuisen met gesloten lepel & wit poeder, daarna dubbele naspoeling.
  - Lepels schuren met staalwol tot ze koperkleurig zijn (zwart eraf!).
  - Stomers afkuisen met doek + sopje en even openblazen.
  - Vaatwasser leeglopen, filters kuisen en machine UIT zetten.
  - Boppen van koffiemachine uitkloppen en OP de machine leggen (niet laten vastzitten).
- Toog & Afwas:
  - Afwasbakken leegmaken, afvoeren spoelen en Javel in afvoeren via trechter.
  - Stella op water zetten en aftappen met darmpje. Kranen afkuisen.
  - Toog opblinken met azijn en marmer afwassen. Acide dichtzetten!
  - Met droge handdoek onder frigodeuren condens drogen.
- Kassa & Afronding:
  - Kassablad invullen (Datum, Naam), briefjes in dezelfde richting.
  - Berekening: Subtotaal - Beginkassa + Uitgaven = Totaal.
  - Geld in de enveloppe steken, beginkassa voor morgen noteren.
  - Alle iPads aan de laders hangen! Luifels buiten volledig dichtdraaien. Handdoeken naar boven brengen.

RUBRIEK 7: LICHTPLAN PER RUIMTE (id: lichtplan)
- Spots boven toog: Knop tussen frigodeuren en Wolf-logo.
- Lusters toog & tafels: Drukken op draaiknop achter het Wolf-logo.
- Toilet en gangetje: Aan de deur van de toiletten.
- Licht aan tafel 8-9: Ronde knop naast deur naar achterkeuken.
- Buitenverlichting: 2 knoppen met lampje naast deur naar achterkeuken.
- Lichten in raamkozijnen: Boven de inkom (schakelaar-stekker) én aan tafel 12.
- Licht klein zaaltje: Ronde knop aan tafel Z100 of schakelaar trap wagon.
- Achterhuis: Schakelaars bij binnenkomst rechts & 4m voor achterdeur.
- Tuinterras: Binnenkomst achterhuis rechts én onder afdakje werkhuis rechts.
- Wagon: In de kast 2 ronde knoppen (midden & zijkant) én kleine draaiknop (LED aan ramen).
- Sorteerkot: Bij binnenkomst direct rechts; achteraan links van inham.
- Laatste licht keuken: Tegen de muur rechts als je aan de uitgang staat.

RUBRIEK 8: VERWARMING VOOR DE NACHT (id: verwarming)
- Café: Thermostaat aan de deur naar de grote frigo: ZET OP UIT!
- Wagon & Achterhuis: Bij binnenkomst achterhuis links: thermostaat & schakelaar controleren.
- Toilet: Thermostatische kraan aan de verwarming controleren.

RUBRIEK 9: SLOTCONTROLE (CRUCIAAL VOOR VEILIGHEID) (id: slotcontrole)
De 6 stappen bij verlaten:
Stap 1: Koelcellen: Licht van beide koelcellen (drank én eten) UITDOEN.
Stap 2: Achterdeur: CONTROLEER of de achterdeur op slot is (sleutel hangt rechts aan kastje boven Vedettbakken).
Stap 3: Schuiframen: Controleer of de schuiframen van het achterhuis in het slot zitten.
Stap 4: Voordeur: Voordeur (houten deur) dichttrekken en hendel vergrendelen.
Stap 5: Keukenlicht: Laatste licht in de keuken uitdoen.
Stap 6: Buitengaan (Keukendeur): Zorg dat de keukendeur in het slot valt. TREK ER ALTIJD EXTRA AAN TER CONTROLE!
`;

export interface AISearchResult {
  answer: string;
  relevantSectionId: string;
  relevantSectionTitle: string;
  highlightExcerpt: string;
  steps?: string[];
  suggestedQuestions?: string[];
}

export function localFallbackHandbookSearch(query: string): AISearchResult {
  const q = query.toLowerCase();
  
  if (q.includes('aperol') || q.includes('spritz') || q.includes('drank') || q.includes('cocktail') || q.includes('ijs') || q.includes('citroen') || q.includes('appelsien') || q.includes('bier') || q.includes('fles')) {
    return {
      answer: "Voor Aperol Spritz van de fles vul je het glas vol met ijs en een schijfje appelsien, met 1 grote maat spuitwater, 1 grote maat Aperol en 2 grote maten Cava (de 3-2-1 verhouding). Van 't vat tap je tot 1 cm onder de rand over vol ijs. Frisdranken krijgen standaard 3 ijsblokjes.",
      relevantSectionId: 'service',
      relevantSectionTitle: '3. Tijdens de Shift (Service & Barregels)',
      highlightExcerpt: "Aperol van de fles: Glas vol met ijs, Schijfje appelsien, 1 grote maat spuitwater, 1 grote maat Aperol, 2 grote maten Cava.",
      steps: [
        "Glas vullen met ijs + schijfje appelsien",
        "1 grote maat spuitwater toevoegen",
        "1 grote maat Aperol toevoegen",
        "2 grote maten Cava toevoegen (fles) of tappen tot 1 cm onder de rand (vat)"
      ],
      suggestedQuestions: [
        "Wat is de volgorde van drankklaarmaking?",
        "Welke frisdranken krijgen een citroentje?",
        "Mag ik flesbieren uitschenken?"
      ]
    };
  }

  if (q.includes('slot') || q.includes('sluit') || q.includes('veiligheid') || q.includes('keukendeur') || q.includes('achterdeur') || q.includes('deur') || q.includes('sleutel')) {
    return {
      answer: "De slotcontrole bestaat uit 6 cruciale stappen: 1. Lichten koelcellen uit. 2. Achterdeur op slot controleren. 3. Schuiframen achterhuis in slot. 4. Voordeur dicht en hendel vergrendelen. 5. Laatste keukenlicht uit. 6. Keukendeur dichttrekken en ER ALTIJD EXTRA AAN TREKKEN ter controle!",
      relevantSectionId: 'slotcontrole',
      relevantSectionTitle: '9. Slotcontrole (Cruciaal voor Veiligheid)',
      highlightExcerpt: "Stap 6: Zorg dat de deur van de keuken in slot valt. TREK ER EXTRA AAN TER CONTROLE!",
      steps: [
        "Licht van de koelcellen (drank en eten) UITDOEN",
        "Controleer of achterdeur op slot is (sleutel boven Vedettbakken)",
        "Schuiframen van het achterhuis in het slot",
        "Voordeur dicht doen en hendel sluiten",
        "Laatste licht in de keuken uitdoen",
        "Keukendeur dichttrekken en er EXTRA stevig aan trekken!"
      ],
      suggestedQuestions: [
        "Waar vind ik de sleutel van de achterdeur?",
        "Hoe zet ik de verwarming 's nachts?",
        "Wat doe ik met de kassa bij sluiting?"
      ]
    };
  }

  if (q.includes('eten') || q.includes('maaltijd') || q.includes('korting') || q.includes('50%') || q.includes('personeel') || q.includes('drankje') || q.includes('alcohol')) {
    return {
      answer: "Personeel mag voor, tijdens of na de shift eten aan 50% van de prijs. Dit kan enkel bij shiften langer dan 6 uur en in overleg met de shiftverantwoordelijke. Je betaalt direct CASH in de keuken en noteert dit op het blad. Tijdens je shift is alcohol verboden; na je shift mag je 1 gratis drankje nuttigen.",
      relevantSectionId: 'voordelen',
      relevantSectionTitle: '4. Eten & Personeelsvoordelen',
      highlightExcerpt: "Personeel kan aan de helft van de prijs (50%) eten. Je betaalt cash in de keuken en schrijft dit op het blad.",
      steps: [
        "Geldt enkel bij shifts langer dan 6 uur",
        "Altijd eerst overleggen met de shiftverantwoordelijke",
        "Direct contant betalen in de keuken en noteren op het blad",
        "Geen alcohol tijdens de shift; 1 consumptie na afloop gratis"
      ],
      suggestedQuestions: [
        "Mag ik drinken op kosten van de zaak na mijn shift?",
        "Mag ik eten als ik om 18u00 begin?",
        "Wie bereidt het personeelseten?"
      ]
    };
  }

  if (q.includes('licht') || q.includes('knop') || q.includes('spots') || q.includes('lamp') || q.includes('luster') || q.includes('buitenverlichting')) {
    return {
      answer: "De lichtknoppen bevinden zich op specifieke plaatsen: Spots boven de toog zitten tussen de frigodeuren en het Wolf-logo; lusters via de draaiknop achter het Wolf-logo; buitenverlichting met 2 knoppen met lampje naast de deur naar de achterkeuken; toilet aan de toiletdeur.",
      relevantSectionId: 'lichtplan',
      relevantSectionTitle: '7. Lichtplan per Ruimte',
      highlightExcerpt: "Spots boven toog: Knop tussen frigodeuren en Wolf-logo. Buitenverlichting: 2 knoppen met lampje naast deur naar achterkeuken.",
      steps: [
        "Spots toog: tussen frigodeuren en Wolf-logo",
        "Lusters: draaiknop achter Wolf-logo",
        "Buiten: 2 knoppen naast deur naar achterkeuken",
        "Toilet & gang: aan de deur van de toiletten"
      ],
      suggestedQuestions: [
        "Hoe bedien ik de verlichting in de wagon?",
        "Welke lichten moeten 's nachts uit?",
        "Wanneer moeten de lichten gedimd worden in de zaak?"
      ]
    };
  }

  if (q.includes('verwarming') || q.includes('thermostaat') || q.includes('temperatuur') || q.includes('kou') || q.includes('nacht')) {
    return {
      answer: "Voor de nacht moet de thermostaat in het café (aan de deur naar de grote frigo) op 'UIT' gezet worden! In de wagon en het achterhuis controleer je de thermostaat en schakelaar links bij binnenkomst van het achterhuis. Controleer ook de thermostatische kraan in het toilet.",
      relevantSectionId: 'verwarming',
      relevantSectionTitle: '8. Verwarming voor de Nacht',
      highlightExcerpt: "Café: Thermostaat aan de deur naar de grote frigo: Zet op UIT.",
      steps: [
        "Café: thermostaat bij grote frigo op UIT zetten",
        "Wagon & achterhuis: thermostaat links bij binnenkomst",
        "Toilet: thermostatische kraan nakijken"
      ],
      suggestedQuestions: [
        "Wanneer zetten we de verwarming 's ochtends aan?",
        "Wat zijn de stappen voor de slotcontrole?",
        "Wat doe ik bij sluiting met de deuren?"
      ]
    };
  }

  // Default answer
  return {
    answer: "In het handboek van Eet-Staminée In De Molen vind je alle huisregels, openingsprocedures, bar- en serveervoorschriften, de sluitingschecklist, het lichtplan en de slotcontrole. Bekijk de relevante rubriek hieronder voor meer details.",
    relevantSectionId: 'algemeen',
    relevantSectionTitle: '1. Algemene Afspraken & Taakverdeling',
    highlightExcerpt: "Handboek voor het personeel van Eet-Staminée In De Molen te Bierbeek.",
    steps: [
      "Gebruik het zoekveld om specifieke vragen te stellen over recepten, sluiting of kassa",
      "Klik op een rubriek om direct naar de volledige tekst te gaan"
    ],
    suggestedQuestions: [
      "Hoe maak ik een Aperol Spritz?",
      "Wat is de checklist voor de sluiting?",
      "Wat zijn de 6 stappen van de slotcontrole?"
    ]
  };
}
