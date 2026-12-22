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
  return { id: `a2-t3-${number}`, number, prompt, options, correct, ...extra };
}

export const a2Test3: ExamDefinition = {
  id: "a2-test-3",
  level: "A2",
  number: 3,
  version: 1,
  title: "A2 · Test 3",
  writtenMinutes: 90,
  speakingMinutes: 15,
  writtenOrder: ["reading", "listening", "writing"],
  sectionMinutes: { reading: 30, listening: 30, writing: 30 },
  listening: {
    instruction: "Dieser Test hat vier Teile. Sie hören kurze Gespräche, Ansagen und ein Interview. Zu jedem Text gibt es Aufgaben. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a2-t3-l1",
        instruction: "Teil 1: Sie hören fünf kurze Texte zweimal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-3/hoeren-teil1.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 1. Hallo Lisa, hier ist Mark. Ich muss heute länger arbeiten und komme etwa dreißig Minuten später. Unsere Reservierung im Restaurant ist um 19 Uhr. Kannst du schon hingehen und etwas bestellen?",
          "Nummer 2. Achtung, liebe Besucher: Wegen einer Sonderausstellung schließt das Museum heute bereits um 16 Uhr. Der Museumsshop bleibt aber bis 17 Uhr geöffnet.",
          "Nummer 3. Guten Morgen, hier ist Radio Donau. Morgen regnet es am Vormittag, am Nachmittag wird es sonnig und warm. Packen Sie also Regenschirm und Sonnenbrille ein.",
          "Nummer 4. Guten Tag, hier ist die Praxis Doktor Weiß. Ihr Termin am Donnerstag um 9 Uhr fällt leider aus. Wir hätten am Freitag um 10 Uhr oder am Montag um 14 Uhr einen neuen Termin. Bitte rufen Sie uns zurück.",
          "Nummer 5. Liebe Fahrgäste, wegen eines technischen Problems hat der ICE nach Frankfurt heute etwa zwanzig Minuten Verspätung. Er fährt von Gleis 7 ab.",
        ].join("\n"),
        items: [
          item(1, "Was soll Lisa machen?", abc("Schon ins Restaurant gehen und etwas bestellen", "Mark zu Hause abholen", "Die Reservierung stornieren"), "a"),
          item(2, "Was ist heute im Museum anders?", abc("Das Museum schließt schon um 16 Uhr.", "Der Museumsshop ist geschlossen.", "Das Museum öffnet erst um 17 Uhr."), "a"),
          item(3, "Wie wird das Wetter morgen?", abc("Es regnet den ganzen Tag.", "Vormittags regnet es, nachmittags ist es sonnig.", "Es bleibt den ganzen Tag kalt und neblig."), "b"),
          item(4, "Was soll der Patient machen?", abc("Am Donnerstag in die Praxis kommen", "Ohne Termin am Freitag warten", "Zurückrufen und einen neuen Termin wählen"), "c"),
          item(5, "Was erfahren die Fahrgäste über den ICE nach Frankfurt?", abc("Er fällt heute aus.", "Er fährt von Gleis 7 mit Verspätung.", "Er fährt pünktlich von Gleis 3."), "b"),
        ],
      },
      {
        id: "a2-t3-l2",
        instruction: "Teil 2: Sie hören ein Gespräch einmal. Was macht die Gruppe im Ferienprogramm? Wählen Sie für die Aufgaben 6 bis 10 ein passendes Bild aus a bis i. Wählen Sie jeden Buchstaben nur einmal.",
        audioSrc: "/audio/exams/a2-test-3/hoeren-teil2.mp3",
        playLimit: 1,
        transcript: [
          "Frau: Tom, was macht deine Gruppe diese Woche im Ferienprogramm?",
          "Tom: Am Montag gehen wir schwimmen. Am Dienstag kochen wir in der Schulküche. Am Mittwoch gehen wir ins Kino. Am Donnerstag basteln wir für das Sommerfest. Am Freitag machen wir Musik. Am Samstag lesen wir nur, und am Sonntag ist frei.",
        ].join("\n"),
        example: { prompt: "Was macht die Gruppe am Samstag?", answer: "h – Sie liest Bücher." },
        items: [
          item(6, "Was macht die Gruppe am Montag?", letters(["Schwimmen gehen", "Fußball spielen", "Ins Kino gehen", "Musik machen", "Basteln", "Kochen", "Fahrrad fahren", "Bücher lesen", "Theater spielen"]), "a"),
          item(7, "Was macht die Gruppe am Dienstag?", letters(["Schwimmen gehen", "Fußball spielen", "Ins Kino gehen", "Musik machen", "Basteln", "Kochen", "Fahrrad fahren", "Bücher lesen", "Theater spielen"]), "f"),
          item(8, "Was macht die Gruppe am Mittwoch?", letters(["Schwimmen gehen", "Fußball spielen", "Ins Kino gehen", "Musik machen", "Basteln", "Kochen", "Fahrrad fahren", "Bücher lesen", "Theater spielen"]), "c"),
          item(9, "Was macht die Gruppe am Donnerstag?", letters(["Schwimmen gehen", "Fußball spielen", "Ins Kino gehen", "Musik machen", "Basteln", "Kochen", "Fahrrad fahren", "Bücher lesen", "Theater spielen"]), "e"),
          item(10, "Was macht die Gruppe am Freitag?", letters(["Schwimmen gehen", "Fußball spielen", "Ins Kino gehen", "Musik machen", "Basteln", "Kochen", "Fahrrad fahren", "Bücher lesen", "Theater spielen"]), "d"),
        ],
      },
      {
        id: "a2-t3-l3",
        instruction: "Teil 3: Sie hören fünf kurze Gespräche einmal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-3/hoeren-teil3.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 11. Fahrgast: Guten Tag, fährt dieser Bus zum Flughafen? Fahrerin: Nein, der Bus 42 fährt zum Bahnhof. Zum Flughafen müssen Sie die S-Bahn nehmen.",
          "Nummer 12. Kundin: Guten Morgen, ich suche eine Jacke für den Winter. Sie sollte warm sein. Verkäuferin: Diese graue Jacke ist sehr warm und gerade reduziert.",
          "Nummer 13. Frau: Kannst du mir heute Abend beim Kochen helfen? Ich habe Freunde eingeladen. Mann: Ja gern, aber ich komme erst um 18 Uhr. Ist das zu spät? Frau: Nein, wir essen um 19:30 Uhr.",
          "Nummer 14. Frau: Entschuldigung, ich möchte mich für den Yogakurs am Dienstag anmelden. Mitarbeiter: Der Dienstagskurs ist leider voll. Am Donnerstag um 18 Uhr gibt es aber einen neuen Kurs.",
          "Nummer 15. Reisender: Entschuldigung, wo kann ich mein Gepäck aufbewahren? Mitarbeiterin: Die Schließfächer sind im Erdgeschoss neben dem Kiosk. Sie brauchen eine Münze.",
        ].join("\n"),
        items: [
          item(11, "Was muss der Fahrgast tun, um zum Flughafen zu kommen?", abc("Die S-Bahn nehmen", "Mit dem Bus 42 weiterfahren", "Ein Taxi zum Bahnhof nehmen"), "a"),
          item(12, "Was möchte die Frau kaufen?", abc("Eine Sommerhose", "Eine warme Winterjacke", "Eine graue Jacke umtauschen"), "b"),
          item(13, "Was macht der Mann heute Abend?", abc("Er isst erst um 18 Uhr.", "Er kann nicht kommen.", "Er kommt um 18 Uhr und hilft beim Kochen."), "c"),
          item(14, "Was erfährt die Frau über den Yogakurs?", abc("Der Donnerstagskurs ist auch voll.", "Der Dienstagskurs ist voll, aber am Donnerstag gibt es einen neuen Kurs.", "Yoga findet nur am Dienstag statt."), "b"),
          item(15, "Wo sind die Schließfächer?", abc("Im ersten Stock am Gleis", "Vor dem Bahnhof", "Im Erdgeschoss neben dem Kiosk"), "c"),
        ],
      },
      {
        id: "a2-t3-l4",
        instruction: "Teil 4: Sie hören ein Interview zweimal. Kreuzen Sie an: Richtig oder Falsch.",
        audioSrc: "/audio/exams/a2-test-3/hoeren-teil4.mp3",
        playLimit: 2,
        transcript: [
          "Moderator: Herr Sommer, Sie leiten eine Musikschule. Wie viele Schüler haben Sie?",
          "Herr Sommer: Wir haben 120 Schüler, Kinder und Erwachsene. Die meisten lernen Klavier oder Gitarre.",
          "Moderator: Unterrichten Sie auch selbst?",
          "Herr Sommer: Ja, jeden Dienstag und Donnerstag gebe ich Klavierunterricht. Am Freitag mache ich nur die Verwaltung.",
          "Moderator: Was war Ihr erstes Instrument?",
          "Herr Sommer: Ich habe im Alter von sechs Jahren mit der Violine begonnen. Klavier kam später, mit zehn.",
          "Moderator: Was planen Sie für den Sommer?",
          "Herr Sommer: Im Juli veranstalten wir ein großes Konzert im Stadtpark. Der Eintritt ist frei, Spenden sind willkommen.",
          "Moderator: Vielen Dank!",
        ].join("\n"),
        items: [
          item(16, "Herr Sommer leitet eine Musikschule.", tf, "R"),
          item(17, "Die meisten Schüler lernen Violine.", tf, "F"),
          item(18, "Herr Sommer unterrichtet von Montag bis Freitag Klavier.", tf, "F"),
          item(19, "Mit sechs Jahren hat Herr Sommer mit der Violine angefangen.", tf, "R"),
          item(20, "Das Konzert im Stadtpark ist kostenlos.", tf, "R"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat vier Teile. Sie lesen einen Artikel, Informationen, eine E-Mail und Anzeigen. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a2-t3-r1",
        instruction: "Teil 1: Lesen Sie den Artikel und die Aufgaben 1 bis 5. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Das Reparaturcafé in Bremen",
          "Wer einen kaputten Toaster, ein altes Radio oder ein Fahrrad mit Problemen hat, kann einmal im Monat ins Reparaturcafé im Bremer Norden kommen. Jeden ersten Samstag von 10 bis 15 Uhr helfen dort zwölf Freiwillige. Sie versuchen, die Geräte zu reparieren, damit sie nicht im Müll landen. Die Besucher zahlen nichts, aber eine Spende für Material ist willkommen.",
          "Man muss sein Gerät nicht anmelden. Man kommt einfach vorbei und wartet, bis ein Helfer Zeit hat. Kaffee und Kuchen gibt es im Café nebenan. Repariert werden nur Dinge, die man selbst tragen kann – große Möbel passen nicht in die Werkstatt.",
          "Der Leiter, Herr Krüger, war früher Elektriker. „Viele Dinge sind nicht wirklich kaputt. Die Menschen werfen sie nur zu schnell weg“, sagt er. Im letzten Jahr haben die Freiwilligen über 400 Geräte gerettet.",
        ].join("\n"),
        items: [
          item(1, "Was können die Besucher im Reparaturcafé machen?", abc("Kaputte Geräte von Freiwilligen reparieren lassen", "Neue Geräte kaufen", "Toaster und Radios verkaufen"), "a"),
          item(2, "Wann ist das Reparaturcafé geöffnet?", abc("Jeden Samstag von 10 bis 15 Uhr", "Am ersten Samstag im Monat von 10 bis 15 Uhr", "Jeden Tag außer Sonntag"), "b"),
          item(3, "Was müssen die Besucher bezahlen?", abc("Einen festen Preis von 50 Euro", "Nichts, aber eine Spende ist willkommen", "Immer 10 Euro für Material"), "b"),
          item(4, "Welche Dinge kann man im Café reparieren lassen?", abc("Alles, auch große Möbel", "Nur Dinge, die man selbst tragen kann", "Nur Fahrräder"), "b"),
          item(5, "Was sagt Herr Krüger?", abc("Viele Geräte sind nicht wirklich kaputt.", "Die Menschen werfen zu wenig weg.", "Er war früher Lehrer."), "a"),
        ],
      },
      {
        id: "a2-t3-r2",
        instruction: "Teil 2: Lesen Sie die Informationen und die Aufgaben 6 bis 10. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Schloss Hohenstein – Informationen für Besucher",
          "Öffnungszeiten: Dienstag bis Sonntag von 10 bis 18 Uhr. Montag geschlossen. Im Dezember ist das Schloss wegen einer Renovierung nur am Wochenende geöffnet.",
          "Eintritt: Erwachsene 12 Euro, Jugendliche von 14 bis 17 Jahren 6 Euro, Kinder unter 14 Jahren frei. Die Familienkarte für zwei Erwachsene und zwei Kinder kostet 25 Euro.",
          "Führungen durch die historischen Räume: jeden Tag um 11 und um 15 Uhr, Dauer 45 Minuten. Treffpunkt ist der Innenhof. Der Schlosspark ist frei zugänglich und täglich von 8 bis 20 Uhr geöffnet. Das Schlossrestaurant bietet Mittagessen und Kuchen und ist montags wie das Schloss geschlossen. Hunde sind im Schlosspark an der Leine erlaubt, im Schloss selbst aber nicht.",
        ].join("\n"),
        items: [
          item(6, "Wann ist das Schloss im Dezember geöffnet?", abc("Täglich von 10 bis 18 Uhr", "Nur am Wochenende", "Gar nicht"), "b"),
          item(7, "Was kostet der Eintritt für Jugendliche von 14 bis 17 Jahren?", abc("6 Euro", "12 Euro", "Nichts"), "a"),
          item(8, "Wo treffen sich die Besucher zur Führung?", abc("Im Innenhof", "Im Restaurant", "Am Haupttor"), "a"),
          item(9, "Was kostet der Schlosspark?", abc("12 Euro", "6 Euro", "Nichts"), "c"),
          item(10, "Was ist über Hunde richtig?", abc("Sie dürfen in den Schlosspark, aber nicht ins Schloss.", "Sie dürfen überall mit hinein.", "Sie sind im ganzen Park verboten."), "a"),
        ],
      },
      {
        id: "a2-t3-r3",
        instruction: "Teil 3: Lesen Sie die E-Mail und die Aufgaben 11 bis 15. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Liebe Paula,",
          "wie geht es dir? Ich habe eine gute Nachricht: Nächsten Monat ziehe ich in eine neue Wohnung, näher am Zentrum. Am Samstag, 3. Juni, möchte ich meine alte Wohnung streichen und brauche Hilfe. Meine Schwester kommt schon morgens, aber zwei Hände sind zu wenig. Kannst du ab 10 Uhr vorbeikommen? Farbe und Pinsel habe ich schon gekauft. Für das Mittagessen bestelle ich Pizza. Am Abend gehen wir dann alle zusammen ins Kino, ich habe schon Karten für den neuen Film.",
          "Bitte antworte bis Donnerstag, damit ich planen kann. Ich freue mich auf dich!",
          "Liebe Grüße",
          "Katrin",
        ].join("\n"),
        items: [
          item(11, "Warum schreibt Katrin an Paula?", abc("Sie sucht eine neue Wohnung.", "Sie möchte Paula um Hilfe beim Streichen bitten.", "Sie lädt Paula zu einer Hochzeit ein."), "b"),
          item(12, "Wann soll Paula helfen?", abc("Am Freitagabend", "Am Sonntagmorgen", "Am Samstag ab 10 Uhr"), "c"),
          item(13, "Was hat Katrin für die Arbeit besorgt?", abc("Farbe und Pinsel", "Leiter und Eimer", "Kuchen und Kaffee"), "a"),
          item(14, "Was planen sie für den Abend?", abc("Ein Essen im Restaurant", "Einen Besuch im Kino", "Eine Party bei der Schwester"), "b"),
          item(15, "Bis wann soll Paula antworten?", abc("Bis Donnerstag", "Bis Samstag", "Bis Juni"), "a"),
        ],
      },
      {
        id: "a2-t3-r4",
        instruction: "Teil 4: Lesen Sie die Aufgaben 16 bis 20 und die Anzeigen a bis f. Welche Anzeige passt zu welcher Person? Für eine Aufgabe gibt es keine Lösung.",
        passage: [
          "a) Stadtbad Wellenbad – Schwimmkurse für Erwachsene am Abend, donnerstags 19 Uhr. Anfänger sind willkommen.",
          "b) Musikschule Tonart – Gitarrenunterricht für Jugendliche und Erwachsene, auch am Wochenende.",
          "c) Bücherei Am Markt – Vorlesestunde für Kinder ab 4 Jahren, jeden Mittwoch um 16 Uhr, Eintritt frei.",
          "d) Fahrradverleih Pedal – Tandem und Elektroräder, Tagespreis 15 Euro, Helm inklusive.",
          "e) Möbelhaus Nord – Gebrauchte Büromöbel, Lieferung frei Haus, montags bis samstags geöffnet.",
          "f) Sprachschule Lingua – Englisch für den Beruf, Intensivkurs im August, kleine Gruppen.",
        ].join("\n"),
        items: [
          item(16, "Frau Neumann arbeitet in einem Büro und möchte abends schwimmen lernen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "a"),
          item(17, "Lukas ist 16 und möchte Gitarre spielen lernen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "b"),
          item(18, "Familie Roth sucht eine kostenlose Nachmittagsbeschäftigung für ihre fünfjährige Tochter.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "c"),
          item(19, "Herr und Frau Berg möchten im Urlaub mit einem geliehenen Fahrrad für zwei Personen fahren.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "d"),
          item(20, "Nina braucht Englisch für ihren neuen Job und möchte im August einen Intensivkurs machen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "f"),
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
        prompt: "Sie haben morgen einen Termin bei Ihrer Ärztin, können aber nicht kommen. Schreiben Sie eine SMS an die Praxis.",
        points: [
          "Nennen Sie Ihren Termin mit Tag und Uhrzeit.",
          "Erklären Sie, warum Sie nicht kommen können.",
          "Bitten Sie um einen neuen Termin.",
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
        prompt: "Ihre Freundin Maria hat Sie zu ihrer Geburtstagsparty am Samstag eingeladen. Sie können leider nicht kommen. Schreiben Sie eine E-Mail an Maria.",
        points: [
          "Bedauern Sie, dass Sie nicht kommen können.",
          "Nennen Sie einen Grund.",
          "Machen Sie einen Vorschlag für ein Treffen in der nächsten Woche.",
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
            id: "a2-t3-s1", part: 1, title: "Vier Fragen stellen",
            instruction: "Formulieren Sie vier Fragen mit den Stichworten an Ihren Partner.",
            prompt: "Name und Alter · Wohnort · Beruf oder Studium · Hobbys",
            maxSeconds: 90,
          },
          {
            id: "a2-t3-s2", part: 1, title: "Vier Fragen beantworten",
            instruction: "Beantworten Sie die vier Fragen Ihres Partners.",
            prompt: "Wie heißen Sie und wie alt sind Sie? · Wo wohnen Sie? · Was machen Sie beruflich oder was studieren Sie? · Was sind Ihre Hobbys?",
            partnerText: "Wie heißen Sie und wie alt sind Sie? Wo wohnen Sie? Was machen Sie beruflich oder was studieren Sie? Was sind Ihre Hobbys?",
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
            id: "a2-t3-s3", part: 2, title: "Mein Urlaub",
            instruction: "Erzählen Sie über einen Urlaub oder einen Ausflug. Sprechen Sie etwa drei Minuten.",
            prompt: "Reiseziel · Verkehrsmittel · Aktivitäten · Besonderheiten",
            maxSeconds: 180,
          },
          {
            id: "a2-t3-s4", part: 2, title: "Zusatzfragen",
            instruction: "Beantworten Sie die Fragen.",
            prompt: "Wohin fahren Sie am liebsten in den Urlaub? Was nehmen Sie immer mit?",
            partnerText: "Wohin fahren Sie am liebsten in den Urlaub? Und was nehmen Sie immer mit?",
            maxSeconds: 45,
          },
        ],
      },
      {
        part: 3,
        title: "Teil 3 · Gemeinsam planen",
        instruction: "Planen Sie mit Ihrem Partner eine Abschiedsfeier für Ihre Freundin Anna. Fragen Sie, machen Sie Vorschläge und reagieren Sie.",
        turns: [
          {
            id: "a2-t3-s5", part: 3, title: "Vorschlag machen",
            instruction: "Ihr Partner beginnt. Reagieren Sie und machen Sie einen Vorschlag.",
            prompt: "Samstag: Vormittag frei, Abend frei · Sonntag: nur Nachmittag frei. Ort: Café oder Park. Gäste: höchstens 12 Personen. Kosten: höchstens 10 Euro pro Person.",
            partnerText: "Unsere Freundin Anna zieht bald in eine andere Stadt. Wir möchten für sie eine Feier machen. Wann passt es Ihnen, und wo sollen wir feiern?",
            maxSeconds: 90,
          },
          {
            id: "a2-t3-s6", part: 3, title: "Gemeinsam entscheiden",
            instruction: "Reagieren Sie auf den Vorschlag Ihres Partners und klären Sie die Details.",
            prompt: "Uhrzeit · Ort · Essen und Getränke · Geschenk",
            partnerText: "Ein Café am Samstagabend klingt gut. Aber was schenken wir Anna? Und wer bestellt den Kuchen?",
            maxSeconds: 90,
          },
        ],
      },
    ],
  },
};
