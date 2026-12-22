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
  return { id: `a2-t4-${number}`, number, prompt, options, correct, ...extra };
}

export const a2Test4: ExamDefinition = {
  id: "a2-test-4",
  level: "A2",
  number: 4,
  version: 1,
  title: "A2 · Test 4",
  writtenMinutes: 90,
  speakingMinutes: 15,
  writtenOrder: ["reading", "listening", "writing"],
  sectionMinutes: { reading: 30, listening: 30, writing: 30 },
  listening: {
    instruction: "Dieser Test hat vier Teile. Sie hören kurze Gespräche, Ansagen und ein Interview. Zu jedem Text gibt es Aufgaben. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a2-t4-l1",
        instruction: "Teil 1: Sie hören fünf kurze Texte zweimal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-4/hoeren-teil1.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 1. Guten Tag, hier ist das Restaurant Lindenhof. Ihre Tischreservierung für Samstag um 19 Uhr ist bestätigt. Wir haben Ihnen einen Tisch am Fenster reserviert. Falls Sie sich verspäten, rufen Sie uns bitte kurz an.",
          "Nummer 2. Achtung, eine Durchsage am Hauptbahnhof: Der ICE nach Hamburg fährt heute wegen einer technischen Störung von Gleis 7 statt von Gleis 9. Die Abfahrt verspätet sich außerdem um etwa 20 Minuten.",
          "Nummer 3. Hallo Tom, hier ist Emma. Ich habe zwei Karten für das Konzert am Freitagabend bekommen. Hast du Lust mitzukommen? Wir treffen uns um 18:30 Uhr vor der Halle. Sag mir bitte bis morgen Bescheid.",
          "Nummer 4. Guten Tag, hier ist die Apotheke am Markt. Wegen einer Fortbildung schließen wir heute bereits um 16 Uhr. Morgen sind wir wieder wie gewöhnlich von 8 bis 18:30 Uhr geöffnet.",
          "Nummer 5. Liebe Kundinnen und Kunden, unsere Stadtbibliothek bleibt am Montag wegen eines Umzugs geschlossen. Ab Dienstag finden Sie uns in der neuen Filiale in der Bahnhofstraße 8. Die Rückgabe von Büchern ist weiterhin rund um die Uhr möglich.",
        ].join("\n"),
        items: [
          item(1, "Warum ruft das Restaurant an?", abc("Es möchte eine Reservierung bestätigen.", "Es möchte einen Termin absagen.", "Es sucht neue Mitarbeiter."), "a"),
          item(2, "Was ändert sich für die Reisenden nach Hamburg?", abc("Der Zug fällt heute aus.", "Der Zug fährt von einem anderen Gleis und später.", "Der Zug fährt von Gleis 9 ohne Verspätung."), "b"),
          item(3, "Was möchte Emma?", abc("Sie möchte mit Tom zum Konzert gehen.", "Sie möchte Tom die Karten verkaufen.", "Sie möchte am Freitag mit Tom arbeiten."), "a"),
          item(4, "Was ist heute bei der Apotheke besonders?", abc("Sie öffnet später als gewöhnlich.", "Sie schließt früher als gewöhnlich.", "Sie bleibt den ganzen Tag geschlossen."), "b"),
          item(5, "Was passiert am Montag?", abc("Die Bibliothek ist geschlossen.", "Die Bibliothek öffnet in der Bahnhofstraße.", "Die Bibliothek nimmt keine Bücher mehr zurück."), "a"),
        ],
      },
      {
        id: "a2-t4-l2",
        instruction: "Teil 2: Sie hören ein Gespräch einmal. Was machen die Personen in der Woche? Wählen Sie für die Aufgaben 6 bis 10 ein passendes Bild aus a bis i. Wählen Sie jeden Buchstaben nur einmal.",
        audioSrc: "/audio/exams/a2-test-4/hoeren-teil2.mp3",
        playLimit: 1,
        transcript: [
          "Frau: Lukas, wir wollen diese Woche etwas unternehmen. Am Montag gehe ich nach der Arbeit in die Bibliothek.",
          "Lukas: Ich habe am Montag keine Zeit. Ich muss meine Schwester vom Flughafen abholen.",
          "Frau: Okay. Und am Dienstag? Da möchte ich schwimmen gehen.",
          "Lukas: Am Dienstag koche ich für meine Freunde. Aber am Mittwoch können wir zusammen ins Kino gehen.",
          "Frau: Gut. Am Donnerstag habe ich einen Termin beim Arzt. Am Freitag besuche ich meine Großeltern.",
          "Lukas: Und am Samstag machen wir eine Fahrradtour an den See, wie geplant.",
          "Frau: Ja, und am Sonntag ruhen wir uns aus.",
        ].join("\n"),
        example: { prompt: "Was macht die Frau am Sonntag?", answer: "i – Sie ruht sich aus." },
        items: [
          item(6, "Was macht die Frau am Montag?", letters(["In die Bibliothek gehen", "Die Schwester abholen", "Schwimmen", "Für Freunde kochen", "Ins Kino gehen", "Zum Arzt gehen", "Die Großeltern besuchen", "Fahrrad fahren", "Sich ausruhen"]), "a"),
          item(7, "Was macht Lukas am Montag?", letters(["In die Bibliothek gehen", "Die Schwester abholen", "Schwimmen", "Für Freunde kochen", "Ins Kino gehen", "Zum Arzt gehen", "Die Großeltern besuchen", "Fahrrad fahren", "Sich ausruhen"]), "b"),
          item(8, "Was macht die Frau am Dienstag?", letters(["In die Bibliothek gehen", "Die Schwester abholen", "Schwimmen", "Für Freunde kochen", "Ins Kino gehen", "Zum Arzt gehen", "Die Großeltern besuchen", "Fahrrad fahren", "Sich ausruhen"]), "c"),
          item(9, "Was macht Lukas am Dienstag?", letters(["In die Bibliothek gehen", "Die Schwester abholen", "Schwimmen", "Für Freunde kochen", "Ins Kino gehen", "Zum Arzt gehen", "Die Großeltern besuchen", "Fahrrad fahren", "Sich ausruhen"]), "d"),
          item(10, "Was machen die beiden am Mittwoch?", letters(["In die Bibliothek gehen", "Die Schwester abholen", "Schwimmen", "Für Freunde kochen", "Ins Kino gehen", "Zum Arzt gehen", "Die Großeltern besuchen", "Fahrrad fahren", "Sich ausruhen"]), "e"),
        ],
      },
      {
        id: "a2-t4-l3",
        instruction: "Teil 3: Sie hören fünf kurze Gespräche einmal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-4/hoeren-teil3.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 11. Kellner: Möchten Sie zusammen oder getrennt bezahlen? Frau: Bitte getrennt. Und ich möchte den Kuchen mitnehmen, danke.",
          "Nummer 12. Mann: Entschuldigung, wann fährt der nächste Bus zum Flughafen? Frau: In zehn Minuten von Bussteig B. Die Fahrt dauert etwa 35 Minuten.",
          "Nummer 13. Frau: Guten Tag, ich möchte einen Termin beim Arzt machen, am besten noch diese Woche. Mann: Diese Woche ist leider alles ausgebucht. Ich könnte Ihnen nächsten Montag um 9 Uhr anbieten. Frau: Ja, das passt gut.",
          "Nummer 14. Kunde: Das Hemd ist zu lang. Können Sie es kürzer machen? Verkäuferin: Ja, das kostet 12 Euro und dauert drei Tage.",
          "Nummer 15. Mann: Frau Weber, ich fahre morgen für eine Woche nach Italien. Würden Sie ab und zu nach meiner Wohnung sehen und die Blumen gießen? Frau: Ja, gern. Den Schlüssel können Sie mir heute Abend vorbeibringen.",
        ].join("\n"),
        items: [
          item(11, "Was möchte die Frau im Café?", abc("Den Kuchen mitnehmen", "Zusammen bezahlen", "Noch einen Kaffee bestellen"), "a"),
          item(12, "Wie lange dauert die Fahrt zum Flughafen?", abc("Zehn Minuten", "35 Minuten", "Eine Stunde"), "b"),
          item(13, "Wann hat die Frau ihren Termin?", abc("Diese Woche", "Am Freitagvormittag", "Nächsten Montag um 9 Uhr"), "c"),
          item(14, "Was möchte der Kunde?", abc("Ein Hemd kürzer machen lassen", "Ein neues Hemd kaufen", "Ein Hemd waschen lassen"), "a"),
          item(15, "Was soll Frau Weber machen?", abc("Sie soll mit nach Italien fahren.", "Sie soll die Blumen gießen.", "Sie soll einen Schlüssel kaufen."), "b"),
        ],
      },
      {
        id: "a2-t4-l4",
        instruction: "Teil 4: Sie hören ein Interview zweimal. Kreuzen Sie an: Richtig oder Falsch.",
        audioSrc: "/audio/exams/a2-test-4/hoeren-teil4.mp3",
        playLimit: 2,
        transcript: [
          "Moderator: Frau Neumann, Sie haben vor zwei Jahren eine Fahrradwerkstatt in Leipzig eröffnet. Wie sind Sie dazu gekommen?",
          "Frau Neumann: Ich habe früher in einem Büro gearbeitet. Fahrräder waren schon immer mein Hobby, deshalb habe ich eine Ausbildung zur Mechanikerin gemacht.",
          "Moderator: Wie viele Kunden kommen pro Tag?",
          "Frau Neumann: Im Sommer etwa dreißig, im Winter nur zehn. Reparieren ist das Wichtigste, aber wir verkaufen auch Helme und Schlösser.",
          "Moderator: Bieten Sie auch Kurse an?",
          "Frau Neumann: Ja, jeden Samstagmorgen zeigen wir Kindern, wie man ein Fahrrad repariert. Erwachsene kommen meistens abends.",
          "Moderator: Was macht Ihnen am meisten Spaß?",
          "Frau Neumann: Wenn jemand mit einem alten Fahrrad kommt und wir es wieder zum Fahren bringen. Neue Fahrräder zu verkaufen ist einfacher, aber langweiliger.",
          "Moderator: Und was planen Sie für die Zukunft?",
          "Frau Neumann: Im Frühling öffnen wir ein zweites Geschäft in Halle. Meine Schwester wird es leiten.",
          "Moderator: Dann viel Erfolg!",
        ].join("\n"),
        items: [
          item(16, "Frau Neumann hat früher in einem Büro gearbeitet.", tf, "R"),
          item(17, "Im Winter hat sie mehr Kunden als im Sommer.", tf, "F"),
          item(18, "Kinder können samstags das Reparieren lernen.", tf, "R"),
          item(19, "Frau Neumann verkauft am liebsten neue Fahrräder.", tf, "F"),
          item(20, "Frau Neumanns Schwester wird das zweite Geschäft leiten.", tf, "R"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat vier Teile. Sie lesen einen Artikel, Informationen, eine E-Mail und Anzeigen. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a2-t4-r1",
        instruction: "Teil 1: Lesen Sie den Artikel und die Aufgaben 1 bis 5. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Der Gemeinschaftsgarten im Nordviertel",
          "In dem kleinen Park hinter dem Krankenhaus gibt es seit diesem Jahr einen Gemeinschaftsgarten. Auf zwanzig Beeten pflanzen die Bewohner des Viertels Gemüse, Kräuter und Blumen. Jeder kann mitmachen, Vorkenntnisse sind nicht nötig. Wer kein eigenes Beet möchte, kann an den gemeinsamen Arbeitstagen am Samstag helfen. Die Ernte wird unter allen geteilt.",
          "Der Garten ist jeden Tag von 8 Uhr bis zum Sonnenuntergang geöffnet. Werkzeuge und Gießkannen stehen in einem kleinen Schuppen und können kostenlos benutzt werden. Den Schlüssel für den Schuppen bekommen nur Mitglieder des Vereins. Die Mitgliedschaft kostet 15 Euro im Jahr.",
          "Die Leiterin, Frau Özdemir, sagt: „Wir möchten, dass sich Menschen aus verschiedenen Ländern hier kennenlernen. Im Sommer kochen wir jeden zweiten Freitag gemeinsam mit dem Gemüse aus dem Garten.“ Kinder unter zwölf Jahren dürfen nur in Begleitung eines Erwachsenen im Garten arbeiten.",
        ].join("\n"),
        items: [
          item(1, "Wo liegt der Gemeinschaftsgarten?", abc("Hinter dem Krankenhaus", "Im Stadtzentrum", "Neben einer Schule"), "a"),
          item(2, "Was braucht man für die Teilnahme an den Arbeitstagen?", abc("Man muss einen Kurs besuchen.", "Man braucht keine Vorkenntnisse.", "Man muss ein eigenes Beet haben."), "b"),
          item(3, "Was passiert mit der Ernte?", abc("Die Gärtner teilen sie.", "Der Verein verkauft sie im Supermarkt.", "Sie bleibt im Schuppen."), "a"),
          item(4, "Wofür braucht man den Schlüssel des Vereins?", abc("Für den Garten", "Für den Schuppen", "Für das Krankenhaus"), "b"),
          item(5, "Was sagt Frau Özdemir?", abc("Der Garten ist nur für Familien.", "Im Sommer kochen die Leute aus dem Viertel zusammen.", "Im Winter ist der Garten geschlossen."), "b"),
        ],
      },
      {
        id: "a2-t4-r2",
        instruction: "Teil 2: Lesen Sie die Informationen und die Aufgaben 6 bis 10. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Schwimmbad Aqua Lago – Informationen für Besucher",
          "Öffnungszeiten: Montag bis Freitag 6:30–21 Uhr, Samstag und Sonntag 8–20 Uhr. Am zweiten Dienstag im Monat bleibt das Bad ab 18 Uhr wegen der Reinigung geschlossen.",
          "Eintritt: Erwachsene 6 Euro, Kinder von 6 bis 16 Jahren 3,50 Euro, Kinder unter 6 Jahren frei. Familienkarte (zwei Erwachsene und zwei Kinder) 15 Euro.",
          "Kurse: Schwimmlernkurse für Kinder jeden Samstag von 10 bis 11 Uhr. Die Anmeldung ist an der Kasse möglich.",
          "Im Bad gibt es ein kleines Bistro mit warmen Speisen und Getränken. Handtücher können Sie an der Kasse für 2 Euro ausleihen. Bitte tragen Sie im ganzen Bad Badeschuhe.",
        ].join("\n"),
        items: [
          item(6, "Wann schließt das Bad am Wochenende?", abc("Um 18 Uhr", "Um 20 Uhr", "Um 21 Uhr"), "b"),
          item(7, "Was kostet der Eintritt für ein Kind von 10 Jahren?", abc("3,50 Euro", "6 Euro", "Nichts"), "a"),
          item(8, "Wie viel kostet die Familienkarte?", abc("12 Euro", "20 Euro", "15 Euro"), "c"),
          item(9, "Wo meldet man sich für einen Schwimmkurs an?", abc("Im Bistro", "An der Kasse", "Im Büro"), "b"),
          item(10, "Was kann man im Bad ausleihen?", abc("Handtücher", "Badeschuhe", "Fahrräder"), "a"),
        ],
      },
      {
        id: "a2-t4-r3",
        instruction: "Teil 3: Lesen Sie die E-Mail und die Aufgaben 11 bis 15. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Liebe Clara,",
          "wie geht es dir? Ich habe eine gute Nachricht: Ich habe endlich eine neue Wohnung gefunden. Sie liegt im dritten Stock und hat einen schönen Balkon. Am Samstag ziehe ich um, und meine Freunde helfen mir. Wir beginnen um 10 Uhr mit dem Möbeltragen. Am Abend gibt es bei mir Pizza und Salat. Leider brauche ich noch einen Tisch und ein Sofa. Kannst du mir vielleicht am Sonntag beim Einkaufen helfen? Wir fahren mit meinem Bruder ins Möbelhaus. Danach zeige ich dir die neue Wohnung. Schreib mir bitte, ob du am Wochenende Zeit hast.",
          "Viele Grüße",
          "Jonas",
        ].join("\n"),
        items: [
          item(11, "Warum schreibt Jonas?", abc("Er sucht eine neue Wohnung.", "Er hat eine Wohnung gefunden.", "Er ist in eine andere Stadt gezogen."), "b"),
          item(12, "Wo liegt Jonas' neue Wohnung?", abc("Im Erdgeschoss", "Im dritten Stock", "Direkt am Bahnhof"), "b"),
          item(13, "Wann beginnt der Umzug?", abc("Am Freitagabend", "Am Sonntag um 12 Uhr", "Am Samstag um 10 Uhr"), "c"),
          item(14, "Was gibt es am Abend?", abc("Pizza und Salat", "Kuchen und Kaffee", "Nichts, alle gehen nach Hause"), "a"),
          item(15, "Was möchte Jonas am Sonntag machen?", abc("Mit Clara ins Café gehen", "Mit Clara und seinem Bruder Möbel kaufen", "Die Wohnung streichen"), "b"),
        ],
      },
      {
        id: "a2-t4-r4",
        instruction: "Teil 4: Lesen Sie die Aufgaben 16 bis 20 und die Anzeigen a bis f. Welche Anzeige passt zu welcher Person? Für eine Aufgabe gibt es keine Lösung.",
        passage: [
          "a) Skischule Alpenblick – Anfängerkurse am Wochenende, Ausrüstung inklusive.",
          "b) Computerhilfe Huber – Reparatur von Laptops und Handys, Hausbesuche möglich.",
          "c) Fahrradladen Pedal – Verkauf und Reparatur, kostenlose Inspektion nach jedem Kauf.",
          "d) Kochschule Löffelglück – vegetarische Kurse für Anfänger, jeden Mittwochabend.",
          "e) Sprachcafé International – jeden Donnerstag im Kulturhaus, Deutsch sprechen bei Kaffee und Kuchen, Eintritt frei.",
          "f) Tanzschule Rhododendron – Paartanzkurse für Hochzeitspaare, Samstagsworkshops.",
        ].join("\n"),
        items: [
          item(16, "Marek möchte sein Handy reparieren lassen und wohnt weit von der Stadt entfernt.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "b"),
          item(17, "Sofia möchte ihr Deutsch mit anderen Leuten üben und neue Menschen kennenlernen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "e"),
          item(18, "Anna und Paul heiraten im Sommer und möchten vorher einen Tanzkurs machen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "f"),
          item(19, "Lena isst gern vegetarisch und möchte mit ihrer Mutter am Mittwoch gemeinsam kochen lernen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "d"),
          item(20, "Tim möchte im Winter zum ersten Mal Ski fahren und braucht die Ausrüstung vor Ort.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "a"),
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
        prompt: "Sie können heute nicht zu einem Abendessen bei Ihrer Kollegin Miriam kommen. Schreiben Sie eine SMS an Miriam.",
        points: [
          "Entschuldigen Sie sich.",
          "Nennen Sie einen Grund.",
          "Schlagen Sie einen neuen Termin vor.",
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
        prompt: "Sie haben eine Anzeige für einen Fotokurs an der Volkshochschule gelesen. Schreiben Sie eine E-Mail an die Volkshochschule.",
        points: [
          "Sagen Sie, warum Sie schreiben.",
          "Fragen Sie nach den Kurszeiten.",
          "Fragen Sie nach dem Preis und was Sie mitbringen müssen.",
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
            id: "a2-t4-s1", part: 1, title: "Vier Fragen stellen",
            instruction: "Formulieren Sie vier Fragen mit den Stichworten an Ihren Partner.",
            prompt: "Familie · Wohnung · Beruf · Reisen",
            maxSeconds: 90,
          },
          {
            id: "a2-t4-s2", part: 1, title: "Vier Fragen beantworten",
            instruction: "Beantworten Sie die vier Fragen Ihres Partners.",
            prompt: "Wie ist Ihre Familie? · Wie wohnen Sie? · Was machen Sie beruflich? · Wohin reisen Sie gern?",
            partnerText: "Wie ist Ihre Familie? Wie wohnen Sie? Was machen Sie beruflich? Und wohin reisen Sie gern?",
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
            id: "a2-t4-s3", part: 2, title: "Meine Freizeit",
            instruction: "Erzählen Sie über Ihre Freizeit und Ihre Pläne. Sprechen Sie etwa drei Minuten.",
            prompt: "Hobbys · Freunde · Sport · nächste Reise",
            maxSeconds: 180,
          },
          {
            id: "a2-t4-s4", part: 2, title: "Zusatzfragen",
            instruction: "Beantworten Sie die Fragen.",
            prompt: "Was machen Sie gern am Sonntag? Wohin möchten Sie im nächsten Urlaub fahren?",
            partnerText: "Was machen Sie gern am Sonntag? Und wohin möchten Sie im nächsten Urlaub fahren?",
            maxSeconds: 45,
          },
        ],
      },
      {
        part: 3,
        title: "Teil 3 · Gemeinsam planen",
        instruction: "Planen Sie mit Ihrem Partner ein Picknick im Park am Sonntag. Fragen Sie, machen Sie Vorschläge und reagieren Sie.",
        turns: [
          {
            id: "a2-t4-s5", part: 3, title: "Vorschlag machen",
            instruction: "Ihr Partner beginnt. Reagieren Sie und machen Sie einen Vorschlag.",
            prompt: "Sonntag: von 12 bis 18 Uhr Zeit. Ort: ein Park oder der Garten einer Freundin. Essen: Jeder bringt etwas mit. Kosten: höchstens 10 Euro pro Person.",
            partnerText: "Ich kann am Sonntag erst ab 12 Uhr. Was schlagen Sie vor? Wo wollen wir uns treffen?",
            maxSeconds: 90,
          },
          {
            id: "a2-t4-s6", part: 3, title: "Gemeinsam entscheiden",
            instruction: "Reagieren Sie auf den Vorschlag Ihres Partners und klären Sie die Details.",
            prompt: "Uhrzeit · Treffpunkt · Was mitbringen · Wer kümmert sich um was?",
            partnerText: "Gute Idee. Was sollen wir mitbringen, und wer besorgt die Getränke und die Decke?",
            maxSeconds: 90,
          },
        ],
      },
    ],
  },
};
