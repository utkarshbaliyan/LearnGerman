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
  return { id: `a1-t4-${number}`, number, prompt, options, correct, ...extra };
}

export const a1Test4: ExamDefinition = {
  id: "a1-test-4",
  level: "A1",
  number: 4,
  version: 1,
  title: "A1 · Test 4",
  writtenMinutes: 65,
  speakingMinutes: 15,
  writtenOrder: ["listening", "reading", "writing"],
  sectionMinutes: { listening: 20, reading: 25, writing: 20 },
  listening: {
    instruction: "Dieser Test hat drei Teile. Sie hören kurze Gespräche und Ansagen. Zu jedem Text gibt es eine Aufgabe. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a1-t4-l1",
        instruction: "Teil 1: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-4/hoeren-teil1-v2.mp3",
        playLimit: 2,
        transcript: [
          "Beispiel: Frau: Entschuldigung, wo ist der Supermarkt? Mann: Er ist direkt neben der Post. Frage: Wo ist der Supermarkt? Antwort b.",
          "Nummer 1. Frau: Guten Morgen, ich brauche dringend Medikamente. Wann öffnet die Apotheke am Markt? Mann: Normalerweise um 8 Uhr, aber heute erst um halb neun, weil eine Lieferung kommt.",
          "Nummer 2. Mann: Guten Tag. Was kostet eine Fahrkarte nach Bonn? Frau: Einfach kostet sie 18 Euro. Hin und zurück 32 Euro. Mann: Ich brauche nur eine einfache Fahrt. Frau: Bitte schön.",
          "Nummer 3. Kellner: Guten Tag, was möchten Sie bestellen? Frau: Was ist die Tagessuppe? Kellner: Tomatensuppe. Frau: Die nehme ich, dazu ein Glas Wasser. Kellner: Sehr gern.",
          "Nummer 4. Mann: Hallo Lisa, wie ist deine neue Wohnung? Lisa: Sehr schön! Ich wohne jetzt im dritten Stock. Vorher habe ich im ersten Stock gewohnt. Der Aufzug ist leider kaputt.",
          "Nummer 5. Frau: Praxis Doktor Berg, guten Tag. Herr Wolf: Guten Tag, ich habe einen Termin am Montag um 15:30 Uhr. Ich muss aber arbeiten. Geht es auch am Dienstag? Frau: Ja, am Dienstag um 15:30 Uhr ist noch frei. Herr Wolf: Das passt, danke.",
          "Nummer 6. Mann: Ich suche ein blaues Hemd in Größe L. Verkäuferin: In Blau haben wir nur Größe M. Aber in Weiß ist Größe L da. Mann: Gut, dann nehme ich das weiße Hemd.",
        ].join("\n"),
        example: { prompt: "Wo ist der Supermarkt?", answer: "Neben der Post." },
        items: [
          item(1, "Wann öffnet die Apotheke heute?", abc("Um 8:00 Uhr", "Um 8:30 Uhr", "Um 9:00 Uhr"), "b"),
          item(2, "Was kauft der Mann?", abc("Eine Fahrkarte für eine einfache Fahrt", "Eine Fahrkarte hin und zurück", "Nur eine Sitzplatzreservierung"), "a"),
          item(3, "Was isst die Frau?", abc("Einen Salat", "Tomatensuppe", "Nudeln mit Käse"), "b"),
          item(4, "Wo wohnt Lisa jetzt?", abc("Im Erdgeschoss", "Im ersten Stock", "Im dritten Stock"), "c"),
          item(5, "Wann hat Herr Wolf den Termin?", abc("Am Montag um 15:30 Uhr", "Am Dienstag um 15:30 Uhr", "Am Dienstag um 16:30 Uhr"), "b"),
          item(6, "Welches Hemd kauft der Mann?", abc("Ein blaues Hemd in Größe M", "Ein weißes Hemd in Größe L", "Ein weißes Hemd in Größe M"), "b"),
        ],
      },
      {
        id: "a1-t4-l2",
        instruction: "Teil 2: Kreuzen Sie an: Richtig oder Falsch. Sie hören jeden Text einmal.",
        audioSrc: "/audio/exams/a1-test-4/hoeren-teil2-v2.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 7. Achtung, eine Durchsage des Stadtmuseums: Wir sind heute bis 17 Uhr geöffnet. Ab 16:30 Uhr ist kein Einlass mehr möglich.",
          "Nummer 8. Liebe Kundinnen und Kunden, heute im Angebot: Tomaten aus Italien, ein Kilo für 1 Euro 99. Der normale Preis ist 2 Euro 49.",
          "Nummer 9. Hallo Sara, hier ist Mert. Die Fahrradtour morgen fällt leider aus, weil es regnen soll. Wollen wir stattdessen um 10 Uhr ins Schwimmbad gehen?",
          "Nummer 10. Aushang der Sprachschule: Der neue Deutschkurs beginnt am Montag um 18 Uhr in Raum 12. Bitte beachten Sie: nicht in Raum 21 wie im letzten Monat.",
        ].join("\n"),
        items: [
          item(7, "Das Museum schließt heute um 18 Uhr.", tf, "F"),
          item(8, "Die Tomaten kosten heute 2,49 Euro pro Kilo.", tf, "F"),
          item(9, "Mert und Sara gehen morgen ins Schwimmbad.", tf, "R"),
          item(10, "Der Deutschkurs findet in Raum 21 statt.", tf, "F"),
        ],
      },
      {
        id: "a1-t4-l3",
        instruction: "Teil 3: Was ist richtig? Kreuzen Sie an: a, b oder c. Sie hören jeden Text zweimal.",
        audioSrc: "/audio/exams/a1-test-4/hoeren-teil3-v2.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 11. Guten Tag, hier ist die Stadtbibliothek. Ihre bestellten Bücher sind ab morgen für Sie abholbar. Bitte bringen Sie Ihren Ausweis mit.",
          "Nummer 12. Guten Tag, Frau Klein, hier ist der Friseursalon Schere. Leider müssen wir Ihren Termin am Donnerstag um 14 Uhr absagen. Wir können Ihnen am Freitag um 10 Uhr einen neuen Termin anbieten.",
          "Nummer 13. Liebe Fahrgäste, der Regionalzug nach Leipzig fährt heute von Gleis 9 ab. Der Zug hat außerdem zehn Minuten Verspätung. Bitte beachten Sie die Gleisänderung.",
          "Nummer 14. Hallo, hier ist Herr Öztürk. Ich bin am Samstag nicht zu Hause. Kannst du bitte meine Blumen gießen? Der Schlüssel liegt bei Frau Berg.",
          "Nummer 15. Guten Tag, hier spricht Familie Lindner. Wir haben einen Tisch für vier Personen um 19:30 Uhr reserviert. Wir kommen leider mit zwei Gästen mehr, also mit sechs Personen. Ist das möglich?",
        ].join("\n"),
        items: [
          item(11, "Was braucht man, um die Bücher abzuholen?", abc("Einen Ausweis", "Eine Fahrkarte", "Bargeld"), "a"),
          item(12, "Wann ist der neue Termin bei der Friseurin?", abc("Am Donnerstag um 14 Uhr", "Am Freitag um 10 Uhr", "Am Freitag um 14 Uhr"), "b"),
          item(13, "Von welchem Gleis fährt der Zug nach Leipzig?", abc("Von Gleis 3", "Von Gleis 9", "Von Gleis 12"), "b"),
          item(14, "Was soll die Person am Samstag machen?", abc("Die Blumen gießen", "Einkaufen gehen", "Den Schlüssel abgeben"), "a"),
          item(15, "Mit wie vielen Personen kommt Familie Lindner?", abc("Mit vier Personen", "Mit sechs Personen", "Mit zwei Personen"), "b"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat drei Teile. Sie lesen kurze Briefe, Anzeigen und Texte. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a1-t4-r1",
        instruction: "Teil 1: Lesen Sie die beiden Texte und die Aufgaben 1 bis 5. Kreuzen Sie an: Richtig oder Falsch.",
        example: { prompt: "Paul soll einen Kuchen backen.", answer: "Falsch – Lea bittet ihn um einen Ball." },
        passage: [
          "Text A – E-Mail",
          "Hallo Paul,",
          "ich feiere am Sonntag meinen 30. Geburtstag im Garten meiner Eltern. Wir beginnen um 15 Uhr mit dem Grillen und spielen danach Volleyball. Bring bitte deinen Ball mit.",
          "Viele Grüße",
          "Lea",
          "",
          "Text B – Aushang im Schwimmbad",
          "Liebe Gäste,",
          "unser Schwimmbad ist ab Montag fünf Tage lang wegen einer Reinigung geschlossen. Die Sauna bleibt in dieser Zeit geöffnet. Am Samstag öffnen wir wieder wie gewohnt von 7 bis 21 Uhr. Vielen Dank für Ihr Verständnis.",
        ].join("\n"),
        items: [
          item(1, "Lea feiert am Sonntag ihren Geburtstag.", tf, "R"),
          item(2, "Das Fest beginnt um 15 Uhr.", tf, "R"),
          item(3, "Das Schwimmbad ist fünf Tage lang geschlossen.", tf, "R"),
          item(4, "Die Sauna ist während der Reinigung geschlossen.", tf, "F"),
          item(5, "Am Samstag öffnet das Schwimmbad um 9 Uhr.", tf, "F"),
        ],
      },
      {
        id: "a1-t4-r2",
        instruction: "Teil 2: Lesen Sie die Texte und die Aufgaben 6 bis 10. Wo finden Sie Informationen? Kreuzen Sie an: a oder b.",
        example: { prompt: "Sie möchten ein Buch ausleihen.", answer: "a – Die Bibliothek verleiht Bücher." },
        items: [
          item(6, "Sie suchen ein günstiges Fahrrad für jeden Tag.", [
            { id: "a", text: "Fahrradverleih Pedal – Leihräder ab 10 Euro pro Tag." },
            { id: "b", text: "Fundbüro der Stadt – verlorene Sachen abholen." },
          ], "a", { context: "Anzeige A: Fahrradverleih Pedal – Leihräder ab 10 Euro pro Tag.\nAnzeige B: Fundbüro der Stadt – verlorene Sachen abholen." }),
          item(7, "Sie möchten am Samstag mit Ihrem Kind basteln.", [
            { id: "a", text: "Kunstschule Farbe – Malkurs nur für Erwachsene." },
            { id: "b", text: "Familienzentrum Sonne – Bastelnachmittag für Kinder und Eltern, Samstag 14 Uhr." },
          ], "b", { context: "Anzeige A: Kunstschule Farbe – Malkurs nur für Erwachsene.\nAnzeige B: Familienzentrum Sonne – Bastelnachmittag für Kinder und Eltern, Samstag 14 Uhr." }),
          item(8, "Sie brauchen neue Wanderschuhe.", [
            { id: "a", text: "Schuhhaus Berg – Wanderschuhe und Stiefel, Beratung inklusive." },
            { id: "b", text: "Sportverein Tal – Lauftreff jeden Dienstag." },
          ], "a", { context: "Anzeige A: Schuhhaus Berg – Wanderschuhe und Stiefel, Beratung inklusive.\nAnzeige B: Sportverein Tal – Lauftreff jeden Dienstag." }),
          item(9, "Ihr Handy ist kaputt und Sie brauchen eine Reparatur.", [
            { id: "a", text: "Elektro Müller – Handy-Reparatur, meist in 24 Stunden." },
            { id: "b", text: "Handy-Shop Neu – nur Neugeräte und Verträge." },
          ], "a", { context: "Anzeige A: Elektro Müller – Handy-Reparatur, meist in 24 Stunden.\nAnzeige B: Handy-Shop Neu – nur Neugeräte und Verträge." }),
          item(10, "Sie möchten heute Abend einen Film sehen.", [
            { id: "a", text: "Bibliothek – Bücher und DVDs ausleihen bis 18 Uhr." },
            { id: "b", text: "Lichtspiele – Kino, heute 20 Uhr: „Der kleine Sommer“." },
          ], "b", { context: "Anzeige A: Bibliothek – Bücher und DVDs ausleihen bis 18 Uhr.\nAnzeige B: Lichtspiele – Kino, heute 20 Uhr: „Der kleine Sommer“." }),
        ],
      },
      {
        id: "a1-t4-r3",
        instruction: "Teil 3: Lesen Sie die Situationen und die Aufgaben 11 bis 15. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        items: [
          item(11, "Sie sind im Café und möchten bezahlen. Was sagen Sie?", abc(
            "Entschuldigung, ich möchte bitte zahlen.",
            "Entschuldigung, wo ist der Bahnhof?",
            "Ich möchte einen Tisch für vier Personen reservieren.",
          ), "a"),
          item(12, "Sie suchen im Supermarkt die Milch. Was fragen Sie?", abc(
            "Wie viel kostet das Hemd?",
            "Entschuldigung, wo finde ich die Milch?",
            "Wann fährt der nächste Bus?",
          ), "b"),
          item(13, "Sie kommen morgens zu spät ins Büro. Was sagen Sie?", abc(
            "Guten Morgen, entschuldigen Sie die Verspätung.",
            "Gute Nacht, ich gehe jetzt schlafen.",
            "Vielen Dank für das Geschenk.",
          ), "a"),
          item(14, "Sie möchten in einer Bäckerei drei Brötchen kaufen. Was sagen Sie?", abc(
            "Ich hätte gern drei Brötchen.",
            "Ich habe leider den Bus verpasst.",
            "Das Wetter ist heute sehr schön.",
          ), "a"),
          item(15, "Sie sind im Bus und möchten eine Fahrkarte kaufen. Was sagen Sie?", abc(
            "Wo ist die Toilette?",
            "Eine Fahrkarte nach Bonn, bitte.",
            "Kann ich hier mein Auto parken?",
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
        context: "Anmeldung Fitnessstudio Aktiv\nName: Petrova\nVorname: Elena\nGeburtsdatum: 03.11.1988\nStraße: Lindenallee 7\nOrt: 50667 Köln\nE-Mail: elena.petrova@example.de",
        example: { label: "Wohnort", value: "Köln" },
        fields: [
          { id: "family", label: "Familienname", accepted: ["Petrova"] },
          { id: "given", label: "Vorname", accepted: ["Elena"] },
          { id: "birth", label: "Geburtsdatum", accepted: ["03.11.1988", "3. November 1988", "3.11.1988"] },
          { id: "street", label: "Straße und Hausnummer", accepted: ["Lindenallee 7", "Lindenallee 7, 50667 Köln"] },
          { id: "email", label: "E-Mail", accepted: ["elena.petrova@example.de", "Elena.Petrova@example.de"] },
        ],
      },
      {
        kind: "text",
        id: "message",
        title: "Teil 2 · Kurze E-Mail",
        instruction: "Schreiben Sie eine kurze E-Mail (ca. 30 Wörter).",
        prompt: "Sie möchten am Samstag einen Ausflug machen. Schreiben Sie eine E-Mail an Ihren Freund Markus.",
        points: [
          "Schlagen Sie einen Ort für den Ausflug vor.",
          "Fragen Sie, wann und wo Sie sich treffen.",
          "Sagen Sie, was Sie mitbringen.",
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
            id: "a1-t4-s1", part: 1, title: "Sich vorstellen",
            instruction: "Stellen Sie sich vor. Sprechen Sie über die Stichworte.",
            prompt: "Name · Alter · Wohnort · Familie · Beruf · Freizeit",
            maxSeconds: 60,
          },
          {
            id: "a1-t4-s2", part: 1, title: "Buchstabieren und Nummer",
            instruction: "Buchstabieren Sie den Namen. Nennen Sie danach die Nummer.",
            prompt: "Name: Nowak · Nummer: 0151 7342086",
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
            id: "a1-t4-s3", part: 2, title: "Thema: Reisen",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Reisen: Fragen Sie, wohin Ihr Partner gern reist.",
            maxSeconds: 30,
          },
          {
            id: "a1-t4-s4", part: 2, title: "Thema: Reisen",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Wohin reisen Sie gern? Wann machen Sie Urlaub?",
            partnerText: "Wohin reisen Sie gern? Und wann machen Sie Urlaub?",
            maxSeconds: 30,
          },
          {
            id: "a1-t4-s5", part: 2, title: "Thema: Wohnen",
            instruction: "Fragen Sie Ihren Partner. Benutzen Sie das Thema.",
            prompt: "Wohnen: Fragen Sie, wie Ihr Partner wohnt.",
            maxSeconds: 30,
          },
          {
            id: "a1-t4-s6", part: 2, title: "Thema: Wohnen",
            instruction: "Antworten Sie auf die Fragen Ihres Partners.",
            prompt: "Wie wohnen Sie? Haben Sie einen Garten oder einen Balkon?",
            partnerText: "Wie wohnen Sie? Haben Sie einen Garten oder einen Balkon?",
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
            id: "a1-t4-s7", part: 3, title: "Eine Bitte formulieren",
            instruction: "Sie sind im Restaurant. Formulieren Sie eine Bitte.",
            prompt: "Sie möchten ein Glas Wasser bestellen.",
            maxSeconds: 30,
          },
          {
            id: "a1-t4-s8", part: 3, title: "Auf eine Bitte reagieren",
            instruction: "Ihr Partner hat eine Bitte. Reagieren Sie.",
            prompt: "Es ist dunkel im Zimmer. Bitte schalten Sie das Licht an.",
            partnerText: "Es ist dunkel im Zimmer. Bitte schalten Sie das Licht an.",
            maxSeconds: 30,
          },
        ],
      },
    ],
  },
};
