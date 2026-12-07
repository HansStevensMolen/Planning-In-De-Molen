export type MenuGroup = 'eten' | 'dranken';

export interface MenuItem {
  name: string;
  price?: string;
  abv?: string; // Alcoholpercentage bvb. "8,5°"
  note?: string; // Extra toelichting (bvb. porties, tijdstip, bijgerecht)
}

export interface MenuSection {
  id: string;
  title: string;
  group: MenuGroup;
  subtitle?: string;
  sectionPrice?: string; // Bvb. Dagschotels €13,90
  items: MenuItem[];
  footnotes?: string[];
}

export interface OpeningHourRow {
  days: string;
  hours: string;
}

export const MENU_RESTAURANT_INFO = {
  name: 'Eet-Staminée In De Molen',
  address: 'Dorpsstraat 14, 3360 Bierbeek',
  phone: '+32 16 46 01 65',
  email: 'info@indemolen.com',
  facebook: 'www.facebook.com/indemolen',
  vat: 'BE0894019504 (Frojects BV)',
  welcomeParagraphs: [
    'Haddy, Frank en het team van Eet-Staminée In De Molen heten u van harte welkom en hopen dat jullie de authenticiteit van het Staminée, de verse streek- en bierkeuken van chef Kumar Gurung, de uitgebreide bierkaart en de ongedwongen sfeer weten te appreciëren.',
    'Kijk zeker op de borden voor onze suggesties en aarzel niet om verdere informatie te vragen.',
    'We danken jullie dan ook voor jullie bezoek en hopen jullie spoedig terug te zien.'
  ],
  houseRules: [
    'Op elke tafel kleeft een tafelnummer. Gelieve dit te onthouden — dat maakt het afrekenen aan den toog gemakkelijker.',
    'Om iedereen snel te kunnen bedienen en voor uw en onze veiligheid werken we met één vaste kassa aan de toog. Wij geven de voorkeur aan elektronische betalingen (cash betalen kan natuurlijk ook).',
    'Om iedereen tijdig en correct te kunnen bedienen aanvaarden wij maar één rekening per tafel.'
  ],
  openingHours: [
    { days: 'Maandag', hours: '11:30 - 01:00' },
    { days: 'Dinsdag', hours: '11:30 - 01:00' },
    { days: 'Woensdag', hours: '11:30 - 01:00' },
    { days: 'Donderdag', hours: '11:30 - 01:00' },
    { days: 'Vrijdag', hours: '11:30 - 02:00' },
    { days: 'Zaterdag', hours: '11:30 - 02:00' },
    { days: 'Zon- en feestdagen', hours: '10:00 - 00:00' }
  ] as OpeningHourRow[],
  kitchenHours: '11:30 - 21:00 doorlopend open'
};

