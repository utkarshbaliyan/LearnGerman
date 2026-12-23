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
  return { id: `a1-t2-${number}`, number, prompt, options, correct, ...extra };
}

export const a1Test2: ExamDefinition = {
  id: "a1-test-2",
  level: "A1",
  number: 2,
  version: 1,
  title: "A1 · Test 2",
  writtenMinutes: 65,
  speakingMinutes: 15,
  writtenOrder: ["listening", "reading", "writing"],
  sectionMinutes: { listening: 20, reading: 25, writing: 20 },
  listening: {
    instruction: "Dieser Test hat drei Teile. Sie hören kurze Gespräche und Ansagen. Zu jedem Text gibt es eine Aufgabe. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a1-t2-l1",
        instruction: "Teil 1: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-2/hoeren-teil1-v2.mp3",
        playLimit: 2,
        transcript: [
          "Beispiel: Mann: Entschuldigung, wann öffnet die Apotheke? Frau: Um 8 Uhr 30. Frage: Wann öffnet die Apotheke? Antwort a.",
          "Nummer 1. Frau: Entschuldigung, wann fährt der nächste Bus zum Flughafen? Mann: Um 9 Uhr 15, von Bussteig 2. Frau: Danke, dann nehme ich diesen Bus.",
          "Nummer 2. Mann: Guten Abend. Ich möchte zwei Karten für den Film am Samstag. Frau: Das macht 18 Euro. Der Film beginnt um 20 Uhr.",
          "Nummer 3. Arzt: Ihren Termin am Dienstag können wir leider nicht machen. Passt Ihnen Donnerstag um 15 Uhr? Frau: Ja, das passt gut.",
          "Nummer 4. Empfang: Ihr Zimmer hat WLAN und das Frühstück ist inklusive. Einen Parkplatz haben wir leider nicht. Gast: Das ist in Ordnung.",
          "Nummer 5. Verkäufer: Kann ich Ihnen helfen? Frau: Ich suche einen Rucksack für meinen Sohn. Verkäufer: Der blaue hier kostet 25 Euro. Frau: Ja, den nehme ich.",
          "Nummer 6. Mann: Guten Tag, ich habe ein Paket für Sie. Sind Sie Frau Vogel? Frau: Ja, genau. Mann: Ich bringe das Paket morgen zwischen 8 und 12 Uhr. Frau: Super, dann bin ich zu Hause.",
        ].join("\n"),
        example: { prompt: "Wann öffnet die Apotheke?", answer: "Um 8 Uhr 30." },
        items: [
          item(1, "Wann fährt der Bus zum Flughafen?", abc("Um 9:15 Uhr", "Um 9:45 Uhr", "Um 10:15 Uhr"), "a"),
          item(2, "Wie viel kosten die zwei Kinokarten?", abc("16 Euro", "18 Euro", "20 Euro"), "b"),
          item(3, "Wann ist der neue Termin beim Arzt?", abc("Dienstag um 15 Uhr", "Donnerstag um 15 Uhr", "Donnerstag um 16 Uhr"), "b"),
          item(4, "Was gibt es im Hotel nicht?", abc("Frühstück", "WLAN", "Einen Parkplatz"), "c"),
          item(5, "Was kauft die Frau?", abc("Einen Rucksack", "Schuhe", "Eine Jacke"), "a"),
          item(6, "Wann kommt das Paket?", abc("Morgen Vormittag", "Morgen Nachmittag", "Übermorgen Vormittag"), "a"),
        ],
      },
      {
        id: "a1-t2-l2",
        instruction: "Teil 2: Kreuzen Sie an: Richtig oder Falsch. Sie hören jeden Text einmal.",
        audioSrc: "/audio/exams/a1-test-2/hoeren-teil2-v2.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 7. Liebe Kunden, unsere Bäckerei bleibt am Montag geschlossen. Am Dienstag sind wir ab 6 Uhr wieder für Sie da.",
          "Nummer 8. Achtung, eine Durchsage: Der Zug nach München fährt heute von Gleis 3 ab, nicht von Gleis 5.",
          "Nummer 9. Guten Tag, hier ist die Praxis Doktor Berger. Ihren Termin am Freitag müssen wir leider absagen. Bitte rufen Sie uns für einen neuen Termin an.",
          "Nummer 10. Hallo Ben, ich bin am Samstag auf einem Geburtstag. Wir können uns gern am Sonntag im Park treffen. Kommst du um 15 Uhr?",
        ].join("\n"),
        items: [
          item(7, "Die Bäckerei ist am Montag geschlossen.", tf, "R"),
          item(8, "Der Zug nach München fährt von Gleis 5 ab.", tf, "F"),
          item(9, "Die Arztpraxis sagt den Termin am Freitag ab.", tf, "R"),
          item(10, "Die Freunde treffen sich am Samstag im Park.", tf, "F"),
        ],
      },
      {
        id: "a1-t2-l3",
        instruction: "Teil 3: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-2/hoeren-teil3-v2.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 11. Guten Abend, hier ist das Restaurant Lindenhof. Leider sind wir heute wegen einer Feier geschlossen. Morgen öffnen wir wieder um 17 Uhr.",
          "Nummer 12. Hallo Lea, hier ist Paul. Ich komme heute um 18 Uhr mit dem Zug an. Kannst du mich bitte am Bahnhof abholen?",
          "Nummer 13. Achtung, eine Information: Das Schwimmbad ist montags geschlossen. Von Dienstag bis Sonntag ist es täglich von 7 bis 21 Uhr geöffnet.",
          "Nummer 14. Entschuldigung, wo ist die Apotheke? Gehen Sie geradeaus über die Brücke und dann links. Die Apotheke ist auf der rechten Seite.",
          "Nummer 15. Hallo Mama, ich muss heute länger im Büro bleiben. Ich komme erst um 19 Uhr nach Hause. Bitte koch schon ohne mich.",
        ].join("\n"),
        items: [
          item(11, "Warum ist das Restaurant heute geschlossen?", abc("Wegen einer Feier", "Wegen Urlaub", "Wegen Krankheit"), "a"),
          item(12, "Was möchte Paul?", abc("Er möchte bei Lea schlafen.", "Lea soll ihn am Bahnhof abholen.", "Lea soll eine Fahrkarte kaufen."), "b"),
          item(13, "Wann ist das Schwimmbad geschlossen?", abc("Am Montag", "Am Dienstag", "Am Sonntag"), "a"),
          item(14, "Wo ist die Apotheke?", abc("Links neben dem Bahnhof", "Nach der Brücke links, auf der rechten Seite", "Vor der Brücke rechts"), "b"),
          item(15, "Was ist das Problem?", abc("Die Tochter kommt später nach Hause.", "Die Mutter hat kein Essen gekocht.", "Die Tochter ist krank."), "a"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat drei Teile. Sie lesen kurze Briefe, Anzeigen und Texte. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a1-t2-r1",
        instruction: "Teil 1: Lesen Sie die beiden Texte und die Aufgaben 1 bis 5. Kreuzen Sie an: Richtig oder Falsch.",
        example: { prompt: "Mia ist in Wien.", answer: "Richtig – sie schreibt, dass sie seit zwei Tagen in Wien ist." },
        passage: [
          "Text A – E-Mail",
          "Hallo Lukas,",
          "ich bin jetzt seit zwei Tagen in Wien. Das Wetter ist schön und wir besuchen jeden Tag ein Museum oder ein Café. Am Samstag fahren wir mit dem Zug auf den Berg. Hast du am Montag Zeit? Ich rufe dich an, sobald ich wieder zu Hause bin.",
          "Viele Grüße",
          "Mia",
          "",
          "Text B – Aushang im Fitnessstudio",
          "Liebe Mitglieder,",
          "unser Fitnessstudio wird am Freitag renoviert und bleibt deshalb geschlossen. Am Samstag öffnen wir wieder normal von 7 bis 22 Uhr. Der Yoga-Kurs findet diese Woche am Donnerstag um 18 Uhr statt.",
          "Ihr Team vom Studio Aktiv",
        ].join("\n"),
        items: [
          item(1, "Mia ist seit zwei Tagen in Wien.", tf, "R"),
          item(2, "Das Wetter in Wien ist schlecht.", tf, "F"),
          item(3, "Mia besucht jeden Tag ein Museum oder ein Café.", tf, "R"),
          item(4, "Das Fitnessstudio ist am Freitag geschlossen.", tf, "R"),
          item(5, "Der Yoga-Kurs findet am Samstag statt.", tf, "F"),
        ],
      },
      {
        id: "a1-t2-r2",
        instruction: "Teil 2: Lesen Sie die Texte und die Aufgaben 6 bis 10. Wo finden Sie Informationen? Kreuzen Sie an: a oder b.",
        example: { prompt: "Sie möchten wissen: Wo kann man abends Deutsch lernen?", answer: "b – Das Sprachinstitut Dialog bietet Deutschkurse am Abend an." },
        items: [
          item(6, "Sie möchten am Samstagmorgen frische Brötchen kaufen.", [
            { id: "a", text: "Bäckerei Morgenrot – Samstag ab 6 Uhr geöffnet." },
            { id: "b", text: "Metzgerei Hahn – Wurst und Fleisch, Montag bis Freitag." },
          ], "a", { context: "Anzeige A: Bäckerei Morgenrot – Samstag ab 6 Uhr geöffnet.\nAnzeige B: Metzgerei Hahn – Wurst und Fleisch, Montag bis Freitag." }),
          item(7, "Sie suchen einen Deutschkurs am Abend.", [
            { id: "a", text: "Musikschule Klang – Klavier und Gitarre." },
            { id: "b", text: "Sprachinstitut Dialog – Deutsch A1, Dienstag und Donnerstag 18 bis 20 Uhr." },
          ], "b", { context: "Anzeige A: Musikschule Klang – Klavier und Gitarre.\nAnzeige B: Sprachinstitut Dialog – Deutsch A1, Dienstag und Donnerstag 18 bis 20 Uhr." }),
          item(8, "Ihr Fahrrad hat eine kaputte Bremse.", [
            { id: "a", text: "Fahrradwerkstatt Speiche – Reparatur in 24 Stunden." },
            { id: "b", text: "Autowäsche Blitz – Autopflege am Wochenende." },
          ], "a", { context: "Anzeige A: Fahrradwerkstatt Speiche – Reparatur in 24 Stunden.\nAnzeige B: Autowäsche Blitz – Autopflege am Wochenende." }),
          item(9, "Sie möchten am Sonntag mit Ihren Kindern schwimmen gehen.", [
            { id: "a", text: "Stadtmuseum – Sonntagsführung um 11 Uhr." },
            { id: "b", text: "Hallenbad Sonnenwelle – Sonntag 9 bis 18 Uhr, Kinderbecken." },
          ], "b", { context: "Anzeige A: Stadtmuseum – Sonntagsführung um 11 Uhr.\nAnzeige B: Hallenbad Sonnenwelle – Sonntag 9 bis 18 Uhr, Kinderbecken." }),
          item(10, "Sie brauchen ein Taxi zum Flughafen.", [
            { id: "a", text: "Taxi Zentral – 24 Stunden, Flughafenfahrten." },
            { id: "b", text: "Reisebüro Fernweh – Flugtickets und Hotels." },
          ], "a", { context: "Anzeige A: Taxi Zentral – 24 Stunden, Flughafenfahrten.\nAnzeige B: Reisebüro Fernweh – Flugtickets und Hotels." }),
        ],
      },
      {
        id: "a1-t2-r3",
        instruction: "Teil 3: Lesen Sie die Situationen und die Aufgaben 11 bis 15. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        items: [
          item(11, "Sie sind im Restaurant und möchten bezahlen. Was sagen Sie?", abc(
            "Die Rechnung, bitte.",
            "Die Speisekarte, bitte.",
            "Einen Tisch für vier Personen, bitte.",
          ), "a"),
          item(12, "Sie möchten wissen, wann die Apotheke schließt. Was fragen Sie?", abc(
            "Wann öffnet die Apotheke?",
            "Bis wann ist die Apotheke geöffnet?",
            "Wo ist die nächste Apotheke?",
          ), "b"),
          item(13, "Sie haben Geburtstag und laden Ihren Kollegen ein. Was sagen Sie?", abc(
            "Ich habe am Freitag Geburtstag. Kommst du zu meiner Party?",
            "Ich war krank und brauche Hilfe.",
            "Der Zug hat leider Verspätung.",
          ), "a"),
          item(14, "Sie sind im Kaufhaus und suchen die Toilette. Was fragen Sie?", abc(
            "Kann ich mit Karte bezahlen?",
            "Entschuldigung, wo ist die Toilette?",
            "Wie viel kostet das Hemd?",
          ), "b"),
          item(15, "Sie haben Ihren Regenschirm im Bus vergessen. Sie rufen beim Fundbüro an. Was sagen Sie?", abc(
            "Ich möchte eine Fahrkarte kaufen.",
            "Ich habe meinen Schirm im Bus vergessen.",
            "Ich suche eine Bushaltestelle.",
          ), "b"),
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
        context: "Anmeldung Kochkurs\nName: Petrov\nVorname: Elena\nGeburtsdatum: 03.08.1988\nStraße: Lindenweg 7\nOrt: 30159 Hannover\nTelefon: 0151 234678",
        example: { label: "Wohnort", value: "Hannover" },
        fields: [
          { id: "family", label: "Familienname", accepted: ["Petrov"] },
          { id: "given", label: "Vorname", accepted: ["Elena"] },
          { id: "birth", label: "Geburtsdatum", accepted: ["03.08.1988", "3.8.1988", "3. August 1988", "03. August 1988"] },
          { id: "street", label: "Straße und Hausnummer", accepted: ["Lindenweg 7", "Lindenweg 7, 30159 Hannover"] },
          { id: "phone", label: "Telefon", accepted: ["0151 234678", "0151234678", "0151 234 678"] },
        ],
      },
      {
        kind: "text",
        id: "message",
        title: "Teil 2 · Kurze E-Mail",
        instruction: "Schreiben Sie eine kurze E-Mail (ca. 30 Wörter).",
        prompt: "Sie haben eine neue Wohnung gefunden. Schreiben Sie eine E-Mail an Ihren Freund Markus.",
        points: [
          "Erzählen Sie, dass Sie eine neue Wohnung haben.",
          "Fragen Sie, ob Ihr Freund am Samstag beim Umzug helfen kann.",
          "Schlagen Sie vor, danach zusammen zu essen.",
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
            id: "a1-t2-s1", part: 1, title: "Sich vorstellen",
            instruction: "Stellen Sie sich vor. Sprechen Sie über die Stichworte.",
            prompt: "Name · Alter · Wohnort · Sprachen · Beruf · Hobby",
            maxSeconds: 60,
          },
          {
            id: "a1-t2-s2", part: 1, title: "Buchstabieren und Nummer",
            instruction: "Buchstabieren Sie den Namen. Nennen Sie danach die Nummer.",
            prompt: "Name: Neumann · Nummer: 0157 468213",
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
            id: "a1-t2-s3", part: 2, title: "Thema: Wohnen",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Wohnen: Fragen Sie, wo Ihr Partner wohnt und wie seine Wohnung ist.",
            maxSeconds: 30,
          },
          {
            id: "a1-t2-s4", part: 2, title: "Thema: Wohnen",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Wo wohnen Sie? Wie viele Zimmer hat Ihre Wohnung?",
            partnerText: "Wo wohnen Sie? Wie viele Zimmer hat Ihre Wohnung?",
            maxSeconds: 30,
          },
          {
            id: "a1-t2-s5", part: 2, title: "Thema: Urlaub",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Urlaub: Fragen Sie, wohin Ihr Partner gern reist und mit wem er fährt.",
            maxSeconds: 30,
          },
          {
            id: "a1-t2-s6", part: 2, title: "Thema: Urlaub",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Wohin fahren Sie gern im Urlaub? Mit wem reisen Sie?",
            partnerText: "Wohin fahren Sie gern im Urlaub? Mit wem reisen Sie?",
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
            id: "a1-t2-s7", part: 3, title: "Eine Bitte formulieren",
            instruction: "Sie sind im Park. Formulieren Sie eine Bitte.",
            prompt: "Sie möchten ein Foto von sich machen. Bitten Sie eine Person um Hilfe.",
            maxSeconds: 30,
          },
          {
            id: "a1-t2-s8", part: 3, title: "Auf eine Bitte reagieren",
            instruction: "Ihr Partner hat eine Bitte. Reagieren Sie.",
            prompt: "Der Fernseher ist zu laut. Bitte machen Sie ihn leiser.",
            partnerText: "Der Fernseher ist zu laut. Bitte machen Sie ihn leiser.",
            maxSeconds: 30,
          },
        ],
      },
    ],
  },
};
