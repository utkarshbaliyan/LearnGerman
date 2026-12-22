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
  return { id: `a1-t5-${number}`, number, prompt, options, correct, ...extra };
}

export const a1Test5: ExamDefinition = {
  id: "a1-test-5",
  level: "A1",
  number: 5,
  version: 1,
  title: "A1 · Test 5",
  writtenMinutes: 65,
  speakingMinutes: 15,
  writtenOrder: ["listening", "reading", "writing"],
  sectionMinutes: { listening: 20, reading: 25, writing: 20 },
  listening: {
    instruction: "Dieser Test hat drei Teile. Sie hören kurze Gespräche und Ansagen. Zu jedem Text gibt es eine Aufgabe. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a1-t5-l1",
        instruction: "Teil 1: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-5/hoeren-teil1.mp3",
        playLimit: 2,
        transcript: [
          "Beispiel: Frau: Guten Tag, ich suche den Stadtpark. Mann: Gehen Sie hier geradeaus, der Park ist dann links. Frage: Wohin möchte die Frau? Antwort b.",
          "Nummer 1. Mann: Guten Tag, hier ist Krause. Ich bin im Hotel Sonne. Bitte schicken Sie ein Taxi, ich möchte zum Hauptbahnhof fahren. Frau: In zehn Minuten ist das Taxi am Hotel.",
          "Nummer 2. Frau: Was kosten die Äpfel? Mann: Ein Kilo kostet 2 Euro 20. Heute haben wir aber ein Angebot: zwei Kilo für 3 Euro 80. Frau: Dann nehme ich zwei Kilo.",
          "Nummer 3. Kind: Mama, wann kommt Oma? Mutter: Heute Nachmittag. Ihr Zug kommt um 16 Uhr an. Wir holen sie vom Bahnhof ab.",
          "Nummer 4. Kollegin: Herr Jung, Ihr Meeting mit dem Kunden ist am Mittwoch um 9 Uhr im Raum 3, nicht im Raum 5. Herr Jung: Danke, ich habe es notiert.",
          "Nummer 5. Ben: Hallo Tim, wir spielen heute Fußball, aber der Platz ist leider nass. Wir treffen uns in der Turnhalle. Tim: Alles klar, bis später.",
          "Nummer 6. Kundin: Ich möchte diese Medizin kaufen. Apotheker: Ohne Rezept kann ich sie Ihnen leider nicht geben. Bitte fragen Sie Ihren Arzt.",
        ].join("\n"),
        example: { prompt: "Wohin möchte die Frau?", answer: "Zum Stadtpark." },
        items: [
          item(1, "Wo soll das Taxi den Mann abholen?", abc("Am Hotel Sonne", "Am Hauptbahnhof", "Am Flughafen"), "a"),
          item(2, "Was bezahlt die Frau?", abc("2,20 Euro", "3,80 Euro", "4,40 Euro"), "b"),
          item(3, "Wann kommt Oma an?", abc("Um 14 Uhr", "Um 16 Uhr", "Um 18 Uhr"), "b"),
          item(4, "Wo ist das Meeting?", abc("Im Raum 3", "Im Raum 5", "Im Raum 9"), "a"),
          item(5, "Wo treffen sich die Freunde?", abc("Auf dem Fußballplatz", "In der Turnhalle", "Im Schwimmbad"), "b"),
          item(6, "Was braucht die Frau?", abc("Ein Rezept", "Eine Fahrkarte", "Ein Formular"), "a"),
        ],
      },
      {
        id: "a1-t5-l2",
        instruction: "Teil 2: Kreuzen Sie an: Richtig oder Falsch. Sie hören jeden Text einmal.",
        audioSrc: "/audio/exams/a1-test-5/hoeren-teil2.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 7. Achtung, liebe Fahrgäste des Busses 42: Wegen einer Umleitung fährt der Bus heute nicht über den Marktplatz. Die Haltestelle am Markt wird heute nicht bedient.",
          "Nummer 8. Hallo Anna, hier ist Jan. Ich habe dein Buch noch. Ich bringe es dir morgen in die Schule. Danke fürs Leihen!",
          "Nummer 9. Und nun das Wetter für morgen: Am Morgen regnet es. Am Nachmittag wird es dann sonnig und warm.",
          "Nummer 10. Guten Tag, Praxis Doktor Weiß. Am Freitag ist die Praxis nur am Vormittag von 8 bis 12 Uhr geöffnet. Nachmittags sind wir geschlossen.",
        ].join("\n"),
        items: [
          item(7, "Der Bus hält heute am Marktplatz.", tf, "F"),
          item(8, "Anna bekommt ihr Buch morgen zurück.", tf, "R"),
          item(9, "Morgen Nachmittag ist es sonnig.", tf, "R"),
          item(10, "Die Praxis ist am Freitag den ganzen Tag geöffnet.", tf, "F"),
        ],
      },
      {
        id: "a1-t5-l3",
        instruction: "Teil 3: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-5/hoeren-teil3.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 11. Guten Tag, Frau Sommer, hier ist Frau Richter von der Musikschule. Der Klavierunterricht von Lea findet ab jetzt immer dienstags um 16 Uhr statt, nicht mehr montags.",
          "Nummer 12. Achtung, Verkehrsmeldung: Auf der Autobahn 1 zwischen Bremen und Hamburg gibt es einen langen Stau. Bitte fahren Sie über die Landstraße.",
          "Nummer 13. Guten Abend, ich möchte einen Tisch für zwei Personen reservieren. Heute um 19 Uhr? Tut mir leid, um 19 Uhr ist alles voll. Wir haben noch einen Tisch um 20 Uhr. Ja, dann bitte um 20 Uhr.",
          "Nummer 14. Guten Tag, ich habe im Zug meine Tasche vergessen. Sie hat einen Laptop. Wie sieht die Tasche aus? Sie ist schwarz und hat einen roten Aufkleber.",
          "Nummer 15. Hallo Mama, ich schlafe heute bei Julia. Wir schreiben morgen eine Prüfung und lernen zusammen. Ich komme morgen Abend nach Hause.",
        ].join("\n"),
        items: [
          item(11, "Wann ist der Klavierunterricht von Lea jetzt?", abc("Montags um 16 Uhr", "Dienstags um 16 Uhr", "Dienstags um 18 Uhr"), "b"),
          item(12, "Was sollen die Autofahrer machen?", abc("Weiter die Autobahn fahren", "Über die Landstraße fahren", "Zu Hause bleiben"), "b"),
          item(13, "Wann ist der Tisch reserviert?", abc("Um 18 Uhr", "Um 19 Uhr", "Um 20 Uhr"), "c"),
          item(14, "Wie sieht die Tasche aus?", abc("Schwarz mit einem roten Aufkleber", "Rot mit einem schwarzen Aufkleber", "Blau mit einem weißen Aufkleber"), "a"),
          item(15, "Warum bleibt die Person bei Julia?", abc("Weil sie zusammen lernen", "Weil der Bus nicht fährt", "Weil sie keine Lust auf zu Hause hat"), "a"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat drei Teile. Sie lesen kurze Briefe, Anzeigen und Texte. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a1-t5-r1",
        instruction: "Teil 1: Lesen Sie die beiden Texte und die Aufgaben 1 bis 5. Kreuzen Sie an: Richtig oder Falsch.",
        example: { prompt: "Das Frühlingsfest findet im Haus statt.", answer: "Falsch – es findet im Garten statt." },
        passage: [
          "Text A – Einladung",
          "Hallo Frau Berg,",
          "hiermit lade ich Sie und Ihren Mann herzlich zu unserem Frühlingsfest ein. Es findet am Samstag, den 12. April, ab 16 Uhr in unserem Garten statt. Bitte bringen Sie einen Salat mit. Für das Fleisch und die Getränke sorgen wir. Bitte antworten Sie bis Mittwoch.",
          "Viele Grüße",
          "Familie Hartmann",
          "",
          "Text B – Aushang im Treppenhaus",
          "Liebe Hausbewohner,",
          "am Dienstag wird der Aufzug von 9 bis 13 Uhr gewartet. In dieser Zeit können Sie bitte die Treppe benutzen. Wir bitten um Ihr Verständnis.",
          "Die Hausverwaltung",
        ].join("\n"),
        items: [
          item(1, "Das Fest beginnt am Nachmittag.", tf, "R"),
          item(2, "Familie Hartmann sorgt für die Getränke.", tf, "R"),
          item(3, "Die Gäste sollen einen Salat mitbringen.", tf, "R"),
          item(4, "Der Aufzug wird am Dienstagvormittag gewartet.", tf, "R"),
          item(5, "Am Dienstag kann man den Aufzug den ganzen Tag benutzen.", tf, "F"),
        ],
      },
      {
        id: "a1-t5-r2",
        instruction: "Teil 2: Lesen Sie die Texte und die Aufgaben 6 bis 10. Wo finden Sie Informationen? Kreuzen Sie an: a oder b.",
        example: { prompt: "Sie möchten ein Fahrrad reparieren lassen.", answer: "a – Der Fahrradladen repariert Fahrräder." },
        items: [
          item(6, "Sie möchten am Abend einen Deutschkurs besuchen.", [
            { id: "a", text: "Volkshochschule Mitte – Deutsch A1, Dienstag und Donnerstag 18 bis 20 Uhr." },
            { id: "b", text: "Fitnesspark – Kurse am Morgen." },
          ], "a", { context: "Anzeige A: Volkshochschule Mitte – Deutsch A1, Dienstag und Donnerstag 18 bis 20 Uhr.\nAnzeige B: Fitnesspark – Kurse am Morgen." }),
          item(7, "Sie brauchen für Samstagabend eine Babysitterin.", [
            { id: "a", text: "Restaurant Bella – Kleine Speisen für Kinder." },
            { id: "b", text: "Babysitterin Lena – samstags und sonntags ab 18 Uhr, 12 Euro pro Stunde." },
          ], "b", { context: "Anzeige A: Restaurant Bella – Kleine Speisen für Kinder.\nAnzeige B: Babysitterin Lena – samstags und sonntags ab 18 Uhr, 12 Euro pro Stunde." }),
          item(8, "Sie möchten frische Brötchen für das Frühstück kaufen.", [
            { id: "a", text: "Bäckerei Korn – täglich ab 6 Uhr frische Brötchen." },
            { id: "b", text: "Buchladen Kapitel – Zeitschriften und Romane." },
          ], "a", { context: "Anzeige A: Bäckerei Korn – täglich ab 6 Uhr frische Brötchen.\nAnzeige B: Buchladen Kapitel – Zeitschriften und Romane." }),
          item(9, "Sie möchten am Sonntag mit Freunden Fußball spielen.", [
            { id: "a", text: "Stadthalle – Konzert am Samstag." },
            { id: "b", text: "Sportplatz Ost – Fußballfeld, sonntags frei, Anmeldung im Vereinsbüro." },
          ], "b", { context: "Anzeige A: Stadthalle – Konzert am Samstag.\nAnzeige B: Sportplatz Ost – Fußballfeld, sonntags frei, Anmeldung im Vereinsbüro." }),
          item(10, "Sie suchen eine günstige Unterkunft für eine Woche in Hamburg.", [
            { id: "a", text: "Jugendherberge Hafen – Bett ab 25 Euro pro Nacht, Frühstück inklusive." },
            { id: "b", text: "Hotel Luxus – Suite ab 220 Euro pro Nacht." },
          ], "a", { context: "Anzeige A: Jugendherberge Hafen – Bett ab 25 Euro pro Nacht, Frühstück inklusive.\nAnzeige B: Hotel Luxus – Suite ab 220 Euro pro Nacht." }),
        ],
      },
      {
        id: "a1-t5-r3",
        instruction: "Teil 3: Lesen Sie die Situationen und die Aufgaben 11 bis 15. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        items: [
          item(11, "Sie sind im Zug und möchten sich auf einen freien Platz setzen. Was fragen Sie?", abc(
            "Ist dieser Platz noch frei?",
            "Wie viel kostet die Fahrkarte?",
            "Wann fährt der Zug ab?",
          ), "a"),
          item(12, "Sie sind krank und haben einen Termin beim Arzt. Was sagen Sie?", abc(
            "Ich habe starke Kopfschmerzen und Fieber.",
            "Ich möchte ein Glas Wasser bestellen.",
            "Der Zug hat zehn Minuten Verspätung.",
          ), "a"),
          item(13, "Sie möchten an einer Sprachschule einen Deutschkurs machen. Was sagen Sie?", abc(
            "Ich möchte mich für einen Deutschkurs anmelden.",
            "Kann ich die Rechnung bezahlen?",
            "Wo ist die Toilette?",
          ), "a"),
          item(14, "Sie haben Ihren Schirm im Restaurant vergessen. Was fragen Sie den Kellner?", abc(
            "Haben Sie meinen Schirm gefunden?",
            "Ist das Essen schon fertig?",
            "Kann ich die Speisekarte haben?",
          ), "a"),
          item(15, "Ihr Nachbar hilft Ihnen beim Tragen der Einkaufstüten. Was sagen Sie?", abc(
            "Vielen Dank für Ihre Hilfe!",
            "Entschuldigung, ich bin spät dran.",
            "Das tut mir leid.",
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
        context: "Anmeldung Volkshochschule\nKurs: Fotografie für Anfänger\nName: Yilmaz\nVorname: Deniz\nGeburtsdatum: 27.02.1999\nStraße: Gartenweg 12\nOrt: 30159 Hannover\nTelefon: 0156 2283741",
        example: { label: "Wohnort", value: "Hannover" },
        fields: [
          { id: "family", label: "Familienname", accepted: ["Yilmaz"] },
          { id: "given", label: "Vorname", accepted: ["Deniz"] },
          { id: "birth", label: "Geburtsdatum", accepted: ["27.02.1999", "27. Februar 1999", "27.2.1999"] },
          { id: "street", label: "Straße und Hausnummer", accepted: ["Gartenweg 12", "Gartenweg 12, 30159 Hannover"] },
          { id: "phone", label: "Telefon", accepted: ["0156 2283741", "01562283741", "0156 228 3741"] },
        ],
      },
      {
        kind: "text",
        id: "message",
        title: "Teil 2 · Kurze E-Mail",
        instruction: "Schreiben Sie eine kurze E-Mail (ca. 30 Wörter).",
        prompt: "Sie möchten im Juli einen Deutschkurs in Berlin besuchen. Schreiben Sie eine E-Mail an die Sprachschule Lingua.",
        points: [
          "Fragen Sie, wie viel der Kurs kostet.",
          "Fragen Sie, wo Sie in Berlin wohnen können.",
          "Sagen Sie, dass Sie im Juli kommen möchten.",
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
            id: "a1-t5-s1", part: 1, title: "Sich vorstellen",
            instruction: "Stellen Sie sich vor. Sprechen Sie über die Stichworte.",
            prompt: "Name · Alter · Wohnort · Familie · Beruf · Lieblingsessen",
            maxSeconds: 60,
          },
          {
            id: "a1-t5-s2", part: 1, title: "Buchstabieren und Nummer",
            instruction: "Buchstabieren Sie den Namen. Nennen Sie danach die Nummer.",
            prompt: "Name: Brückner · Nummer: 0162 8450739",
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
            id: "a1-t5-s3", part: 2, title: "Thema: Freizeit",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Freizeit: Fragen Sie, was Ihr Partner in der Freizeit macht.",
            maxSeconds: 30,
          },
          {
            id: "a1-t5-s4", part: 2, title: "Thema: Freizeit",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Was machen Sie gern in Ihrer Freizeit? Spielen Sie Sport?",
            partnerText: "Was machen Sie gern in Ihrer Freizeit? Spielen Sie Sport?",
            maxSeconds: 30,
          },
          {
            id: "a1-t5-s5", part: 2, title: "Thema: Familie",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Familie: Fragen Sie, ob Ihr Partner Geschwister hat und wo seine Familie wohnt.",
            maxSeconds: 30,
          },
          {
            id: "a1-t5-s6", part: 2, title: "Thema: Familie",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Haben Sie Geschwister? Wo wohnt Ihre Familie?",
            partnerText: "Haben Sie Geschwister? Und wo wohnt Ihre Familie?",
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
            id: "a1-t5-s7", part: 3, title: "Eine Bitte formulieren",
            instruction: "Sie sind im Geschäft. Formulieren Sie eine Bitte.",
            prompt: "Sie möchten eine Jacke anprobieren.",
            maxSeconds: 30,
          },
          {
            id: "a1-t5-s8", part: 3, title: "Auf eine Bitte reagieren",
            instruction: "Ihr Partner hat eine Bitte. Reagieren Sie.",
            prompt: "Das Fenster ist offen und es ist kalt. Bitte schließen Sie das Fenster.",
            partnerText: "Das Fenster ist offen und es ist kalt. Bitte schließen Sie das Fenster.",
            maxSeconds: 30,
          },
        ],
      },
    ],
  },
};
