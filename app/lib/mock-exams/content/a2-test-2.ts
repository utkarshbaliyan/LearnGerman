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
  return { id: `a2-t2-${number}`, number, prompt, options, correct, ...extra };
}

export const a2Test2: ExamDefinition = {
  id: "a2-test-2",
  level: "A2",
  number: 2,
  version: 1,
  title: "A2 · Test 2",
  writtenMinutes: 90,
  speakingMinutes: 15,
  writtenOrder: ["reading", "listening", "writing"],
  sectionMinutes: { reading: 30, listening: 30, writing: 30 },
  listening: {
    instruction: "Dieser Test hat vier Teile. Sie hören kurze Gespräche, Ansagen und ein Interview. Zu jedem Text gibt es Aufgaben. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a2-t2-l1",
        instruction: "Teil 1: Sie hören fünf kurze Texte zweimal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-2/hoeren-teil1.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 1. Hallo Tim, hier ist Anna. Ich stehe seit zwanzig Minuten vor dem Kino und warte auf dich. Der Film beginnt gleich. Hast du deine Fahrkarte gefunden? Ruf mich bitte kurz an.",
          "Nummer 2. Achtung, eine Durchsage der Verkehrsbetriebe: Wegen einer Baustelle fährt der Bus der Linie 14 heute nicht über den Marktplatz. Bitte steigen Sie an der Haltestelle Rathaus in die Linie 8 um.",
          "Nummer 3. Guten Tag, hier ist die Stadtbücherei. Das Buch, das Sie bestellt haben, ist angekommen. Sie können es bis Samstag abholen. Bringen Sie bitte Ihren Ausweis mit.",
          "Nummer 4. Achtung, liebe Mitglieder des Schwimmvereins: Am Freitag bleibt das Schwimmbecken wegen einer Reinigung geschlossen. Die Sauna ist aber ab 16 Uhr geöffnet.",
          "Nummer 5. Guten Morgen Herr Krause, hier ist Frau Sommer. Die Besprechung um 10 Uhr muss leider auf 11 Uhr verschoben werden. Sie findet nicht im Büro statt, sondern im Konferenzraum im zweiten Stock.",
        ].join("\n"),
        items: [
          item(1, "Warum ruft Anna an?", abc("Sie wartet vor dem Kino auf Tim.", "Sie möchte die Fahrkarten kaufen.", "Sie möchte den Film nicht sehen."), "a"),
          item(2, "Was sollen die Fahrgäste der Linie 14 tun?", abc("Am Marktplatz aussteigen", "Am Rathaus in die Linie 8 umsteigen", "Ein Taxi nehmen"), "b"),
          item(3, "Was soll der Kunde der Bücherei tun?", abc("Das Buch bis Samstag abholen", "Ein neues Buch bestellen", "Am Sonntag in die Bücherei kommen"), "a"),
          item(4, "Was ist am Freitag im Schwimmverein möglich?", abc("Schwimmen ab 16 Uhr", "Sauna ab 16 Uhr", "Nichts, alles ist geschlossen"), "b"),
          item(5, "Wann und wo findet die Besprechung statt?", abc("Um 10 Uhr im Büro", "Um 11 Uhr im Konferenzraum", "Um 11 Uhr im Büro"), "b"),
        ],
      },
      {
        id: "a2-t2-l2",
        instruction: "Teil 2: Sie hören ein Gespräch einmal. Was macht die Familie am Wochenende? Wählen Sie für die Aufgaben 6 bis 10 ein passendes Bild aus a bis i. Wählen Sie jeden Buchstaben nur einmal.",
        audioSrc: "/audio/exams/a2-test-2/hoeren-teil2.mp3",
        playLimit: 1,
        transcript: [
          "Frau: Hallo Paul, was macht deine Familie dieses Wochenende?",
          "Paul: Meine Schwester geht am Samstag mit ihrer Klasse ins Museum. Am Sonntag besucht sie ein Konzert mit ihrer Freundin.",
          "Frau: Und deine Eltern?",
          "Paul: Meine Mutter backt am Samstag einen Kuchen. Mein Vater muss am Samstag das Fahrrad meiner Schwester reparieren. Am Sonntag kochen meine Eltern für ihre Freunde.",
          "Frau: Und du?",
          "Paul: Ich arbeite am Samstag im Garten. Am Sonntag mache ich mit Freunden einen Ausflug an den See.",
        ].join("\n"),
        example: { prompt: "Was macht Pauls Schwester am Sonntag?", answer: "e – Sie geht ins Konzert." },
        items: [
          item(6, "Was macht Pauls Schwester am Samstag?", letters(["Sport machen", "Kuchen backen", "Ins Museum gehen", "Fahrrad reparieren", "Ins Konzert gehen", "Im Garten arbeiten", "Einen Ausflug machen", "Für Freunde kochen", "Einkaufen gehen"]), "c"),
          item(7, "Was macht Pauls Mutter am Samstag?", letters(["Sport machen", "Kuchen backen", "Ins Museum gehen", "Fahrrad reparieren", "Ins Konzert gehen", "Im Garten arbeiten", "Einen Ausflug machen", "Für Freunde kochen", "Einkaufen gehen"]), "b"),
          item(8, "Was macht Pauls Vater am Samstag?", letters(["Sport machen", "Kuchen backen", "Ins Museum gehen", "Fahrrad reparieren", "Ins Konzert gehen", "Im Garten arbeiten", "Einen Ausflug machen", "Für Freunde kochen", "Einkaufen gehen"]), "d"),
          item(9, "Was macht Paul am Samstag?", letters(["Sport machen", "Kuchen backen", "Ins Museum gehen", "Fahrrad reparieren", "Ins Konzert gehen", "Im Garten arbeiten", "Einen Ausflug machen", "Für Freunde kochen", "Einkaufen gehen"]), "f"),
          item(10, "Was machen Pauls Eltern am Sonntag?", letters(["Sport machen", "Kuchen backen", "Ins Museum gehen", "Fahrrad reparieren", "Ins Konzert gehen", "Im Garten arbeiten", "Einen Ausflug machen", "Für Freunde kochen", "Einkaufen gehen"]), "h"),
        ],
      },
      {
        id: "a2-t2-l3",
        instruction: "Teil 3: Sie hören fünf kurze Gespräche einmal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-2/hoeren-teil3.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 11. Mann: Guten Tag, ich möchte ein Zimmer für zwei Nächte reservieren. Frau: Tut mir leid, wir sind bis Freitag ausgebucht. Aber im Hotel am Bahnhof sind noch Zimmer frei.",
          "Nummer 12. Frau: Hast du den Zug um acht verpasst? Mann: Nein, er hat heute zehn Minuten Verspätung. Wir können noch einen Kaffee trinken.",
          "Nummer 13. Kunde: Kann ich das Hemd umtauschen? Es ist zu klein. Verkäuferin: Ja, natürlich. Sie können es gegen ein größeres wechseln.",
          "Nummer 14. Mann: Schau, der Bus kommt nicht. Wollen wir ein Taxi nehmen? Frau: Das ist mir zu teuer. Der nächste Bus kommt in zehn Minuten, wir warten.",
          "Nummer 15. Kundin: Guten Tag, ich hätte gern zwei Karten für das Theaterstück am Freitagabend. Mitarbeiterin: Am Freitag sind wir leider ausverkauft. Am Samstag hätten wir noch Plätze.",
        ].join("\n"),
        items: [
          item(11, "Was erfährt der Mann über das erste Hotel?", abc("Es ist bis Freitag voll.", "Es hat noch ein Zimmer frei.", "Es ist geschlossen."), "a"),
          item(12, "Was machen die beiden, während sie auf den Zug warten?", abc("Sie trinken einen Kaffee.", "Sie kaufen neue Fahrkarten.", "Sie rufen ein Taxi."), "a"),
          item(13, "Was möchte der Kunde machen?", abc("Ein neues Hemd kaufen", "Das Hemd umtauschen", "Die Rechnung bezahlen"), "b"),
          item(14, "Wie fahren die beiden weiter?", abc("Mit dem Taxi", "Mit dem Bus", "Mit dem Fahrrad"), "b"),
          item(15, "Was sagt die Mitarbeiterin über Samstag?", abc("Am Samstag gibt es noch Karten.", "Am Samstag ist auch alles ausverkauft.", "Am Samstag fällt das Theaterstück aus."), "a"),
        ],
      },
      {
        id: "a2-t2-l4",
        instruction: "Teil 4: Sie hören ein Interview zweimal. Kreuzen Sie an: Richtig oder Falsch.",
        audioSrc: "/audio/exams/a2-test-2/hoeren-teil4.mp3",
        playLimit: 2,
        transcript: [
          "Moderator: Frau Bauer, Sie sind seit fünf Jahren Bäckerin in Hamburg. Wie beginnt Ihr Tag?",
          "Frau Bauer: Ich stehe um drei Uhr morgens auf. Um vier Uhr bin ich in der Bäckerei und backe Brot.",
          "Moderator: Arbeiten Sie auch am Sonntag?",
          "Frau Bauer: Nein, sonntags ist die Bäckerei geschlossen. Aber ich backe am Sonntag zu Hause Kuchen für meine Familie.",
          "Moderator: Was machen Sie in Ihrer Freizeit?",
          "Frau Bauer: Ich gehe gern schwimmen. Im Winter fahre ich lieber Ski, aber nur einmal im Jahr.",
          "Moderator: Und was ist Ihr Traum für die Zukunft?",
          "Frau Bauer: Ich möchte in zwei Jahren eine zweite Filiale in der Innenstadt eröffnen. Mein Bruder wird mir dabei helfen.",
          "Moderator: Dann viel Erfolg!",
        ].join("\n"),
        items: [
          item(16, "Frau Bauer arbeitet seit fünf Jahren als Bäckerin.", tf, "R"),
          item(17, "Frau Bauer steht um drei Uhr morgens auf.", tf, "R"),
          item(18, "Sonntags ist die Bäckerei am Vormittag geöffnet.", tf, "F"),
          item(19, "Im Sommer fährt Frau Bauer gern Ski.", tf, "F"),
          item(20, "Ihr Bruder hilft ihr bei der zweiten Filiale.", tf, "R"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat vier Teile. Sie lesen einen Artikel, Informationen, eine E-Mail und Anzeigen. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a2-t2-r1",
        instruction: "Teil 1: Lesen Sie den Artikel und die Aufgaben 1 bis 5. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Ein Garten für alle",
          "Im Leipziger Stadtteil Lindenau ist auf einem ehemaligen Parkplatz hinter der Schule ein Gemeinschaftsgarten entstanden. Jeder kann dort ein kleines Beet mieten und Gemüse oder Blumen pflanzen. Ein Beet kostet für ein Jahr 30 Euro. Familien mit wenig Geld bezahlen nichts.",
          "Der Garten ist jeden Tag von Sonnenaufgang bis Sonnenuntergang geöffnet. Werkzeuge gibt es im Schuppen; man muss sie nur nach Gebrauch zurückbringen. Im Sommer finden samstags Workshops statt, zum Beispiel über Kräuter oder Kompost.",
          "Die Idee kam von der Lehrerin Frau Yilmaz. „Wir wollten einen Ort, an dem sich Nachbarn treffen“, sagt sie. Besonders stolz ist sie auf das Apfelbäumchen, das die Kinder im Frühling gepflanzt haben.",
        ].join("\n"),
        items: [
          item(1, "Wo ist der Gemeinschaftsgarten entstanden?", abc("Auf einem ehemaligen Parkplatz hinter der Schule", "Im Zentrum von Leipzig", "Neben dem Bahnhof"), "a"),
          item(2, "Was kostet ein Beet für Familien mit wenig Geld?", abc("30 Euro", "Nichts", "10 Euro"), "b"),
          item(3, "Wann ist der Garten geöffnet?", abc("Nur am Wochenende", "Jeden Tag von Sonnenaufgang bis Sonnenuntergang", "Montag bis Freitag von 9 bis 17 Uhr"), "b"),
          item(4, "Was muss man mit den Werkzeugen machen?", abc("Sie nach Gebrauch zurückbringen", "Sie vorher kaufen", "Sie in der Schule abgeben"), "a"),
          item(5, "Worauf ist Frau Yilmaz besonders stolz?", abc("Auf das neue Café", "Auf das Apfelbäumchen der Kinder", "Auf den großen Parkplatz"), "b"),
        ],
      },
      {
        id: "a2-t2-r2",
        instruction: "Teil 2: Lesen Sie die Informationen und die Aufgaben 6 bis 10. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Botanischer Garten – Informationen für Besucher",
          "Öffnungszeiten: März bis Oktober täglich von 9 bis 19 Uhr. November bis Februar täglich von 10 bis 16 Uhr. Der Eintritt ist frei.",
          "Führungen: jeden Mittwoch um 15 Uhr und am ersten Sonntag im Monat um 11 Uhr. Die Führung dauert etwa 90 Minuten. Treffpunkt ist der Haupteingang. Gruppen ab zehn Personen müssen sich per E-Mail anmelden.",
          "Im Gewächshaus wachsen tropische Pflanzen. Fotografieren ist erlaubt, aber bitte ohne Blitz. Hunde sind nicht erlaubt, Ausnahme: Assistenzhunde. Das kleine Café im Rosengarten bietet Kuchen und Getränke, ist im Winter aber geschlossen. Fahrradständer befinden sich am Eingang.",
        ].join("\n"),
        items: [
          item(6, "Wann ist der Garten im Winter geöffnet?", abc("Von 9 bis 19 Uhr", "Von 10 bis 16 Uhr", "Gar nicht"), "b"),
          item(7, "Was kostet der Eintritt in den Botanischen Garten?", abc("8 Euro", "5 Euro", "Nichts"), "c"),
          item(8, "Wann beginnt die Führung am ersten Sonntag im Monat?", abc("Um 15 Uhr", "Um 11 Uhr", "Um 9 Uhr"), "b"),
          item(9, "Was ist im Gewächshaus nicht erlaubt?", abc("Fotografieren mit Blitz", "Fotografieren ohne Blitz", "Ein Besuch mit Assistenzhunden"), "a"),
          item(10, "Was ist im Winter geschlossen?", abc("Das Gewächshaus", "Das Café im Rosengarten", "Der Haupteingang"), "b"),
        ],
      },
      {
        id: "a2-t2-r3",
        instruction: "Teil 3: Lesen Sie die E-Mail und die Aufgaben 11 bis 15. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Liebe Sofia,",
          "endlich habe ich eine neue Wohnung! Sie liegt im dritten Stock eines alten Hauses am Stadtpark und hat auch einen kleinen Balkon. Der Umzug ist am Samstag, 12. Mai. Meine Freunde helfen mir ab 9 Uhr mit dem Transport, aber ich brauche noch jemanden für die Küche. Kannst du vielleicht am Nachmittag kommen und beim Auspacken helfen?",
          "Am Abend um 19 Uhr feiern wir die Einweihung bei Pizza und Salat. Die Wohnung ist noch nicht ganz fertig, also bring bitte keine empfindlichen Geschenke mit. Sag mir bis Mittwoch Bescheid, ob du kommst, damit ich genug Essen kaufe.",
          "Viele Grüße",
          "Lukas",
        ].join("\n"),
        items: [
          item(11, "Warum schreibt Lukas an Sofia?", abc("Er lädt sie zu einer Party ein und bittet um Hilfe.", "Er möchte bei ihr wohnen.", "Er sucht eine neue Wohnung."), "a"),
          item(12, "Wo liegt die neue Wohnung?", abc("Im Erdgeschoss am Bahnhof", "Im dritten Stock am Stadtpark", "Im Zentrum ohne Balkon"), "b"),
          item(13, "Was soll Sofia am Nachmittag machen?", abc("Die Getränke kaufen", "Beim Auspacken helfen", "Den Kuchen backen"), "b"),
          item(14, "Was gibt es am Abend zu essen?", abc("Pizza und Salat", "Nudeln und Fleisch", "Nur Kuchen"), "a"),
          item(15, "Bis wann soll Sofia antworten?", abc("Bis Samstag", "Bis Mittwoch", "Bis Freitag"), "b"),
        ],
      },
      {
        id: "a2-t2-r4",
        instruction: "Teil 4: Lesen Sie die Aufgaben 16 bis 20 und die Anzeigen a bis f. Welche Anzeige passt zu welcher Person? Für eine Aufgabe gibt es keine Lösung.",
        passage: [
          "a) Fahrradwerkstatt Rundlauf – Reparatur in 24 Stunden. Wir verleihen auch Elektroräder für Ausflüge in die Berge.",
          "b) Kochkurs Kleine Küche – Dienstags 18 Uhr: vegetarische Gerichte für Anfänger. Schürze wird gestellt.",
          "c) Sprachcafé im Kulturhaus – Jeden Donnerstag 19 Uhr: Deutsch sprechen und neue Leute kennenlernen. Der Eintritt ist kostenlos.",
          "d) Gartenhilfe Grün – Wir mähen Rasen, schneiden Bäume und beraten Sie kostenlos beim Anlegen von Beeten.",
          "e) Second-Hand-Laden Regenbogen – Gut erhaltene Kinderkleidung zu kleinen Preisen. Montags 50 % Rabatt auf alles.",
          "f) Tanzschule Wirbel – Paartanz für Hochzeiten. Anfängerkurs am Samstag und Sonntag von 10 bis 13 Uhr.",
        ].join("\n"),
        items: [
          item(16, "Miriam möchte ihr Deutsch verbessern und neue Leute kennenlernen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "c"),
          item(17, "Herr und Frau Klein möchten vor ihrer Hochzeit tanzen lernen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "f"),
          item(18, "Jonas' Fahrrad ist kaputt und er möchte am Wochenende eine Radtour machen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "a"),
          item(19, "Petra möchte für ihren Sohn günstige Kleidung kaufen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "e"),
          item(20, "Lisa möchte lernen, wie man ohne Fleisch kocht.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "b"),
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
        prompt: "Sie können heute Abend nicht zu Ihrem Sportkurs kommen. Schreiben Sie eine SMS an Ihre Trainerin Frau Roth.",
        points: [
          "Entschuldigen Sie sich.",
          "Nennen Sie einen Grund.",
          "Fragen Sie, ob Sie den Kurs nächste Woche nachholen können.",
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
        prompt: "Ihr Nachbar Herr Wagner hat Ihnen angeboten, beim Umzug zu helfen. Schreiben Sie eine E-Mail an Herrn Wagner.",
        points: [
          "Bedanken Sie sich für das Angebot.",
          "Sagen Sie, wann der Umzug ist und welche Hilfe Sie brauchen.",
          "Fragen Sie, ob er ein Auto hat.",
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
            id: "a2-t2-s1", part: 1, title: "Vier Fragen stellen",
            instruction: "Formulieren Sie vier Fragen mit den Stichworten an Ihren Partner.",
            prompt: "Wohnung · Arbeit oder Studium · Familie · Hobbys",
            maxSeconds: 90,
          },
          {
            id: "a2-t2-s2", part: 1, title: "Vier Fragen beantworten",
            instruction: "Beantworten Sie die vier Fragen Ihres Partners.",
            prompt: "Wie groß ist Ihre Wohnung? · Was machen Sie beruflich oder was studieren Sie? · Wie viele Personen sind in Ihrer Familie? · Was sind Ihre Hobbys?",
            partnerText: "Wie groß ist Ihre Wohnung? Was machen Sie beruflich oder was studieren Sie? Wie viele Personen sind in Ihrer Familie? Was sind Ihre Hobbys?",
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
            id: "a2-t2-s3", part: 2, title: "Meine Freizeit",
            instruction: "Erzählen Sie über Ihre Freizeit und Ihr Wochenende. Sprechen Sie etwa drei Minuten.",
            prompt: "Freizeit · Wochenende · Hobbys · Pläne für die nächste Woche",
            maxSeconds: 180,
          },
          {
            id: "a2-t2-s4", part: 2, title: "Zusatzfragen",
            instruction: "Beantworten Sie die Fragen.",
            prompt: "Was machen Sie am Wochenende am liebsten? Was möchten Sie in Ihrem nächsten Urlaub machen?",
            partnerText: "Was machen Sie am Wochenende am liebsten? Und was möchten Sie in Ihrem nächsten Urlaub machen?",
            maxSeconds: 45,
          },
        ],
      },
      {
        part: 3,
        title: "Teil 3 · Gemeinsam planen",
        instruction: "Planen Sie mit Ihrem Partner ein Fest für Ihre Nachbarn. Fragen Sie, machen Sie Vorschläge und reagieren Sie.",
        turns: [
          {
            id: "a2-t2-s5", part: 3, title: "Vorschlag machen",
            instruction: "Ihr Partner beginnt. Reagieren Sie und machen Sie einen Vorschlag.",
            prompt: "Freitag: Sie haben bis 18 Uhr Arbeit · Samstag: ganzer Tag frei. Ort: Ihre Wohnung oder ein Restaurant. Essen: jeder bringt etwas mit. Kosten: höchstens 15 Euro pro Person.",
            partnerText: "Ich möchte gern ein Fest für unsere Nachbarn planen. Wann haben Sie Zeit? Was schlagen Sie vor?",
            maxSeconds: 90,
          },
          {
            id: "a2-t2-s6", part: 3, title: "Gemeinsam entscheiden",
            instruction: "Reagieren Sie auf den Vorschlag Ihres Partners und klären Sie die Details.",
            prompt: "Ort · Essen · Getränke · Wer lädt die Nachbarn ein?",
            partnerText: "Ein Fest in Ihrer Wohnung klingt gut. Sollen wir selbst kochen, oder was meinen Sie? Und wer kümmert sich um die Getränke?",
            maxSeconds: 90,
          },
        ],
      },
    ],
  },
};
