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
  return { id: `a1-t1-${number}`, number, prompt, options, correct, ...extra };
}

export const a1Test1: ExamDefinition = {
  id: "a1-test-1",
  level: "A1",
  number: 1,
  version: 1,
  title: "A1 · Test 1",
  writtenMinutes: 65,
  speakingMinutes: 15,
  writtenOrder: ["listening", "reading", "writing"],
  sectionMinutes: { listening: 20, reading: 25, writing: 20 },
  listening: {
    instruction: "Dieser Test hat drei Teile. Sie hören kurze Gespräche und Ansagen. Zu jedem Text gibt es eine Aufgabe. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a1-t1-l1",
        instruction: "Teil 1: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-1/hoeren-teil1-v2.mp3",
        playLimit: 2,
        transcript: [
          "Beispiel: Frau: Entschuldigung, wo ist Herr Schneider? Mann: Er ist in Zimmer 254 im zweiten Stock. Frage: Wo ist Herr Schneider? Antwort b.",
          "Nummer 1. Frau: Entschuldigung, wann fährt der nächste Zug nach Köln? Mann: Um 14 Uhr 20, von Gleis 4. Frau: Und wie lange dauert die Fahrt? Mann: Etwa eine Stunde.",
          "Nummer 2. Mann: Guten Tag. Was kostet ein Kaffee? Frau: 2 Euro 80. Mann: Und ein Stück Kuchen? Frau: 3 Euro 50. Mann: Dann nehme ich beides.",
          "Nummer 3. Frau: Guten Tag, ich habe seit gestern Kopfschmerzen. Arzt: Nehmen Sie diese Tabletten zweimal am Tag. Frau: Vielen Dank.",
          "Nummer 4. Makler: Die Wohnung hat zwei Zimmer, eine Küche und ein Bad. Sie ist 55 Quadratmeter groß. Frau: Gibt es auch einen Balkon? Makler: Nein, leider nicht.",
          "Nummer 5. Kollegin: Herr Braun, Ihr Termin mit Frau Meyer ist morgen um 10 Uhr. Herr Braun: Ach, ich dachte um 11 Uhr. Danke.",
          "Nummer 6. Verkäuferin: Kann ich Ihnen helfen? Kunde: Ich suche ein Geschenk für meine Schwester. Verkäuferin: Wie wäre es mit diesem Schal? Er ist warm und nicht teuer. Kunde: Ja, den nehme ich.",
        ].join("\n"),
        example: { prompt: "Wo ist Herr Schneider?", answer: "Er ist in Zimmer 254 im zweiten Stock." },
        items: [
          item(1, "Wann fährt der Zug nach Köln?", abc("Um 14:20 Uhr", "Um 14:40 Uhr", "Um 15:20 Uhr"), "a"),
          item(2, "Was kosten Kaffee und Kuchen zusammen?", abc("5,30 Euro", "6,30 Euro", "6,80 Euro"), "b"),
          item(3, "Wie oft soll die Frau die Tabletten nehmen?", abc("Einmal am Tag", "Zweimal am Tag", "Dreimal am Tag"), "b"),
          item(4, "Was hat die Wohnung nicht?", abc("Einen Balkon", "Eine Küche", "Zwei Zimmer"), "a"),
          item(5, "Wann ist der Termin von Herrn Braun?", abc("Um 9 Uhr", "Um 10 Uhr", "Um 11 Uhr"), "b"),
          item(6, "Was kauft der Mann?", abc("Einen Schal", "Eine Jacke", "Ein Buch"), "a"),
        ],
      },
      {
        id: "a1-t1-l2",
        instruction: "Teil 2: Kreuzen Sie an: Richtig oder Falsch. Sie hören jeden Text einmal.",
        audioSrc: "/audio/exams/a1-test-1/hoeren-teil2-v2.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 7. Liebe Fahrgäste, der Zug nach Hamburg hat heute 15 Minuten Verspätung. Er fährt von Gleis 7 ab.",
          "Nummer 8. Achtung, eine Durchsage: Der Supermarkt schließt heute wegen einer Inventur schon um 18 Uhr.",
          "Nummer 9. Guten Abend, hier ist die Praxis Doktor König. Wir haben morgen wegen einer Fortbildung geschlossen. In Notfällen rufen Sie bitte die 112 an.",
          "Nummer 10. Hallo Lisa, ich bin heute Abend im Kino. Der Film beginnt um 20 Uhr. Treffen wir uns vorher um 19 Uhr 30 am Eingang?",
        ].join("\n"),
        items: [
          item(7, "Der Zug nach Hamburg fährt von Gleis 7.", tf, "R"),
          item(8, "Der Supermarkt ist heute länger geöffnet.", tf, "F"),
          item(9, "Die Praxis ist morgen geschlossen.", tf, "R"),
          item(10, "Die Freunde treffen sich um 20 Uhr am Kino.", tf, "F"),
        ],
      },
      {
        id: "a1-t1-l3",
        instruction: "Teil 3: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-1/hoeren-teil3-v2.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 11. Guten Tag, hier ist die Bäckerei Sonne. Leider sind wir heute krank. Wir öffnen morgen wieder wie gewohnt.",
          "Nummer 12. Hallo Tom, hier ist Nina. Kannst du mir bitte den Schlüssel für die Wohnung mitbringen? Ich habe meinen zu Hause vergessen.",
          "Nummer 13. Liebe Kunden, unsere Öffnungszeiten am Samstag sind von 9 bis 14 Uhr. Am Sonntag bleibt das Geschäft geschlossen.",
          "Nummer 14. Entschuldigung, ich suche den Bahnhof. Ist er weit von hier? Nein, gehen Sie geradeaus und dann die zweite Straße links. Der Bahnhof ist auf der rechten Seite.",
          "Nummer 15. Hallo Papa, ich komme heute etwas später. Mein Zug hat 20 Minuten Verspätung. Bitte warte nicht am Bahnhof.",
        ].join("\n"),
        items: [
          item(11, "Warum ist die Bäckerei heute geschlossen?", abc("Sie ist im Urlaub.", "Sie hat renoviert.", "Mitarbeiter sind krank."), "c"),
          item(12, "Was braucht Nina?", abc("Einen Schlüssel", "Ein Handy", "Eine Adresse"), "a"),
          item(13, "Wann ist das Geschäft am Samstag geöffnet?", abc("Von 8 bis 14 Uhr", "Von 9 bis 14 Uhr", "Von 9 bis 18 Uhr"), "b"),
          item(14, "Wohin muss die Person gehen?", abc("Geradeaus, dann die zweite Straße links", "Geradeaus, dann die erste Straße rechts", "Rechts, dann die zweite Straße links"), "a"),
          item(15, "Was ist das Problem?", abc("Der Zug ist zu spät.", "Die Tochter hat keine Fahrkarte.", "Der Vater ist am falschen Bahnhof."), "a"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat drei Teile. Sie lesen kurze Briefe, Anzeigen und Texte. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a1-t1-r1",
        instruction: "Teil 1: Lesen Sie die beiden Texte und die Aufgaben 1 bis 5. Kreuzen Sie an: Richtig oder Falsch.",
        example: { prompt: "Lis Zug kommt aus Hannover.", answer: "Falsch – der Zug kommt in Hannover an." },
        passage: [
          "Text A – E-Mail",
          "Hallo Emma,",
          "ich bin am Freitag für drei Tage in München. Mein Zug kommt um 17:40 Uhr am Hauptbahnhof an. Kannst du mich abholen? Wir können danach noch etwas essen gehen.",
          "Liebe Grüße",
          "Jonas",
          "",
          "Text B – Aushang im Haus",
          "Liebe Nachbarn,",
          "am Samstag feiern wir im Garten ein Sommerfest. Wir beginnen um 18 Uhr und enden gegen 22 Uhr. Bitte parken Sie nicht vor unserem Haus. Vielen Dank!",
          "Familie Weber",
        ].join("\n"),
        items: [
          item(1, "Jonas bleibt drei Tage in München.", tf, "R"),
          item(2, "Jonas kommt am Freitagmorgen in München an.", tf, "F"),
          item(3, "Das Sommerfest findet im Haus statt.", tf, "F"),
          item(4, "Die Nachbarn sollen ihr Auto nicht vor dem Haus parken.", tf, "R"),
          item(5, "Das Fest endet um 22 Uhr.", tf, "R"),
        ],
      },
      {
        id: "a1-t1-r2",
        instruction: "Teil 2: Lesen Sie die Texte und die Aufgaben 6 bis 10. Wo finden Sie Informationen? Kreuzen Sie an: a oder b.",
        example: { prompt: "Sie wollen wissen: Regnet es in Deutschland?", answer: "b – Der Wetterdienst informiert über das Wetter." },
        items: [
          item(6, "Sie möchten am Sonntag einen Kuchen essen gehen.", [
            { id: "a", text: "Café Waldblick – Sonntags geschlossen." },
            { id: "b", text: "Bäckerei Krone – Sonntag geöffnet, hausgemachte Kuchen." },
          ], "b", { context: "Anzeige A: Café Waldblick – Sonntags geschlossen.\nAnzeige B: Bäckerei Krone – Sonntag geöffnet, hausgemachte Kuchen." }),
          item(7, "Sie suchen ein Zimmer für eine Nacht.", [
            { id: "a", text: "Sprachschule Lingua – Kurse am Abend." },
            { id: "b", text: "Hotel zur Post – Einzelzimmer frei, 60 Euro pro Nacht." },
          ], "b", { context: "Anzeige A: Sprachschule Lingua – Kurse am Abend.\nAnzeige B: Hotel zur Post – Einzelzimmer frei, 60 Euro pro Nacht." }),
          item(8, "Sie möchten ein Fahrrad reparieren lassen.", [
            { id: "a", text: "Fahrradladen Müller – Reparaturen täglich, neue Bremsen." },
            { id: "b", text: "Sportverein Nord – Fußball am Wochenende." },
          ], "a", { context: "Anzeige A: Fahrradladen Müller – Reparaturen täglich, neue Bremsen.\nAnzeige B: Sportverein Nord – Fußball am Wochenende." }),
          item(9, "Sie brauchen einen Deutschkurs für Anfänger.", [
            { id: "a", text: "Buchhandlung Seitenblick – Bücher und Zeitschriften." },
            { id: "b", text: "Sprachschule Lingua – Deutsch A1, Montag und Mittwoch." },
          ], "b", { context: "Anzeige A: Buchhandlung Seitenblick – Bücher und Zeitschriften.\nAnzeige B: Sprachschule Lingua – Deutsch A1, Montag und Mittwoch." }),
          item(10, "Sie möchten am Samstagabend ins Kino gehen.", [
            { id: "a", text: "Stadtmuseum – Samstag 10 bis 17 Uhr." },
            { id: "b", text: "Kino Filmhaus – Samstag 20 Uhr, Komödie." },
          ], "b", { context: "Anzeige A: Stadtmuseum – Samstag 10 bis 17 Uhr.\nAnzeige B: Kino Filmhaus – Samstag 20 Uhr, Komödie." }),
        ],
      },
      {
        id: "a1-t1-r3",
        instruction: "Teil 3: Lesen Sie die Situationen und die Aufgaben 11 bis 15. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        items: [
          item(11, "Sie möchten in einem Restaurant einen Tisch reservieren. Was sagen Sie?", abc(
            "Ich möchte einen Tisch für zwei Personen reservieren.",
            "Ich habe mein Zimmer schon bezahlt.",
            "Der Zug hat Verspätung.",
          ), "a"),
          item(12, "Sie sind im Zug und möchten wissen, wann Sie in Berlin ankommen.", abc(
            "Wie viel kostet die Fahrkarte?",
            "Wann kommt der Zug in Berlin an?",
            "Wo ist der Bahnhof?",
          ), "b"),
          item(13, "Sie haben einen Termin beim Arzt und möchten ihn verschieben.", abc(
            "Ich möchte den Termin leider verschieben.",
            "Ich nehme die Tabletten dreimal täglich.",
            "Hier ist meine Versicherungskarte.",
          ), "a"),
          item(14, "Sie sehen im Geschäft eine Jacke und möchten sie anprobieren.", abc(
            "Wie viel ist das?",
            "Kann ich die Jacke bitte anprobieren?",
            "Ich suche den Bahnhof.",
          ), "b"),
          item(15, "Sie sind zu spät zur Arbeit. Was sagen Sie Ihrer Kollegin?", abc(
            "Entschuldigung, mein Bus hatte Verspätung.",
            "Das Wetter ist heute sehr schön.",
            "Der Urlaub war sehr schön.",
          ), "a"),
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
        context: "Anmeldung Stadtbibliothek\nName: Kumar\nVorname: Rohan\nGeburtsdatum: 12.05.1994\nStraße: Bergstraße 18\nOrt: 45127 Essen\nTelefon: 0172 445819",
        example: { label: "Wohnort", value: "Essen" },
        fields: [
          { id: "family", label: "Familienname", accepted: ["Kumar"] },
          { id: "given", label: "Vorname", accepted: ["Rohan"] },
          { id: "birth", label: "Geburtsdatum", accepted: ["12.05.1994", "12. Mai 1994"] },
          { id: "street", label: "Straße und Hausnummer", accepted: ["Bergstraße 18", "Bergstr. 18", "Bergstraße 18, 45127 Essen"] },
          { id: "phone", label: "Telefon", accepted: ["0172 445819", "0172445819", "0172 445 819"] },
        ],
      },
      {
        kind: "text",
        id: "message",
        title: "Teil 2 · Kurze E-Mail",
        instruction: "Schreiben Sie eine kurze E-Mail (ca. 30 Wörter).",
        prompt: "Sie haben eine Einladung von Ihrer Freundin Anna zum Abendessen erhalten. Schreiben Sie eine E-Mail an Anna.",
        points: [
          "Bedanken Sie sich für die Einladung.",
          "Fragen Sie, was Sie mitbringen sollen.",
          "Sagen Sie, dass Sie kommen.",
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
            id: "a1-t1-s1", part: 1, title: "Sich vorstellen",
            instruction: "Stellen Sie sich vor. Sprechen Sie über die Stichworte.",
            prompt: "Name · Alter · Wohnort · Sprachen · Beruf · Hobby",
            maxSeconds: 60,
          },
          {
            id: "a1-t1-s2", part: 1, title: "Buchstabieren und Nummer",
            instruction: "Buchstabieren Sie den Namen. Nennen Sie danach die Nummer.",
            prompt: "Name: Hoffmann · Nummer: 0173 582914",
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
            id: "a1-t1-s3", part: 2, title: "Thema: Essen und Trinken",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Essen und Trinken: Fragen Sie, was Ihr Partner gern isst und trinkt.",
            maxSeconds: 30,
          },
          {
            id: "a1-t1-s4", part: 2, title: "Thema: Essen und Trinken",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Was trinken Sie gern? Was essen Sie gern zum Frühstück?",
            partnerText: "Was trinken Sie gern? Und was essen Sie gern zum Frühstück?",
            maxSeconds: 30,
          },
          {
            id: "a1-t1-s5", part: 2, title: "Thema: Wochenende",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Wochenende: Fragen Sie, was Ihr Partner am Wochenende macht.",
            maxSeconds: 30,
          },
          {
            id: "a1-t1-s6", part: 2, title: "Thema: Wochenende",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Was machen Sie am Wochenende? Wann stehen Sie am Samstag auf?",
            partnerText: "Was machen Sie am Wochenende? Wann stehen Sie am Samstag auf?",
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
            id: "a1-t1-s7", part: 3, title: "Eine Bitte formulieren",
            instruction: "Sie sind im Café. Formulieren Sie eine Bitte.",
            prompt: "Sie möchten die Rechnung.",
            maxSeconds: 30,
          },
          {
            id: "a1-t1-s8", part: 3, title: "Auf eine Bitte reagieren",
            instruction: "Ihr Partner hat eine Bitte. Reagieren Sie.",
            prompt: "Der Raum ist kalt. Bitte schließen Sie das Fenster.",
            partnerText: "Der Raum ist kalt. Bitte schließen Sie das Fenster.",
            maxSeconds: 30,
          },
        ],
      },
    ],
  },
};
