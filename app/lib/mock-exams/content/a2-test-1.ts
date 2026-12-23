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

function letters(entries: string[]): ExamOption[] {
  return entries.map((text, index) => ({ id: String.fromCharCode(97 + index), text }));
}

function item(number: number, prompt: string, options: ExamOption[], correct: string, extra: Partial<ExamItem> = {}): ExamItem {
  return { id: `a2-t1-${number}`, number, prompt, options, correct, ...extra };
}

export const a2Test1: ExamDefinition = {
  id: "a2-test-1",
  level: "A2",
  number: 1,
  version: 1,
  title: "A2 · Test 1",
  writtenMinutes: 90,
  speakingMinutes: 15,
  writtenOrder: ["reading", "listening", "writing"],
  sectionMinutes: { reading: 30, listening: 30, writing: 30 },
  listening: {
    instruction: "Dieser Test hat vier Teile. Sie hören kurze Gespräche, Ansagen und ein Interview. Zu jedem Text gibt es Aufgaben. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a2-t1-l1",
        instruction: "Teil 1: Sie hören fünf kurze Texte zweimal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-1/hoeren-teil1.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 1. Hallo Frau Meier, hier ist Dr. Lang vom Zahnarzt. Ihr Termin am Dienstag um 15 Uhr muss leider verschoben werden. Wir hätten am Mittwoch um 16 Uhr noch einen Termin frei. Bitte rufen Sie uns zurück.",
          "Nummer 2. Achtung, eine Durchsage am Bahnhof: Der Regionalzug nach Regensburg fährt heute nicht von Gleis 3, sondern von Gleis 5. Er hat außerdem zehn Minuten Verspätung.",
          "Nummer 3. Hallo Ben, ich bin es, Lea. Ich habe deine Jacke noch. Wollen wir uns heute nach der Arbeit beim Italiener treffen? Ich habe erst um 18 Uhr Feierabend. Sag mir kurz Bescheid.",
          "Nummer 4. Guten Tag, hier ist das Fitnessstudio Aktiv. Wegen einer Wartung ist der Saunabereich am Donnerstag geschlossen. Das Schwimmbad und die Kurse sind wie gewohnt geöffnet.",
          "Nummer 5. Liebe Kundinnen und Kunden, ab Montag finden Sie unsere Bäckerei in der Hauptstraße 42. Unser altes Geschäft am Marktplatz schließt am Samstag. Zur Eröffnung gibt es einen Kaffee gratis.",
        ].join("\n"),
        items: [
          item(1, "Warum ruft die Praxis an?", abc("Der Termin soll verschoben werden.", "Die Praxis ist umgezogen.", "Frau Meier soll Medikamente abholen."), "a"),
          item(2, "Was ändert sich für die Reisenden?", abc("Abfahrt auf Gleis 5 mit Verspätung", "Der Zug fällt heute aus.", "Die Reisenden müssen in München umsteigen."), "a"),
          item(3, "Was möchte Lea?", abc("Sie möchte sich mit Ben zum Essen treffen.", "Sie möchte Bens Jacke kaufen.", "Sie möchte mit Ben in Urlaub fahren."), "a"),
          item(4, "Was ist am Donnerstag geschlossen?", abc("Das Schwimmbad", "Die Sauna", "Alle Kurse"), "b"),
          item(5, "Was passiert am Montag?", abc("Die Bäckerei eröffnet in der Hauptstraße.", "Das alte Geschäft wird renoviert.", "Der Kaffee wird teurer."), "a"),
        ],
      },
      {
        id: "a2-t1-l2",
        instruction: "Teil 2: Sie hören ein Gespräch einmal. Was machen der Mann und die Frau in der Woche? Wählen Sie für die Aufgaben 6 bis 10 ein passendes Bild aus a bis i. Wählen Sie jeden Buchstaben nur einmal.",
        audioSrc: "/audio/exams/a2-test-1/hoeren-teil2.mp3",
        playLimit: 1,
        transcript: [
          "Mann: Wir haben nächste Woche viel vor. Am Montag gehe ich nach der Arbeit schwimmen. Und du?",
          "Frau: Am Dienstag treffe ich meine Freundin im Café. Am Mittwoch muss ich länger arbeiten.",
          "Mann: Ich koche am Donnerstag für meine Familie. Am Freitag gehen wir ins Kino.",
          "Frau: Und am Samstag machen wir zusammen einen Ausflug in die Berge.",
        ].join("\n"),
        example: { prompt: "Was macht die Frau am Sonntag?", answer: "c – Sie besucht ihre Eltern." },
        items: [
          item(6, "Was macht der Mann am Montag?", letters(["Sport machen", "Kochen", "Freunde treffen", "Ins Kino gehen", "Schwimmen", "Arbeiten", "Einen Ausflug machen", "Einkaufen", "Musik hören"]), "e"),
          item(7, "Was macht die Frau am Dienstag?", letters(["Sport machen", "Kochen", "Freunde treffen", "Ins Kino gehen", "Schwimmen", "Arbeiten", "Einen Ausflug machen", "Einkaufen", "Musik hören"]), "c"),
          item(8, "Was macht die Frau am Mittwoch?", letters(["Sport machen", "Kochen", "Freunde treffen", "Ins Kino gehen", "Schwimmen", "Arbeiten", "Einen Ausflug machen", "Einkaufen", "Musik hören"]), "f"),
          item(9, "Was macht der Mann am Donnerstag?", letters(["Sport machen", "Kochen", "Freunde treffen", "Ins Kino gehen", "Schwimmen", "Arbeiten", "Einen Ausflug machen", "Einkaufen", "Musik hören"]), "b"),
          item(10, "Was machen sie am Freitag?", letters(["Sport machen", "Kochen", "Freunde treffen", "Ins Kino gehen", "Schwimmen", "Arbeiten", "Einen Ausflug machen", "Einkaufen", "Musik hören"]), "d"),
        ],
      },
      {
        id: "a2-t1-l3",
        instruction: "Teil 3: Sie hören fünf kurze Gespräche einmal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-1/hoeren-teil3.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 11. Mann: Hast du am Samstag Zeit? Wir wollten doch den Flohmarkt besuchen. Frau: Oh, das habe ich ganz vergessen. Am Samstag habe ich leider einen Termin beim Arzt. Können wir am Sonntag gehen?",
          "Nummer 12. Frau: Entschuldigung, ich suche den Ausgang zur City. Mann: Gehen Sie hier geradeaus, dann die Rolltreppe hoch. Der Ausgang ist links neben der Bäckerei.",
          "Nummer 13. Kellner: Möchten Sie noch einen Nachtisch? Gast: Nein danke, ich bin satt. Aber ich hätte gern die Rechnung.",
          "Nummer 14. Frau: Schau mal, das Fahrrad ist ja viel günstiger als das andere. Mann: Ja, aber es hat nur drei Gänge. Für die Stadt reicht das vielleicht.",
          "Nummer 15. Mann: Guten Tag, ich habe ein Paket für Frau Schulz. Ist sie zu Hause? Frau: Nein, Frau Schulz ist bis Freitag in Berlin. Können Sie das Paket beim Nachbarn abgeben?",
        ].join("\n"),
        items: [
          item(11, "Wann können die beiden zum Flohmarkt?", abc("Am Samstagmorgen", "Am Samstagabend", "Am Sonntag"), "c"),
          item(12, "Wo ist der Ausgang?", abc("Links neben der Bäckerei", "Rechts am Kino", "Unten am Bahnhof"), "a"),
          item(13, "Was möchte der Gast?", abc("Einen Nachtisch", "Die Rechnung", "Ein Getränk"), "b"),
          item(14, "Was sagt der Mann über das Fahrrad?", abc("Es ist zu teuer.", "Es hat wenige Gänge.", "Es ist nicht für die Stadt geeignet."), "b"),
          item(15, "Was soll der Mann mit dem Paket machen?", abc("Er soll es bis Freitag behalten.", "Er soll es beim Nachbarn abgeben.", "Er soll es in Berlin abholen."), "b"),
        ],
      },
      {
        id: "a2-t1-l4",
        instruction: "Teil 4: Sie hören ein Interview zweimal. Kreuzen Sie an: Richtig oder Falsch.",
        audioSrc: "/audio/exams/a2-test-1/hoeren-teil4.mp3",
        playLimit: 2,
        transcript: [
          "Moderator: Herr Vogel, Sie arbeiten seit zehn Jahren als Koch in einem kleinen Restaurant. Wie beginnen Sie Ihren Arbeitstag?",
          "Herr Vogel: Ich stehe um halb sechs auf und bin um sieben im Restaurant. Zuerst kontrolliere ich die Lieferungen.",
          "Moderator: Kochen Sie auch zu Hause?",
          "Herr Vogel: Nur am Wochenende. Unter der Woche bin ich abends zu müde.",
          "Moderator: Was machen Sie in Ihrer Freizeit?",
          "Herr Vogel: Ich fahre gern Fahrrad, aber nur bei gutem Wetter. Bei Regen bleibe ich zu Hause und lese.",
          "Moderator: Und was ist Ihr nächstes Projekt?",
          "Herr Vogel: Im Herbst eröffne ich mit meiner Schwester ein kleines Café am Hafen. Wir suchen noch Personal.",
          "Moderator: Dann viel Erfolg!",
        ].join("\n"),
        items: [
          item(16, "Herr Vogel arbeitet seit zehn Jahren als Koch.", tf, "R"),
          item(17, "Er kocht jeden Abend auch zu Hause.", tf, "F"),
          item(18, "Bei schlechtem Wetter liest er gern.", tf, "R"),
          item(19, "Sein Café am Hafen ist schon geöffnet.", tf, "F"),
          item(20, "Er möchte das Café allein eröffnen.", tf, "F"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat vier Teile. Sie lesen einen Artikel, Informationen, eine E-Mail und Anzeigen. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a2-t1-r1",
        instruction: "Teil 1: Lesen Sie den Artikel und die Aufgaben 1 bis 5. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Die Bibliothek als Wohnzimmer",
          "Die Stadt Freiburg hat eine neue Bibliothek eröffnet. Sie liegt nicht im Zentrum, sondern in einem früheren Kaufhaus am Bahnhof. Auf 2.000 Quadratmetern finden Besucher nicht nur Bücher, sondern auch Lernplätze, ein Café und Räume für Gruppenarbeit. Besonders beliebt ist die Werkstatt im ersten Stock, in der man kostenlos Fahrräder reparieren kann. Wer kein Werkzeug hat, bekommt es dort.",
          "Die Bibliothek ist von Montag bis Samstag von 9 bis 21 Uhr geöffnet, am Sonntag von 10 bis 18 Uhr. Einen Bibliotheksausweis braucht man nur für das Ausleihen von Büchern. Für das Café und die Lernplätze ist er nicht nötig.",
          "Die Leiterin der Bibliothek, Frau Albrecht, sagt: „Wir möchten, dass sich die Menschen hier wohlfühlen. Man kann bei uns lesen, arbeiten, aber auch einfach einen Kaffee trinken.“ In den ersten drei Monaten kamen bereits 50.000 Besucher.",
        ].join("\n"),
        items: [
          item(1, "Wo befindet sich die neue Bibliothek?", abc("Im Zentrum", "In einem alten Kaufhaus am Bahnhof", "In einer Schule"), "b"),
          item(2, "Was kann man in der Werkstatt machen?", abc("Fahrräder reparieren", "Bücher kaufen", "Kaffee kochen"), "a"),
          item(3, "Wann ist die Bibliothek am Sonntag geöffnet?", abc("Von 9 bis 21 Uhr", "Von 10 bis 18 Uhr", "Sie ist geschlossen."), "b"),
          item(4, "Wofür braucht man einen Bibliotheksausweis?", abc("Für das Café", "Für die Lernplätze", "Für das Ausleihen von Büchern"), "c"),
          item(5, "Was sagt Frau Albrecht über die Bibliothek?", abc("Sie ist nur für Studenten.", "Die Menschen sollen sich dort wohlfühlen.", "Sie soll später kleiner werden."), "b"),
        ],
      },
      {
        id: "a2-t1-r2",
        instruction: "Teil 2: Lesen Sie die Informationen und die Aufgaben 6 bis 10. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Stadtmuseum am Fluss – Informationen für Besucher",
          "Öffnungszeiten: Dienstag bis Freitag 10–17 Uhr, Samstag und Sonntag 11–18 Uhr. Montag geschlossen.",
          "Eintritt: Erwachsene 8 Euro, Studenten 5 Euro, Kinder unter 12 Jahren frei. Am ersten Samstag im Monat ist der Eintritt für alle frei.",
          "Führungen: jeden Sonntag um 14 Uhr, Dauer 60 Minuten, Treffpunkt im Foyer.",
          "Das Museumscafé ist während der Öffnungszeiten geöffnet. Fahrräder können im Innenhof abgestellt werden. Hunde sind leider nicht erlaubt, Ausnahme: Assistenzhunde. Der Eingang für Rollstühle befindet sich auf der Rückseite des Gebäudes.",
        ].join("\n"),
        items: [
          item(6, "Wann ist das Museum am Montag geöffnet?", abc("Von 10 bis 17 Uhr", "Von 11 bis 18 Uhr", "Gar nicht"), "c"),
          item(7, "Was kostet der Eintritt für Studenten?", abc("5 Euro", "8 Euro", "Nichts"), "a"),
          item(8, "An welchem Tag ist der Eintritt für alle kostenlos?", abc("Jeden Sonntag", "Am ersten Samstag im Monat", "Jeden Mittwoch"), "b"),
          item(9, "Wo treffen sich die Besucher zur Führung?", abc("Im Foyer", "Im Café", "Im Innenhof"), "a"),
          item(10, "Was ist im Museum nicht erlaubt?", abc("Hunde (außer Assistenzhunde)", "Fahrräder im Innenhof", "Rollstühle"), "a"),
        ],
      },
      {
        id: "a2-t1-r3",
        instruction: "Teil 3: Lesen Sie die E-Mail und die Aufgaben 11 bis 15. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Liebe Nina,",
          "vielen Dank für deine Nachricht. Es tut mir leid, dass ich erst heute antworte – ich hatte die ganze Woche Prüfungen an der Universität. Am Freitag bin ich endlich fertig und möchte am Wochenende gern etwas unternehmen. Hast du Lust auf eine Wanderung am Samstag? Mein Bruder kommt auch mit, er kennt einen schönen Weg am See. Wir würden um 9 Uhr mit dem Zug fahren und gegen 17 Uhr zurück sein. Wenn das Wetter schlecht ist, können wir stattdessen bei mir kochen. Sag mir bitte bis Donnerstag Bescheid, damit ich die Fahrkarten kaufen kann. Ich freue mich auf dich!",
          "Liebe Grüße",
          "Mara",
        ].join("\n"),
        items: [
          item(11, "Warum hat Mara erst heute geschrieben?", abc("Sie war im Urlaub.", "Sie hatte Prüfungen.", "Sie war krank."), "b"),
          item(12, "Was möchte Mara am Samstag machen?", abc("Eine Wanderung", "Ins Kino gehen", "Einkaufen"), "a"),
          item(13, "Wer kommt noch mit?", abc("Ninas Schwester", "Maras Bruder", "Maras Nachbarin"), "b"),
          item(14, "Wann wollen sie zurück sein?", abc("Um 9 Uhr", "Um 17 Uhr", "Um 19 Uhr"), "b"),
          item(15, "Was passiert, wenn das Wetter schlecht ist?", abc("Sie fahren trotzdem.", "Sie verschieben die Wanderung auf Sonntag.", "Sie kochen bei Mara."), "c"),
        ],
      },
      {
        id: "a2-t1-r4",
        instruction: "Teil 4: Lesen Sie die Aufgaben 16 bis 20 und die Anzeigen a bis f. Welche Anzeige passt zu welcher Person? Für eine Aufgabe gibt es keine Lösung.",
        passage: [
          "a) Kochstudio Mahlzeit – Samstag, 19 Uhr: Italienischer Abend. Kochen und gemeinsam essen. Gutscheine erhältlich.",
          "b) Café Sonnengarten – Frühstück bis 14 Uhr, großer Garten mit Spielplatz. Sonntags Familienbrunch mit Buffet.",
          "c) Yoga am Abend – Montag und Donnerstag 19:30 Uhr, Anfänger willkommen. Entspannung nach der Arbeit.",
          "d) Radtreff am Ufer – Jeden Samstag 10 Uhr, gemeinsame Tour 35 km. Räder können geliehen werden.",
          "e) Kreativmuseum – Kinderworkshop „Malen und Basteln“ jeden Samstag und Sonntag von 11 bis 13 Uhr.",
          "f) Stadtbücherei – Lesenacht am Freitag, 18 bis 22 Uhr, Eintritt frei.",
        ].join("\n"),
        items: [
          item(16, "Sarah möchte mit ihrer Familie am Sonntag draußen frühstücken.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "b"),
          item(17, "Tom sucht einen Kurs, um nach der Arbeit zu entspannen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "c"),
          item(18, "Lea möchte am Samstag mit Freunden Fahrrad fahren.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "d"),
          item(19, "Karsten möchte seiner Freundin einen Kochabend schenken.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "a"),
          item(20, "Gabriele möchte mit ihrem Enkel am Wochenende basteln.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "e"),
        ],
      },
    ],
  },
  writing: {
    instruction: "Dieser Test hat zwei Teile. Sie schreiben eine SMS und eine E-Mail. Wörterbücher sind nicht erlaubt.",
    parts: [
      {
        kind: "text",
        id: "sms",
        title: "Teil 1 · SMS",
        instruction: "Schreiben Sie eine SMS (20–30 Wörter).",
        prompt: "Sie kommen heute später zu einem Treffen mit Ihrer Freundin Jana. Schreiben Sie eine SMS an Jana.",
        points: [
          "Entschuldigen Sie sich.",
          "Nennen Sie einen Grund.",
          "Schlagen Sie eine neue Uhrzeit oder einen neuen Treffpunkt vor.",
        ],
        minWords: 10,
        maxWords: 35,
        targetWords: "20–30 Wörter",
      },
      {
        kind: "text",
        id: "email",
        title: "Teil 2 · E-Mail",
        instruction: "Schreiben Sie eine E-Mail (30–40 Wörter).",
        prompt: "Ihre Deutschlehrerin Frau Berger hat Sie zu einem Kursabend eingeladen. Schreiben Sie eine E-Mail an Frau Berger.",
        points: [
          "Bedanken Sie sich für die Einladung.",
          "Sagen Sie, ob Sie kommen können.",
          "Fragen Sie nach dem Ort oder der Uhrzeit.",
        ],
        minWords: 15,
        maxWords: 48,
        targetWords: "30–40 Wörter",
      },
    ],
  },
  speaking: {
    instruction: "Die mündliche Prüfung dauert etwa 15 Minuten. Es gibt keine Vorbereitungszeit. Das Einführungsgespräch wird nicht bewertet. Sie sprechen mit einer simulierten Partnerin oder einem simulierten Partner.",
    parts: [
      {
        part: 1,
        title: "Teil 1 · Fragen zur Person",
        instruction: "Stellen Sie vier Fragen mit den Stichworten und beantworten Sie die Fragen Ihres Partners.",
        turns: [
          {
            id: "a2-t1-s1", part: 1, title: "Vier Fragen stellen",
            instruction: "Formulieren Sie vier Fragen mit den Stichworten an Ihren Partner.",
            prompt: "Wohnen · Arbeit oder Studium · Freizeit · Sprachen",
            maxSeconds: 90,
          },
          {
            id: "a2-t1-s2", part: 1, title: "Vier Fragen beantworten",
            instruction: "Beantworten Sie die vier Fragen Ihres Partners.",
            prompt: "Wo wohnen Sie? · Was machen Sie beruflich oder studieren Sie? · Was machen Sie in Ihrer Freizeit? · Welche Sprachen sprechen Sie?",
            partnerText: "Wo wohnen Sie? Was machen Sie beruflich oder studieren Sie? Was machen Sie in Ihrer Freizeit? Welche Sprachen sprechen Sie?",
            maxSeconds: 90,
          },
        ],
      },
      {
        part: 2,
        title: "Teil 2 · Von sich erzählen",
        instruction: "Erzählen Sie etwa drei Minuten über sich. Benutzen Sie die Stichworte. Beantworten Sie danach die Fragen.",
        turns: [
          {
            id: "a2-t1-s3", part: 2, title: "Mein Alltag",
            instruction: "Erzählen Sie über Ihren Alltag. Sprechen Sie etwa drei Minuten.",
            prompt: "Arbeit oder Lernen · Tagesablauf · Freizeit · Pläne für die Zukunft",
            maxSeconds: 180,
          },
          {
            id: "a2-t1-s4", part: 2, title: "Zusatzfragen",
            instruction: "Beantworten Sie die Fragen.",
            prompt: "Was machen Sie am liebsten nach der Arbeit? Was möchten Sie in den nächsten Jahren erreichen?",
            partnerText: "Was machen Sie am liebsten nach der Arbeit? Und was möchten Sie in den nächsten Jahren erreichen?",
            maxSeconds: 45,
          },
        ],
      },
      {
        part: 3,
        title: "Teil 3 · Gemeinsam planen",
        instruction: "Planen Sie mit Ihrem Partner einen Samstagsausflug. Fragen Sie, machen Sie Vorschläge und reagieren Sie.",
        turns: [
          {
            id: "a2-t1-s5", part: 3, title: "Vorschlag machen",
            instruction: "Ihr Partner beginnt. Reagieren Sie und machen Sie einen Vorschlag.",
            prompt: "Samstag: Vormittag frei, Nachmittag frei · Sonntag: nur Vormittag frei. Ziel: ein See oder eine Stadt. Mitbringen: Essen, Getränke. Kosten: höchstens 20 Euro pro Person.",
            partnerText: "Ich kann am Samstag erst ab 10 Uhr. Was schlagen Sie vor? Wohin wollen wir fahren?",
            maxSeconds: 90,
          },
          {
            id: "a2-t1-s6", part: 3, title: "Gemeinsam entscheiden",
            instruction: "Reagieren Sie auf den Vorschlag Ihres Partners und klären Sie die Details.",
            prompt: "Uhrzeit · Treffpunkt · Was mitbringen · Wer kümmert sich um was?",
            partnerText: "Gute Idee. Aber ich habe nur wenig Zeit zum Einkaufen. Was sollen wir mitbringen, und wer kauft die Fahrkarten?",
            maxSeconds: 90,
          },
        ],
      },
    ],
  },
};