export const MENU_SECTIONS: MenuSection[] = [
  // ===================== ETEN =====================
  {
    id: 'dagschotels',
    title: 'Dagschotels',
    group: 'eten',
    sectionPrice: '€13,90',
    items: [
      { name: 'Rode poonfilet met graanmosterdsaus en spinaziepuree', price: '€13,90' },
      { name: 'Cordon bleu met café de Parissaus en kroketten', price: '€13,90' }
    ]
  },
  {
    id: 'klassiekers',
    title: 'Klassiekers',
    group: 'eten',
    items: [
      { name: 'Rundercarpaccio truffelolie', note: 'voorgerecht', price: '€16,50' },
      { name: 'Ambachtelijke kaaskroketten', note: '2 / 3 stuks', price: '€12,40 / €15,50' },
      { name: 'Ambachtelijke garnaalkroketten', note: '2 / 3 stuks', price: '€16,50 / €22,40' },
      {
        name: 'Geflambeerde scampi met gember, koriander in een licht pikante roomsaus',
        note: '6 / 9 stuks',
        price: '€13,90 / €19,90'
      }
    ]
  },
  {
    id: 'suggesties',
    title: 'Suggesties',
    group: 'eten',
    items: [
      { name: 'Vol au vent', price: '€18,90' },
      { name: 'Hammetje "Geuze Marriage Parfait" met graanmosterdsaus', price: '€22,90' },
      { name: 'Salade met spekjes, geitenkaas en appeltjes', price: '€20,90' },
      { name: 'Rogvleugel in peterselie-botersaus met kappertjes en zeekraalpuree', price: '€25,90' },
      { name: 'Pompoenravioli met romige parmezaansaus, shiitake, salie en walnoten', price: '€20,90' },
      { name: 'Chicon gratin', price: '€18,90' },
      { name: 'Bio pasta (strozzapreti) met pancetta, Parijse champignons, prei en parmezaan', price: '€19,90' }
    ]
  },
  {
    id: 'soep',
    title: 'Soep',
    group: 'eten',
    items: [
      { name: 'Spruitjessoep met spekjes', price: '€5,00' }
    ]
  },
  {
    id: 'mosselen',
    title: 'Mosselen',
    group: 'eten',
    subtitle: 'Goudmerk bodemcultuur',
    items: [
      { name: 'Natuur', price: '€30,90' },
      { name: 'Witte wijn', price: '€31,90' },
      { name: 'Oriental', note: 'kokos, koriander, chili, citroengras, gember, curry', price: '€32,90' },
      { name: 'Maison', note: 'lichtpikante bisque', price: '€32,90' },
      { name: "In't groen", note: 'groene groenten en chorizo', price: '€32,90' }
    ]
  },
  {
    id: 'wildsuggesties',
    title: 'Wildsuggesties',
    group: 'eten',
    items: [
      {
        name: 'Wildragout van hert & everzwijn',
        note: 'met wintergroenten en amandelkroketten',
        price: '€24,90'
      },
      {
        name: 'Hazenrugfilet',
        note: 'met pastinaakcrème, boschampignons, wildjus, wildgarnituur en aardappelgratin',
        price: '€29,90'
      },
      {
        name: 'Hertensteak',
        note: 'met pastinaakcrème, wintergroenten, rodeportosaus, wildgarnituur en krokines van veenbes',
        price: '€29,90'
      },
      {
        name: 'Wildburger',
        note: 'met shiitake, witloof, poivradesaus, cheddar en koolsla',
        price: '€20,90'
      }
    ]
  },
  {
    id: 'rundsvlees',
    title: 'Rundsvlees Rondou Leuven',
    group: 'eten',
    items: [
      { name: 'BBB Tournedos', price: '€21,40' },
      { name: 'Ierse Ribeye / Galloway Entrecote', price: '€26,90' },
      { name: 'Schotse Aberdeen Filet Pur', price: '€28,90' },
      { name: 'Black Angus Entrecôte', note: '6 weken gerijpt', price: '€37,00' },
      { name: "Côte à l'os BBB", note: '2 weken gerijpt, 3 sauzen (2 personen)', price: '€52,90' },
      { name: 'Huisbereide steak Tartare', price: '€21,40' },
      { name: 'Extra portie aardappelbereiding', note: 'frietjes, molengras, kroketten, krieltjes natuur of gebakken krieltjes', price: '€4,00' },
      { name: 'Extra huisbereide saus', note: 'béarnaise, peperroom, archiduc, stilton blue of kruidenboter', price: '€3,50' },
      { name: 'Extra sla mixed', price: '€6,50' }
    ],
    footnotes: [
      'Keuze uit: frietjes, molengras, kroketten, krieltjes natuur of gebakken krieltjes.',
      'Huisbereide sauzen: béarnaise, peperroom, archiduc, stilton blue of kruidenboter.'
    ]
  },
  {
    id: 'snacks',
    title: 'Snacks',
    group: 'eten',
    items: [
      { name: 'Croque Monsieur', price: '€11,90' },
      { name: 'Croque Cheval', price: '€13,40' },
      { name: 'Spaghetti Bolognaise', note: 'klein / groot', price: '€10,50 / €12,50' }
    ]
  },
  {
    id: 'desserts',
    title: 'Desserts',
    group: 'eten',
    items: [
      { name: 'Dame Blanche', note: 'slagroom + €1,00', price: '€7,40' },
      { name: 'Crème brûlée', price: '€7,90' },
      { name: 'Moelleux met vanille-ijs', note: '± 20 min', price: '€9,40' },
      { name: 'Coupe colonel', price: '€8,40' },
      { name: 'Chocomousse', price: '€7,40' },
      { name: 'Pannenkoeken - suiker', note: 'enkel tussen 14u00 en 18u00', price: '€7,00' },
      { name: 'Pannenkoeken - siroop', note: 'enkel tussen 14u00 en 18u00', price: '€7,30' }
    ]
  },

  // ===================== DRANKEN & BIEREN =====================
  {
    id: 'bieren-vat',
    title: "Bieren van't vat",
    group: 'dranken',
    items: [
      { name: 'Stella Artois 25cl', abv: '5,2°', price: '€2,80' },
      { name: 'Stella Artois 33cl', abv: '5,2°', price: '€3,10' },
      { name: 'Hoegaarden', abv: '4,9°', price: '€2,90' },
      { name: 'Seizoenskeuze', note: 'Vraag info aan de garçon' }
    ]
  },
  {
    id: 'bieren-fles-25cl',
    title: 'Bieren op fles 25cl',
    group: 'dranken',
    items: [
      { name: 'De Koninck', abv: '5°', price: '€3,20' },
      { name: 'Hoegaarden Rosée', abv: '4,5°', price: '€3,70' },
      { name: 'Hoegaarden Rosé 0,0', abv: '0,0°', price: '€3,70' },
      { name: 'Palm', abv: '5,4°', price: '€3,20' },
      { name: 'Poperings Hommelbier', abv: '7,5°', price: '€3,60' },
      { name: 'Rodenbach', abv: '5,2°', price: '€3,50' },
      { name: 'Stella 0,0', abv: '0,0°', price: '€3,00' }
    ]
  },
  {
    id: 'alcoholarme-bieren',
    title: 'Alcoholarme bieren',
    group: 'dranken',
    items: [
      { name: 'Stella 0,0', abv: '0,0°', price: '€3,00' },
      { name: 'Hoegaarden Rosée 0,0', abv: '0,0°', price: '€3,70' },
      { name: 'La Trappe Nillis', abv: '0,0°', price: '€3,90' },
      { name: 'Leffe Blond 0,0', abv: '0,0°', price: '€3,90' },
      { name: 'Leffe Bruin 0,0', abv: '0,0°', price: '€3,90' },
      { name: 'Sportzot', abv: '0,4°', price: '€4,80' }
    ]
  },
  {
    id: 'trappisten',
    title: 'Trappisten',
    group: 'dranken',
    items: [
      { name: 'Chimay Rood', abv: '7°', price: '€3,90' },
      { name: 'Chimay Blauw', abv: '9°', price: '€4,70' },
      { name: 'Chimay Tripel', abv: '8°', price: '€4,00' },
      { name: 'Chimay 150 Groen', abv: '10°', price: '€5,70' },
      { name: 'La Trappe Puur Bio', abv: '4,7°', price: '€3,50' },
      { name: 'La Trappe Witte Trappist', abv: '5,5°', price: '€3,70' },
      { name: 'La Trappe Blond', abv: '6,5°', price: '€3,90' },
      { name: 'La Trappe Dubbel', abv: '7°', price: '€4,00' },
      { name: 'La Trappe Nillis', abv: '0,0°', price: '€3,90' },
      { name: 'La Trappe Tripel', abv: '8°', price: '€4,10' },
      { name: "La Trappe Isid'or", abv: '7,5°', price: '€4,50' },
      { name: 'La Trappe Quadrupel', abv: '10°', price: '€4,80' },
      { name: 'Orval', abv: '6,2°', price: '€4,50' },
      { name: 'Rochefort 6', abv: '7,5°', price: '€4,20' },
      { name: 'Rochefort 8', abv: '9,2°', price: '€4,70' },
      { name: 'Rochefort 10', abv: '11,3°', price: '€5,60' },
      { name: 'Rochefort Tripel', abv: '8,1°', price: '€5,00' },
      { name: 'Westmalle Dubbel', abv: '7°', price: '€3,90' },
      { name: 'Westmalle Tripel', abv: '9,5°', price: '€4,30' }
    ]
  },
  {
    id: 'abdijbieren',
    title: 'Abdijbieren',
    group: 'dranken',
    items: [
      { name: 'Achel Blond', abv: '8°', price: '€4,60' },
      { name: 'Achel Bruin', abv: '8°', price: '€4,60' },
      { name: 'Grimbergen Blond', abv: '6,7°', price: '€3,90' },
      { name: 'Grimbergen Bruin', abv: '6,5°', price: '€3,90' },
      { name: 'Leffe Blond', abv: '6,6°', price: '€3,90' },
      { name: 'Leffe Bruin', abv: '6,5°', price: '€3,90' },
      { name: 'Leffe Blond 0,0', abv: '0,0°', price: '€3,90' },
      { name: 'Leffe Bruin 0,0', abv: '0,0°', price: '€3,90' },
      { name: 'Sint-Bernardus Tripel', abv: '8°', price: '€4,70' },
      { name: 'Sint-Bernardus Pater 6', abv: '6,7°', price: '€3,90' },
      { name: 'Sint-Bernardus Prior 8', abv: '8°', price: '€4,30' },
      { name: 'Sint-Bernardus Abt 12', abv: '10°', price: '€5,10' }
    ]
  },
  {
    id: 'degustatiebieren',
    title: 'Degustatiebieren 33cl',
    group: 'dranken',
    items: [
      { name: 'Alpaide Zwarte Hoegaarden Tripel', abv: '10°', price: '€4,60' },
      { name: 'Alpaide Cuvée van de Generaal Blond', abv: '8,5°', price: '€4,60' },
      { name: 'Avec les bons voeux 37,5cl', abv: '9,5°', price: '€6,50' },
      { name: 'Barbar', abv: '8°', price: '€4,40' },
      { name: 'Bierbeek Bruin', abv: '6,2°', price: '€4,70' },
      { name: 'Bierbeek Saison', abv: '5,8°', price: '€4,70' },
      { name: 'Bierbeek Tripel', abv: '8°', price: '€4,70' },
      { name: 'Bierbeek Wit', abv: '5,1°', price: '€4,70' },
      { name: 'Boer', abv: '9,5°', price: '€4,70' },
      { name: 'Boerinneken', abv: '9,5°', price: '€4,70' },
      { name: 'Bourgogne des Flandres', abv: '5°', price: '€4,20' },
      { name: 'Brugse Zot Blond', abv: '6°', price: '€3,90' },
      { name: 'Brugse Zot Bruin', abv: '7,5°', price: '€4,20' },
      { name: 'Chouffe Houblon Dobbelen IPA Tripel', abv: '9°', price: '€5,50' },
      { name: 'Cornet', abv: '8,5°', price: '€4,20' },
      { name: 'Duvel', abv: '8,5°', price: '€4,30' },
      { name: 'Gordon Scotch', abv: '8,6°', price: '€4,70' },
      { name: 'Gouden Carolus Classic', abv: '8,5°', price: '€4,50' },
      { name: 'Gouden Carolus Tripel', abv: '9°', price: '€4,50' },
      { name: 'Gouden Carolus Hopsinjoor', abv: '8°', price: '€4,50' },
      { name: 'Hercule Stout', abv: '9°', price: '€5,90' },
      { name: 'Hoegaarden Grand Cru', abv: '8,5°', price: '€4,40' },
      { name: 'Hopus', abv: '8,3°', price: '€4,30' },
      { name: 'Karmeliet Tripel', abv: '8°', price: '€4,40' },
      { name: 'Kasteelbier Tripel', abv: '11°', price: '€4,50' },
      { name: 'Kasteelbier Bruin', abv: '11°', price: '€4,50' },
      { name: 'Kwak', abv: '8,4°', price: '€4,30' },
      { name: 'Le Fort', abv: '10°', price: '€4,40' },
      { name: 'Moinette Blond', abv: '8,5°', price: '€4,00' },
      { name: 'Moinette Bruin', abv: '8,5°', price: '€4,00' },
      { name: 'Omer Blond', abv: '8°', price: '€4,40' },
      { name: 'Quintine Blond', abv: '8°', price: '€4,50' },
      { name: 'Rodenbach Grand Cru', abv: '6°', price: '€5,20' },
      { name: 'Sportzot', abv: '0,4°', price: '€4,80' },
      { name: 'Troubadour Obscura', abv: '8,2°', price: '€4,70' },
      { name: 'Troubadour Magma', abv: '9°', price: '€4,90' },
      { name: 'Vedett', abv: '5,2°', price: '€3,70' },
      { name: 'Victoria', abv: '8,5°', price: '€4,90' },
      { name: 'Viven Blond', abv: '6,1°', price: '€4,20' },
      { name: 'Viven Bruin', abv: '6,1°', price: '€4,20' },
      { name: 'Viven Imperial IPA', abv: '8°', price: '€5,40' },
      { name: 'Viven Porter', abv: '7°', price: '€4,50' },
      { name: 'Wolf 7', abv: '7,4°', price: '€4,40' },
      { name: 'Wolf 8', abv: '8,2°', price: '€4,40' }
    ]
  },
  {
    id: 'geuze-fruitbier',
    title: 'Geuze, kriek en fruitbier',
    group: 'dranken',
    items: [
      { name: 'Kriek Belle Vue Extra', abv: '4,3°', price: '€3,60' },
      { name: 'Kriek Boon 37,5cl', abv: '4,5°', price: '€6,00' },
      { name: 'Liefmans Fruit (on the rocks)', abv: '3,8°', price: '€3,70' },
      { name: 'Oud Beersel Geuze 37,5cl', abv: '6°', price: '€7,60' },
      { name: 'Oude Geuze Boon Marriage Parfait 37,5cl', abv: '8°', price: '€7,60' },
      { name: 'Kriek Lindemans 35,5cl', abv: '3,5°', price: '€5,40' }
    ]
  },
  {
    id: 'fris-waters',
    title: 'Fris en Waters',
    group: 'dranken',
    items: [
      { name: 'Spa Reine plat water glas', price: '€2,80' },
      { name: 'Spa Intense bruisend water glas', price: '€2,80' },
      { name: 'Pepsi Cola glas', price: '€2,80' },
      { name: 'Pepsi Cola Zero glas', price: '€2,80' },
      { name: 'Spa Reine plat water fles 25cl', price: '€3,00' },
      { name: 'Spa Intense bruisend water fles 25cl', price: '€3,00' },
      { name: 'Spa Reine plat water liter', price: '€12,00' },
      { name: 'Spa Intense bruisend water liter', price: '€12,00' },
      { name: 'Tönissteiner Orange', price: '€3,10' },
      { name: 'Tönissteiner Citron', price: '€3,10' },
      { name: 'Mirinda Orange', price: '€3,00' },
      { name: '7 Up', price: '€3,00' },
      { name: 'Pepsi Cola flesje', price: '€3,00' },
      { name: 'Pepsi Cola Zero fles 25cl', price: '€3,00' },
      { name: 'Lipton Ice Tea', price: '€3,10' },
      { name: 'Orangina', price: '€3,20' },
      { name: 'Gini', price: '€3,20' },
      { name: 'Schweppes Tonic', price: '€3,20' },
      { name: 'Schweppes Agrum', price: '€3,20' },
      { name: 'Canada Dry', price: '€3,20' },
      { name: 'Cécémel', price: '€3,10' },
      { name: 'Fristi', price: '€3,10' },
      { name: 'Red Bull', price: '€4,00' },
      { name: 'Eskimo', price: '€6,00' }
    ]
  },
  {
    id: 'fruitsappen',
    title: 'Fruitsappen',
    group: 'dranken',
    items: [
      { name: 'Looza Ace', price: '€3,00' },
      { name: 'Looza Orange', price: '€3,00' },
      { name: 'Looza Appel', price: '€3,00' },
      { name: 'Looza Pompelmoes', price: '€3,00' },
      { name: 'Looza Tomaat', price: '€3,00' },
      { name: 'Looza Appel-Kers', price: '€3,00' },
      { name: 'Tönissteiner Vruchtenkorf', price: '€3,20' }
    ]
  },
  {
    id: 'lekker-warm',
    title: 'Lekker Warm',
    group: 'dranken',
    items: [
      { name: 'Warme Cécémel', price: '€3,70' },
      { name: 'Chocochino', price: '€4,20' },
      { name: 'Warme Melk', price: '€3,20' }
    ]
  },
  {
    id: 'thee',
    title: 'Thee',
    group: 'dranken',
    items: [
      { name: 'Natuur', price: '€3,00' },
      { name: 'Citroen', price: '€3,00' },
      { name: 'Melk', price: '€3,00' },
      { name: 'Rozenbottel', price: '€3,00' },
      { name: 'Linde', price: '€3,00' },
      { name: 'Kamille', price: '€3,00' },
      { name: 'Munt', price: '€3,00' },
      { name: 'Green', price: '€3,00' }
    ]
  },
  {
    id: 'koffie',
    title: 'Koffie',
    group: 'dranken',
    items: [
      { name: 'Espresso', price: '€3,00' },
      { name: 'Ristretto', price: '€3,00' },
      { name: 'Decafeïne', price: '€3,10' },
      { name: 'Cappuccino', price: '€3,90' },
      { name: 'Decappuccino', price: '€4,00' },
      { name: 'Koffie Verkeerd', price: '€3,80' },
      { name: 'Deca Verkeerd', price: '€3,90' },
      { name: 'Irish Coffee', price: '€7,00' },
      { name: 'Italian Coffee', price: '€7,00' },
      { name: 'French Coffee', price: '€8,00' }
    ]
  },
  {
    id: 'aperos',
    title: "Apero's & Jenevers",
    group: 'dranken',
    items: [
      { name: 'Aperol Spritz', price: '€6,70' },
      { name: 'Martini Bianco', price: '€3,80' },
      { name: 'Martini Rosso', price: '€3,80' },
      { name: 'Pastis Ricard', price: '€3,80' },
      { name: 'Kirr', price: '€4,00' },
      { name: 'Porto Wit', price: '€4,30' },
      { name: 'Porto Rood', price: '€4,30' },
      { name: 'Sherry', price: '€4,30' },
      { name: 'Bols Jong (jenever)', price: '€3,20' },
      { name: 'Bols Oud (jenever)', price: '€3,50' }
    ]
  },
  {
    id: 'wijnen-glas',
    title: 'Wijnen per glas',
    group: 'dranken',
    items: [
      { name: "Mont d'Hortes France wit", price: '€3,70' },
      { name: "Mont d'Hortes France rood", price: '€3,70' },
      { name: "Mont d'Hortes France rosé", price: '€3,70' },
      { name: 'Saladini Pilastri Bio Italy wit', price: '€4,20' },
      { name: 'Fedele Rosso Bio Italy rood', price: '€4,20' },
      { name: 'La Sardana Cava Brut', price: '€5,00' },
      { name: 'Kirr', price: '€4,00' }
    ]
  },
  {
    id: 'wijnen-fles',
    title: 'Wijnen per fles',
    group: 'dranken',
    items: [
      { name: "Mont d'Hortes France wit", price: '€21,00' },
      { name: "Mont d'Hortes France rood", price: '€21,00' },
      { name: "Mont d'Hortes France rosé", price: '€21,00' },
      { name: 'Saladini Pilastri Bio Italy wit', price: '€23,50' },
      { name: 'Fedele Rosso Bio Italy rood', price: '€23,50' },
      { name: 'Espinho Colheita Portugal rood', price: '€26,50' },
      { name: 'Sylla Obage (Ventoux) Frankrijk rood', price: '€35,00' },
      { name: 'La Sardana Cava Brut', price: '€30,00' }
    ]
  },
  {
    id: 'plezant-straf',
    title: 'Plezant Straf & Sterke Dranken',
    group: 'dranken',
    items: [
      { name: 'Amaretto di Saronno', note: 'Plezant Straf', price: '€5,20' },
      { name: 'Baileys', note: 'Plezant Straf', price: '€5,20' },
      { name: 'Campari', note: 'Plezant Straf', price: '€4,20' },
      { name: 'Passoa', note: 'Plezant Straf', price: '€4,50' },
      { name: 'Pisang Ambon', note: 'Plezant Straf', price: '€4,50' },
      { name: 'Bacardi Rum', note: 'Straf', price: '€5,50' },
      { name: 'Havana Añejo Especial', note: 'Straf', price: '€6,50' },
      { name: 'Courvoisier VS', note: 'Straf', price: '€6,70' },
      { name: 'Sambuca', note: 'Straf', price: '€5,70' },
      { name: "Gordon's Gin", note: 'Straf', price: '€5,50' },
      { name: "Hendrick's Gin", note: 'Straf', price: '€8,00' },
      { name: 'Smirnoff Vodka', note: 'Straf', price: '€5,50' },
      { name: 'Johnnie Walker Red Label', note: 'Straf', price: '€5,50' },
      { name: 'J&B Whiskey', note: 'Straf', price: '€5,50' },
      { name: "Jack Daniel's Bourbon", note: 'Straf', price: '€6,50' }
    ]
  },
  {
    id: 'versnaperingen',
    title: 'Voor de snoepers & Versnaperingen',
    group: 'dranken',
    items: [
      { name: 'Chips', note: 'zout / paprika / pickles', price: '€2,80' },
      { name: 'Chocolade', price: '€2,80' },
      { name: 'Portie Kaas', price: '€4,30' },
      { name: 'Portie Salami', price: '€4,30' },
      { name: 'Portie Gemengd', price: '€4,30' },
      { name: 'Portie Abdijkaas', price: '€6,50' },
      { name: 'Portie Pens (wit/zwart)', note: 'mosterd of pickles', price: '€4,30' },
      { name: 'Portie Cervela', note: 'met mosterd of pickles', price: '€4,30' }
    ]
  }
];
