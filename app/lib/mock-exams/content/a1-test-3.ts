import type { ExamDefinition, ExamItem, ExamOption } from "../types";

const tf: ExamOption[] = [
  { id: "R", text: "Richtig" },
  { id: "F", text: "Falsch" },
];

function abc(a: string, b: string, c: string): ExamOption[] {
  return [
    { id: "a", text: a },
    { id: "b", text: b },
    { id: "c", text: c },
  ];
}

function item(number: number, prompt: string, options: ExamOption[], correct: string, extra: Partial<ExamItem> = {}): ExamItem {
  return { id: `a1-t3-${number}`, number, prompt, options, correct, ...extra };
}

export const a1Test3: ExamDefinition = {
  id: "a1-test-3",
  level: "A1",
  number: 3,
  version: 1,
  title: "A1 · Test 3",
  writtenMinutes: 65,
  speakingMinutes: 15,
  writtenOrder: ["listening", "reading", "writing"],
  sectionMinutes: { listening: 20, reading: 25, writing: 20 },
  listening: {
    instruction: "Dieser Test hat drei Teile. Sie hören kurze Gespräche und Ansagen. Zu jedem Text gibt es eine Aufgabe. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a1-t3-l1",
        instruction: "Teil 1: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-3/hoeren-teil1-v2.mp3",
        playLimit: 2,
        transcript: [
          "Beispiel: Frau: Guten Tag, ich möchte eine Fahrkarte nach Bonn. Mann: Einfach oder hin und zurück? Frage: Was möchte die Frau kaufen? Antwort a.",
          "Nummer 1. Mann: Guten Tag, ich habe einen Termin bei Frau Wolf. Empfangsdame: Um 16 Uhr 30, im ersten Stock. Mann: Danke schön.",
          "Nummer 2. Verkäuferin: Die Hose kostet 39 Euro und das T-Shirt 12 Euro. Kundin: Das T-Shirt ist schön. Ich nehme nur das T-Shirt.",
          "Nummer 3. Arzt: Ihr Hals ist entzündet. Trinken Sie viel Tee und bleiben Sie zwei Tage zu Hause. Frau: Vielen Dank, Doktor.",
          "Nummer 4. Makler: Die Wohnung hat ein Schlafzimmer, ein Wohnzimmer und einen großen Balkon. Die Küche ist klein, aber schön. Frau: Der Balkon ist toll.",
          "Nummer 5. Kunde: Entschuldigung, ich habe meinen Rucksack im Zug vergessen. Mitarbeiterin: Kein Problem, wir fragen beim Fundbüro nach. Kunde: Danke.",
          "Nummer 6. Frau: Hallo Peter, wir grillen am Sonntag im Garten. Hast du Zeit? Mann: Ja, gern. Ich komme um 14 Uhr.",
        ].join("\n"),
        example: { prompt: "Was möchte die Frau kaufen?", answer: "Eine Fahrkarte nach Bonn." },
        items: [
          item(1, "Wann beginnt der Termin bei Frau Wolf?", abc("Um 15:30 Uhr", "Um 16:00 Uhr", "Um 16:30 Uhr"), "c"),
          item(2, "Was kauft die Kundin?", abc("Ein T-Shirt", "Eine Hose", "Eine Jacke"), "a"),
          item(3, "Was soll die Frau machen?", abc("Sie soll viel Kaffee trinken.", "Sie soll zwei Tage zu Hause bleiben.", "Sie soll im Krankenhaus bleiben."), "b"),
          item(4, "Was ist groß?", abc("Der Balkon", "Die Küche", "Das Schlafzimmer"), "a"),
          item(5, "Was hat der Mann im Zug vergessen?", abc("Seinen Koffer", "Seinen Rucksack", "Seine Tasche"), "b"),
          item(6, "Wann kommt Peter?", abc("Um 14 Uhr", "Um 15 Uhr", "Um 16 Uhr"), "a"),
        ],
      },
      {
        id: "a1-t3-l2",
        instruction: "Teil 2: Kreuzen Sie an: Richtig oder Falsch. Sie hören jeden Text einmal.",
        audioSrc: "/audio/exams/a1-test-3/hoeren-teil2-v2.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 7. Achtung, eine Durchsage: Der Zug nach Frankfurt fährt heute von Gleis 9 ab. Er hat keine Verspätung.",
          "Nummer 8. Guten Tag, hier ist die Bäckerei Kornblume. Am Sonntag sind wir geschlossen, aber am Montag ab 7 Uhr wieder geöffnet.",
          "Nummer 9. Liebe Fahrgäste, der Aufzug ist leider kaputt. Bitte benutzen Sie die Treppe.",
          "Nummer 10. Hallo Julia, ich bin heute Abend beim Sport. Lass uns morgen um 18 Uhr telefonieren. Ich rufe dich an.",
        ].join("\n"),
        items: [
          item(7, "Der Zug nach Frankfurt fährt von Gleis 9 ab.", tf, "R"),
          item(8, "Die Bäckerei ist am Montag geschlossen.", tf, "F"),
          item(9, "Die Fahrgäste sollen die Treppe benutzen.", tf, "R"),
          item(10, "Die Freunde telefonieren heute Abend.", tf, "F"),
        ],
      },
      {
        id: "a1-t3-l3",
        instruction: "Teil 3: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-3/hoeren-teil3-v2.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 11. Liebe Besucher, das Stadtmuseum ist heute wegen einer Renovierung geschlossen. Ab morgen sind wir wieder von 10 bis 18 Uhr geöffnet.",
          "Nummer 12. Hallo Tina, hier ist Max. Ich habe meine Fahrkarte zu Hause vergessen. Kannst du mir bitte 5 Euro leihen? Ich gebe sie dir morgen zurück.",
          "Nummer 13. Das Kaufhaus am Markt ist am Samstag von 9 bis 18 Uhr geöffnet. Am Sonntag bleibt es geschlossen.",
          "Nummer 14. Entschuldigung, wie komme ich zum Hauptbahnhof? Nehmen Sie die U-Bahn Linie 2 und steigen Sie am Dom aus. Der Bahnhof ist direkt am Dom.",
          "Nummer 15. Hallo Oma, hier ist Lena. Ich komme am Freitag etwas später, weil ich noch einen Arzttermin habe. Bitte warte nicht mit dem Abendessen.",
        ].join("\n"),
        items: [
          item(11, "Warum ist das Museum heute geschlossen?", abc("Wegen einer Feier", "Wegen einer Renovierung", "Wegen Urlaub"), "b"),
          item(12, "Was braucht Max?", abc("Geld für die Fahrkarte", "Eine neue Fahrkarte", "Ein Taxi"), "a"),
          item(13, "Wann schließt das Kaufhaus am Samstag?", abc("Um 16 Uhr", "Um 18 Uhr", "Um 20 Uhr"), "b"),
          item(14, "Welche U-Bahn muss die Person nehmen?", abc("Linie 2", "Linie 4", "Linie 12"), "a"),
          item(15, "Warum kommt Lena später?", abc("Sie hat einen Arzttermin.", "Ihr Zug hat Verspätung.", "Sie arbeitet länger."), "a"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat drei Teile. Sie lesen kurze Briefe, Anzeigen und Texte. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a1-t3-r1",
        instruction: "Teil 1: Lesen Sie die beiden Texte und die Aufgaben 1 bis 5. Kreuzen Sie an: Richtig oder Falsch.",
        example: { prompt: "Lena fährt nächste Woche nach Berlin.", answer: "Richtig – sie schreibt, dass sie mit ihrer Klasse nach Berlin fährt." },
        passage: [
          "Text A – E-Mail",
          "Hallo Nina,",
          "ich fahre nächste Woche mit meiner Klasse nach Berlin. Wir besuchen das Museum und den Tierpark. Die Fahrt dauert mit dem Bus etwa fünf Stunden. Ich schicke dir ein Foto vom Brandenburger Tor.",
          "Liebe Grüße",
          "Lena",
          "",
          "Text B – Aushang im Haus",
          "Liebe Hausbewohner,",
          "am Dienstag von 8 bis 12 Uhr wird das Wasser im Haus abgestellt. Die Reparatur dauert nur einen Vormittag. Bitte füllen Sie am Montagabend genug Wasser in Flaschen.",
          "Vielen Dank",
          "Ihre Hausverwaltung",
        ].join("\n"),
        items: [
          item(1, "Lena fährt mit dem Zug nach Berlin.", tf, "F"),
          item(2, "Lena fährt nächste Woche mit ihrer Klasse nach Berlin.", tf, "R"),
          item(3, "Die Busfahrt dauert etwa fünf Stunden.", tf, "R"),
          item(4, "Am Dienstag ist das Wasser von 8 bis 12 Uhr abgestellt.", tf, "R"),
          item(5, "Die Bewohner sollen am Dienstagabend Wasser in Flaschen füllen.", tf, "F"),
        ],
      },
      {
        id: "a1-t3-r2",
        instruction: "Teil 2: Lesen Sie die Texte und die Aufgaben 6 bis 10. Wo finden Sie Informationen? Kreuzen Sie an: a oder b.",
        example: { prompt: "Sie möchten am Samstagabend einen Film sehen.", answer: "a – Das Kino Lichtspiel zeigt am Samstag einen neuen Film." },
        items: [
          item(6, "Sie möchten ein Zimmer für drei Nächte buchen.", [
            { id: "a", text: "Pension Alpenruh – Zimmer frei, 55 Euro pro Nacht." },
            { id: "b", text: "Reisebüro Sonnenschein – Busreisen und Flugtickets." },
          ], "a", { context: "Anzeige A: Pension Alpenruh – Zimmer frei, 55 Euro pro Nacht.\nAnzeige B: Reisebüro Sonnenschein – Busreisen und Flugtickets." }),
          item(7, "Sie möchten am Wochenende einen Tisch für ein Abendessen reservieren.", [
            { id: "a", text: "Kino Lichtspiel – neuer Film am Samstag." },
            { id: "b", text: "Restaurant Zur Linde – Tischreservierung auch am Wochenende." },
          ], "b", { context: "Anzeige A: Kino Lichtspiel – neuer Film am Samstag.\nAnzeige B: Restaurant Zur Linde – Tischreservierung auch am Wochenende." }),
          item(8, "Ihr Laptop ist kaputt und Sie brauchen Hilfe.", [
            { id: "a", text: "Bäckerei Stolle – frische Brötchen und Kuchen." },
            { id: "b", text: "Computerhilfe Braun – Reparatur von Laptops und PCs." },
          ], "b", { context: "Anzeige A: Bäckerei Stolle – frische Brötchen und Kuchen.\nAnzeige B: Computerhilfe Braun – Reparatur von Laptops und PCs." }),
          item(9, "Sie möchten einen Deutschkurs am Abend besuchen.", [
            { id: "a", text: "Volkshochschule Mitte – Deutsch A1, Abendkurse ab 18 Uhr." },
            { id: "b", text: "Musikschule Ton – Gesangsunterricht am Nachmittag." },
          ], "a", { context: "Anzeige A: Volkshochschule Mitte – Deutsch A1, Abendkurse ab 18 Uhr.\nAnzeige B: Musikschule Ton – Gesangsunterricht am Nachmittag." }),
          item(10, "Sie suchen ein Geschenk für Ihr Enkelkind.", [
            { id: "a", text: "Spielwaren Fuchs – Spielzeug und Spiele für Kinder." },
            { id: "b", text: "Bürobedarf Schreiber – Papier, Stifte und Ordner." },
          ], "a", { context: "Anzeige A: Spielwaren Fuchs – Spielzeug und Spiele für Kinder.\nAnzeige B: Bürobedarf Schreiber – Papier, Stifte und Ordner." }),
        ],
      },
      {
        id: "a1-t3-r3",
        instruction: "Teil 3: Lesen Sie die Situationen und die Aufgaben 11 bis 15. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        items: [
          item(11, "Sie sind im Café und möchten einen Kaffee bestellen. Was sagen Sie?", abc(
            "Einen Kaffee, bitte.",
            "Die Rechnung, bitte.",
            "Ich suche den Ausgang.",
          ), "a"),
          item(12, "Sie sitzen im Zug und möchten wissen, wann Sie in München ankommen. Was fragen Sie?", abc(
            "Wo ist der nächste Bahnhof?",
            "Wann kommt der Zug in München an?",
            "Wie viel kostet ein Kaffee?",
          ), "b"),
          item(13, "Sie sind beim Arzt und haben Halsschmerzen. Was sagen Sie?", abc(
            "Ich habe Halsschmerzen.",
            "Ich möchte einen Kaffee.",
            "Wie viel kostet das Zimmer?",
          ), "a"),
          item(14, "Sie sind im Hotel. Die Heizung in Ihrem Zimmer ist kaputt. Was sagen Sie an der Rezeption?", abc(
            "Entschuldigung, die Heizung in meinem Zimmer ist kaputt.",
            "Ich möchte ein Glas Wasser, bitte.",
            "Der Zug hat Verspätung.",
          ), "a"),
          item(15, "Sie sind im Supermarkt und suchen Reis. Was fragen Sie?", abc(
            "Wo ist die Kasse?",
            "Kann ich mit Karte zahlen?",
            "Entschuldigung, wo finde ich den Reis?",
          ), "c"),
        ],
      },
    ],
  },
  writing: {
    instruction: "Dieser Test hat zwei Teile. Sie füllen ein Formular aus und schreiben einen kurzen Text. Wörterbücher sind nicht erlaubt.",
    parts: [
      {
        kind: "form",
        id: "form",
        title: "Teil 1 · Formular",
        instruction: "Lesen Sie die Informationen und füllen Sie das Formular aus. Sie haben 5 Minuten.",
        context: "Anmeldung Fotokurs\nName: Santos\nVorname: Miguel\nGeburtsdatum: 21.11.1991\nStraße: Parkallee 32\nOrt: 28195 Bremen\nTelefon: 0176 903258",
        example: { label: "Wohnort", value: "Bremen" },
        fields: [
          { id: "family", label: "Familienname", accepted: ["Santos"] },
          { id: "given", label: "Vorname", accepted: ["Miguel"] },
          { id: "birth", label: "Geburtsdatum", accepted: ["21.11.1991", "21.11.91", "21. November 1991"] },
          { id: "street", label: "Straße und Hausnummer", accepted: ["Parkallee 32", "Parkallee 32, 28195 Bremen"] },
          { id: "phone", label: "Telefon", accepted: ["0176 903258", "0176903258", "0176 903 258"] },
        ],
      },
      {
        kind: "text",
        id: "message",
        title: "Teil 2 · Kurze E-Mail",
        instruction: "Schreiben Sie eine kurze E-Mail (ca. 30 Wörter).",
        prompt: "Sie haben eine neue Arbeit in Hamburg gefunden. Schreiben Sie eine E-Mail an Ihre Freundin Julia.",
        points: [
          "Erzählen Sie, dass Sie eine neue Arbeit in Hamburg haben.",
          "Fragen Sie Julia, ob sie Sie am Wochenende besucht.",
          "Sagen Sie, dass Sie noch eine Wohnung suchen.",
        ],
        minWords: 0,
        maxWords: 45,
        targetWords: "ca. 30 Wörter",
      },
    ],
  },
  speaking: {
    instruction: "Die mündliche Prüfung dauert etwa 15 Minuten. Es gibt keine Vorbereitungszeit. Sie sprechen mit einer simulierten Partnerin oder einem simulierten Partner.",
    parts: [
      {
        part: 1,
        title: "Teil 1 · Sich vorstellen",
        instruction: "Stellen Sie sich vor und buchstabieren Sie einen Namen. Nennen Sie auch eine Nummer.",
        turns: [
          {
            id: "a1-t3-s1", part: 1, title: "Sich vorstellen",
            instruction: "Stellen Sie sich vor. Sprechen Sie über die Stichworte.",
            prompt: "Name · Alter · Wohnort · Sprachen · Beruf · Hobby",
            maxSeconds: 60,
          },
          {
            id: "a1-t3-s2", part: 1, title: "Buchstabieren und Nummer",
            instruction: "Buchstabieren Sie den Namen. Nennen Sie danach die Nummer.",
            prompt: "Name: Albrecht · Nummer: 0178 621549",
            maxSeconds: 45,
          },
        ],
      },
      {
        part: 2,
        title: "Teil 2 · Fragen und Antworten",
        instruction: "Sie sprechen mit Ihrem Partner über zwei Themen. Stellen Sie Fragen und antworten Sie.",
        turns: [
          {
            id: "a1-t3-s3", part: 2, title: "Thema: Einkaufen",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Einkaufen: Fragen Sie, wo Ihr Partner gern einkauft und was er dort kauft.",
            maxSeconds: 30,
          },
          {
            id: "a1-t3-s4", part: 2, title: "Thema: Einkaufen",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Wo kaufen Sie gern ein? Was kaufen Sie dort?",
            partnerText: "Wo kaufen Sie gern ein? Was kaufen Sie dort?",
            maxSeconds: 30,
          },
          {
            id: "a1-t3-s5", part: 2, title: "Thema: Freizeit",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Freizeit: Fragen Sie, was Ihr Partner in der Freizeit macht und welchen Sport er mag.",
            maxSeconds: 30,
          },
          {
            id: "a1-t3-s6", part: 2, title: "Thema: Freizeit",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Was machen Sie in Ihrer Freizeit? Welchen Sport mögen Sie?",
            partnerText: "Was machen Sie in Ihrer Freizeit? Welchen Sport mögen Sie?",
            maxSeconds: 30,
          },
        ],
      },
      {
        part: 3,
        title: "Teil 3 · Bitten und reagieren",
        instruction: "Formulieren Sie eine Bitte und reagieren Sie auf eine Bitte.",
        turns: [
          {
            id: "a1-t3-s7", part: 3, title: "Eine Bitte formulieren",
            instruction: "Sie sind im Büro. Formulieren Sie eine Bitte.",
            prompt: "Ihr Kugelschreiber ist leer. Bitten Sie Ihren Partner um einen Stift.",
            maxSeconds: 30,
          },
          {
            id: "a1-t3-s8", part: 3, title: "Auf eine Bitte reagieren",
            instruction: "Ihr Partner hat eine Bitte. Reagieren Sie.",
            prompt: "Ich habe Durst. Bitte bring mir ein Glas Wasser.",
            partnerText: "Ich habe Durst. Bitte bring mir ein Glas Wasser.",
            maxSeconds: 30,
          },
        ],
      },
    ],
  },
};
