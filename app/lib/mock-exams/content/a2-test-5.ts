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
  return { id: `a2-t5-${number}`, number, prompt, options, correct, ...extra };
}

export const a2Test5: ExamDefinition = {
  id: "a2-test-5",
  level: "A2",
  number: 5,
  version: 1,
  title: "A2 · Test 5",
  writtenMinutes: 90,
  speakingMinutes: 15,
  writtenOrder: ["reading", "listening", "writing"],
  sectionMinutes: { reading: 30, listening: 30, writing: 30 },
  listening: {
    instruction: "Dieser Test hat vier Teile. Sie hören kurze Gespräche, Ansagen und ein Interview. Zu jedem Text gibt es Aufgaben. Wörterbücher oder Mobiltelefone sind nicht erlaubt.",
    parts: [
      {
        id: "a2-t5-l1",
        instruction: "Teil 1: Sie hören fünf kurze Texte zweimal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-5/hoeren-teil1.mp3",
        playLimit: 2,
        transcript: [
          "Nummer 1. Guten Tag, hier ist der Paketdienst. Wir wollten Ihnen heute ein Paket zustellen, aber leider war niemand zu Hause. Sie können es ab morgen in unserer Filiale in der Gartenstraße abholen. Bitte bringen Sie einen Ausweis mit.",
          "Nummer 2. Liebe Besucher, wir müssen Ihnen leider mitteilen, dass die Filmvorstellung um 20 Uhr im Saal 2 ausverkauft ist. Für die Vorstellung um 22 Uhr gibt es an der Kasse noch Karten.",
          "Nummer 3. Hallo Frau König, hier ist Herr Albrecht aus der Personalabteilung. Das Teammeeting am Donnerstag findet nicht im Konferenzraum statt, sondern in der Kantine im ersten Stock. Wir beginnen wie geplant um 14 Uhr.",
          "Nummer 4. Achtung, eine wichtige Information für unsere Fahrgäste: Wegen Bauarbeiten fahren die Busse der Linie 4 heute nur bis zum Bahnhof. Zwischen Bahnhof und Klinikum können Sie die Straßenbahn nutzen. Ihre Fahrkarten gelten weiterhin.",
          "Nummer 5. Guten Abend, hier ist Trainerin Sabine vom Lauftreff. Wegen des starken Regens fällt das Training heute Abend aus. Wir treffen uns nächsten Mittwoch um 18 Uhr wie gewohnt am Parkeingang.",
        ].join("\n"),
        items: [
          item(1, "Was soll der Empfänger mit dem Paket machen?", abc("Er soll es in der Filiale abholen.", "Er soll den Paketdienst zurückrufen.", "Er soll wieder zu Hause bleiben."), "a"),
          item(2, "Was erfahren die Besucher im Kino?", abc("Der Film um 20 Uhr fällt heute aus.", "Für den Film um 20 Uhr gibt es keine Karten mehr.", "Alle Karten am Abend sind kostenlos."), "b"),
          item(3, "Wo findet das Teammeeting statt?", abc("Im Konferenzraum", "In der Kantine", "Im Büro von Herrn Albrecht"), "b"),
          item(4, "Was sollen die Fahrgäste wissen?", abc("Die Linie 4 fährt heute nicht bis zum Klinikum.", "Die Straßenbahn ist heute kostenlos.", "Der Bahnhof ist heute geschlossen."), "a"),
          item(5, "Was passiert heute Abend beim Lauftreff?", abc("Das Training fällt aus.", "Das Training findet im Park statt.", "Das Training beginnt später."), "a"),
        ],
      },
      {
        id: "a2-t5-l2",
        instruction: "Teil 2: Sie hören ein Gespräch einmal. Was machen die Personen in der Woche? Wählen Sie für die Aufgaben 6 bis 10 ein passendes Bild aus a bis i. Wählen Sie jeden Buchstaben nur einmal.",
        audioSrc: "/audio/exams/a2-test-5/hoeren-teil2.mp3",
        playLimit: 1,
        transcript: [
          "Frau: Wir möchten am Samstag ein Fest für unsere Nachbarn im Garten machen. Am Montag schreibe ich die Einladungen.",
          "Mann: Gut. Am Dienstag kaufe ich die Getränke ein.",
          "Frau: Am Mittwoch räume ich den Garten auf und mähe den Rasen.",
          "Mann: Am Donnerstag backe ich zwei Kuchen.",
          "Frau: Und am Freitag hole ich die Tische und Stühle von meinem Bruder ab.",
          "Mann: Am Samstag kümmern wir uns dann gemeinsam um das Grillen.",
        ].join("\n"),
        example: { prompt: "Was machen sie am Samstag?", answer: "f – Sie grillen gemeinsam." },
        items: [
          item(6, "Was macht die Frau am Montag?", letters(["Einladungen schreiben", "Getränke einkaufen", "Den Garten aufräumen", "Kuchen backen", "Tische und Stühle holen", "Grillen", "Fotos machen", "Musik auflegen", "Sich ausruhen"]), "a"),
          item(7, "Was macht der Mann am Dienstag?", letters(["Einladungen schreiben", "Getränke einkaufen", "Den Garten aufräumen", "Kuchen backen", "Tische und Stühle holen", "Grillen", "Fotos machen", "Musik auflegen", "Sich ausruhen"]), "b"),
          item(8, "Was macht die Frau am Mittwoch?", letters(["Einladungen schreiben", "Getränke einkaufen", "Den Garten aufräumen", "Kuchen backen", "Tische und Stühle holen", "Grillen", "Fotos machen", "Musik auflegen", "Sich ausruhen"]), "c"),
          item(9, "Was macht der Mann am Donnerstag?", letters(["Einladungen schreiben", "Getränke einkaufen", "Den Garten aufräumen", "Kuchen backen", "Tische und Stühle holen", "Grillen", "Fotos machen", "Musik auflegen", "Sich ausruhen"]), "d"),
          item(10, "Was macht die Frau am Freitag?", letters(["Einladungen schreiben", "Getränke einkaufen", "Den Garten aufräumen", "Kuchen backen", "Tische und Stühle holen", "Grillen", "Fotos machen", "Musik auflegen", "Sich ausruhen"]), "e"),
        ],
      },
      {
        id: "a2-t5-l3",
        instruction: "Teil 3: Sie hören fünf kurze Gespräche einmal. Was ist richtig? Kreuzen Sie an: a, b oder c.",
        audioSrc: "/audio/exams/a2-test-5/hoeren-teil3.mp3",
        playLimit: 1,
        transcript: [
          "Nummer 11. Kellner: Was möchten Sie trinken? Gast: Ein Mineralwasser, bitte. Und ich nehme die Suppe als Vorspeise. Kellner: Und danach? Gast: Den Fisch mit Reis.",
          "Nummer 12. Mann: Guten Tag, ich möchte eine Fahrkarte nach Köln, einfach bitte. Frau: Hin und zurück wäre nur zehn Euro teurer. Mann: Nein danke, ich bleibe nur eine Nacht.",
          "Nummer 13. Patient: Ich habe seit gestern starke Kopfschmerzen. Ärztin: Nehmen Sie diese Tabletten dreimal täglich nach dem Essen. Wenn es morgen nicht besser ist, kommen Sie wieder.",
          "Nummer 14. Mann: Entschuldigung, ich habe meinen Schlüssel verloren. Ich war in der Leseecke am Fenster. Frau: Schauen Sie mal unter dem Sofa in der Leseecke, da lag vorhin ein Schlüssel.",
          "Nummer 15. Frau: Mein Fahrrad hat eine kaputte Bremse. Wann können Sie es reparieren? Mann: Bringen Sie es heute Nachmittag. Dann können Sie es morgen früh abholen.",
        ].join("\n"),
        items: [
          item(11, "Was bestellt der Gast als Hauptgericht?", abc("Die Suppe", "Den Fisch mit Reis", "Nudeln mit Tomaten"), "b"),
          item(12, "Was kauft der Mann?", abc("Eine einfache Fahrkarte nach Köln", "Eine Rückfahrkarte nach Köln", "Zwei Fahrkarten nach Köln"), "a"),
          item(13, "Was soll der Patient machen?", abc("Im Krankenhaus bleiben", "Keine Medikamente nehmen", "Die Tabletten nach dem Essen nehmen"), "c"),
          item(14, "Wo soll der Mann nach dem Schlüssel schauen?", abc("Unter dem Sofa in der Leseecke", "In der Garderobe am Eingang", "In seiner Jackentasche"), "a"),
          item(15, "Wann kann die Frau das Fahrrad abholen?", abc("Heute Nachmittag", "Morgen früh", "In einer Woche"), "b"),
        ],
      },
      {
        id: "a2-t5-l4",
        instruction: "Teil 4: Sie hören ein Interview zweimal. Kreuzen Sie an: Richtig oder Falsch.",
        audioSrc: "/audio/exams/a2-test-5/hoeren-teil4.mp3",
        playLimit: 2,
        transcript: [
          "Moderator: Max, du arbeitest in deinen Sommerferien im Tierpark. Wie gefällt dir die Arbeit?",
          "Max: Sehr gut! Ich stehe jeden Tag um sechs Uhr auf und füttere zuerst die Tiere. Am meisten kümmere ich mich um die Elefanten.",
          "Moderator: Musst du auch am Wochenende arbeiten?",
          "Max: Nein. Am Wochenende ist der Park besonders voll, aber dann helfen andere. Ich arbeite immer von Montag bis Freitag.",
          "Moderator: Verdienst du mit der Arbeit Geld?",
          "Max: Nein, ich bekomme kein Geld. Aber ich darf kostenlos im Park essen, und am Ende der Ferien erhalte ich ein Fahrrad.",
          "Moderator: Was möchtest du später werden?",
          "Max: Tierarzt. Deshalb arbeite ich hier, denn ich möchte viel über Tiere lernen. Am liebsten würde ich später in einer großen Tierklinik arbeiten.",
          "Moderator: Dann viel Glück!",
        ].join("\n"),
        items: [
          item(16, "Max arbeitet in seinen Ferien im Tierpark.", tf, "R"),
          item(17, "Er arbeitet am Wochenende im Tierpark.", tf, "F"),
          item(18, "Für seine Arbeit bekommt er Geld.", tf, "F"),
          item(19, "Max möchte später Tierarzt werden.", tf, "R"),
          item(20, "Max möchte am liebsten in einer kleinen Praxis arbeiten.", tf, "F"),
        ],
      },
    ],
  },
  reading: {
    instruction: "Dieser Test hat vier Teile. Sie lesen einen Artikel, Informationen, eine E-Mail und Anzeigen. Zu jedem Text gibt es Aufgaben. Kreuzen Sie die richtige Lösung an.",
    parts: [
      {
        id: "a2-t5-r1",
        instruction: "Teil 1: Lesen Sie den Artikel und die Aufgaben 1 bis 5. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Das Reparatur-Café in Bielefeld",
          "Das Reparatur-Café ist ein Treffpunkt, an dem Menschen kaputte Dinge mitbringen können. Jeden zweiten Samstag im Monat öffnet das Café von 10 bis 14 Uhr. Sechs Freiwillige helfen beim Reparieren von Toastern, Fahrrädern, Computern und Kleidung. Die Besucher zahlen nichts für die Hilfe, sie können aber eine Spende geben. Mit dem Geld werden Werkzeug und Ersatzteile gekauft. Kaffee und Kuchen gibt es kostenlos.",
          "Damit genug Zeit zum Reparieren bleibt, sollen die Besucher höchstens ein Gerät mitbringen und bis 12 Uhr kommen. Frau Lindner, eine der Gründerinnen, sagt: „Wir reparieren nicht nur Dinge, wir bringen den Menschen auch bei, wie sie selbst etwas reparieren können.“",
        ].join("\n"),
        items: [
          item(1, "Wann ist das Reparatur-Café geöffnet?", abc("Jeden Samstag von 10 bis 14 Uhr", "Jeden zweiten Samstag im Monat", "Jeden Sonntagnachmittag"), "b"),
          item(2, "Was kostet die Hilfe im Reparatur-Café?", abc("Nichts, man kann aber spenden", "Zehn Euro pro Gerät", "Fünf Euro für Kaffee und Kuchen"), "a"),
          item(3, "Wie viele Geräte darf man mitbringen?", abc("Höchstens eines", "Höchstens drei", "So viele man möchte"), "a"),
          item(4, "Bis wann sollten die Besucher kommen?", abc("Bis 10 Uhr", "Bis 12 Uhr", "Bis 14 Uhr"), "b"),
          item(5, "Was sagt Frau Lindner?", abc("Die Menschen lernen, Dinge selbst zu reparieren.", "Das Café braucht mehr Werkzeug.", "Die Freiwilligen arbeiten nur mit Computern."), "a"),
        ],
      },
      {
        id: "a2-t5-r2",
        instruction: "Teil 2: Lesen Sie die Informationen und die Aufgaben 6 bis 10. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Kletterpark Waldhoch – Informationen für Besucher",
          "Öffnungszeiten: April bis Oktober täglich von 10 bis 18 Uhr. Letzter Einlass ist um 16 Uhr. Bei Gewitter bleibt der Park geschlossen.",
          "Preise: Erwachsene 18 Euro, Jugendliche von 12 bis 17 Jahren 12 Euro, Kinder unter 6 Jahren frei. Gruppen ab 10 Personen erhalten 20 Prozent Rabatt.",
          "Sicherheit: Jeder Besucher bekommt eine Schutzkappe und eine Gebrauchsanweisung. Kinder unter 10 Jahren dürfen nur in Begleitung eines Erwachsenen klettern. Festes Schuhwerk ist Pflicht, Sandalen sind nicht erlaubt.",
          "Im Park gibt es einen Picknickplatz. Speisen und Getränke können mitgebracht werden. Hunde sind im Kletterbereich nicht erlaubt, auf dem Rundweg an der Terrasse aber willkommen.",
        ].join("\n"),
        items: [
          item(6, "Bis wann kann man den Park betreten?", abc("Um 10 Uhr", "Um 18 Uhr", "Um 16 Uhr"), "c"),
          item(7, "Was kostet der Eintritt für einen 14-Jährigen?", abc("12 Euro", "Nichts", "18 Euro"), "a"),
          item(8, "Was ist beim Klettern nicht erlaubt?", abc("Sandalen", "Festes Schuhwerk", "Eine Schutzkappe"), "a"),
          item(9, "Was brauchen Kinder unter 10 Jahren zum Klettern?", abc("Sie dürfen gar nicht klettern.", "Ein Erwachsener muss sie begleiten.", "Sie brauchen einen Gruppenrabatt."), "b"),
          item(10, "Wo sind Hunde erlaubt?", abc("Im Kletterbereich", "Nirgends im Park", "Auf dem Rundweg an der Terrasse"), "c"),
        ],
      },
      {
        id: "a2-t5-r3",
        instruction: "Teil 3: Lesen Sie die E-Mail und die Aufgaben 11 bis 15. Kreuzen Sie an: a, b oder c.",
        passage: [
          "Liebe Selina,",
          "ich habe eine tolle Nachricht: Ab September arbeite ich in einer Buchhandlung in Heidelberg. Deshalb ziehe ich nächsten Monat um. Die Wohnung, die ich gefunden habe, ist klein, aber sie hat einen Balkon mit Blick auf den Fluss. Am Samstag, den 12. Oktober, mache ich eine kleine Einweihungsparty bei mir. Wir fangen um 18 Uhr an und grillen im Garten. Kannst du kommen? Meine Schwester holt dich vom Bahnhof ab, wenn du mit dem Zug kommst. Sag mir bitte bis zum 5. Oktober Bescheid, damit ich genug Essen einkaufen kann. Ich freue mich sehr auf dich!",
          "Liebe Grüße",
          "Amelie",
        ].join("\n"),
        items: [
          item(11, "Warum schreibt Amelie?", abc("Sie lädt Selina zu einer Party ein.", "Sie sucht eine Wohnung in Heidelberg.", "Sie möchte ihren Job kündigen."), "a"),
          item(12, "Wo wird Amelie ab September arbeiten?", abc("In einem Café", "In einer Buchhandlung", "Im Garten"), "b"),
          item(13, "Was ist besonders an der neuen Wohnung?", abc("Sie hat einen Balkon mit Blick auf den Fluss.", "Sie ist sehr groß.", "Sie liegt direkt am Bahnhof."), "a"),
          item(14, "Wann findet die Party statt?", abc("Am 5. Oktober", "Am 12. Oktober um 18 Uhr", "Im September"), "b"),
          item(15, "Warum soll Selina bis zum 5. Oktober schreiben?", abc("Damit Amelie genug Essen kaufen kann", "Weil die Züge schnell ausverkauft sind", "Weil Amelies Schwester Geburtstag hat"), "a"),
        ],
      },
      {
        id: "a2-t5-r4",
        instruction: "Teil 4: Lesen Sie die Aufgaben 16 bis 20 und die Anzeigen a bis f. Welche Anzeige passt zu welcher Person? Für eine Aufgabe gibt es keine Lösung.",
        passage: [
          "a) Möbelhaus Wohnwelt – gebrauchte Sofas und Tische, Lieferung am selben Tag möglich.",
          "b) Fotoschule Blickfang – Grundkurs Fotografie für Anfänger, Samstag 10–13 Uhr, Kamera kann geliehen werden.",
          "c) Gärtnerei Blütenreich – Pflanzenkurse und Beratung für den Balkon, jeden Freitag.",
          "d) Fahrschule Sicher – Intensivkurse in den Ferien, Theorie und Praxis.",
          "e) Haushaltshilfe Fix – Reinigung und Aufräumen nach dem Umzug, feste Preise.",
          "f) Nähcafé Fadenlauf – Kleidung reparieren und ändern lernen, Dienstagabend, Nähmaschinen vorhanden.",
        ].join("\n"),
        items: [
          item(16, "Bruno ist gerade umgezogen und möchte seine alte Wohnung vor der Übergabe gründlich putzen lassen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "e"),
          item(17, "Emma möchte lernen, ihre Hosen selbst zu kürzen, und besitzt keine Nähmaschine.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "f"),
          item(18, "Tim braucht für seine neue Wohnung ein Sofa und einen Tisch und möchte die Möbel nicht selbst transportieren.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "a"),
          item(19, "Lena möchte an einem Samstagvormittag in einem kurzen Kurs lernen, wie man bessere Fotos macht.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "b"),
          item(20, "Julia möchte in den Sommerferien schnell ihren Führerschein machen.", letters(["Anzeige a", "Anzeige b", "Anzeige c", "Anzeige d", "Anzeige e", "Anzeige f"]), "d"),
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
        prompt: "Sie sind auf dem Weg zu Ihrer Freundin Lisa, aber Ihr Zug hat Verspätung. Schreiben Sie eine SMS an Lisa.",
        points: [
          "Entschuldigen Sie sich für die Verspätung.",
          "Nennen Sie den Grund.",
          "Sagen Sie, wann Sie ungefähr ankommen.",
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
        prompt: "Sie haben eine Anzeige für einen Trommelkurs an der Musikschule gelesen. Schreiben Sie eine E-Mail an die Musikschule.",
        points: [
          "Sagen Sie, warum Sie schreiben.",
          "Fragen Sie nach dem Termin und der Uhrzeit des Kurses.",
          "Fragen Sie, wie viel der Kurs kostet.",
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
            id: "a2-t5-s1", part: 1, title: "Vier Fragen stellen",
            instruction: "Formulieren Sie vier Fragen mit den Stichworten an Ihren Partner.",
            prompt: "Wohnort · Familie · Tagesablauf · Hobbys",
            maxSeconds: 90,
          },
          {
            id: "a2-t5-s2", part: 1, title: "Vier Fragen beantworten",
            instruction: "Beantworten Sie die vier Fragen Ihres Partners.",
            prompt: "Wo wohnen Sie? · Wie viele Personen sind in Ihrer Familie? · Wie sieht Ihr Tagesablauf aus? · Was machen Sie gern in Ihrer Freizeit?",
            partnerText: "Wo wohnen Sie? Wie viele Personen sind in Ihrer Familie? Wie sieht Ihr Tagesablauf aus? Was machen Sie gern in Ihrer Freizeit?",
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
            id: "a2-t5-s3", part: 2, title: "Urlaub und Reisen",
            instruction: "Erzählen Sie über Ihren Urlaub und Ihre Reisepläne. Sprechen Sie etwa drei Minuten.",
            prompt: "Urlaub · Reiseziele · Transportmittel · Pläne für das nächste Jahr",
            maxSeconds: 180,
          },
          {
            id: "a2-t5-s4", part: 2, title: "Zusatzfragen",
            instruction: "Beantworten Sie die Fragen.",
            prompt: "Wohin fahren Sie am liebsten in den Urlaub? Was möchten Sie im nächsten Jahr lernen?",
            partnerText: "Wohin fahren Sie am liebsten in den Urlaub? Und was möchten Sie im nächsten Jahr lernen?",
            maxSeconds: 45,
          },
        ],
      },
      {
        part: 3,
        title: "Teil 3 · Gemeinsam planen",
        instruction: "Planen Sie mit Ihrem Partner einen Kinoabend für Ihren Deutschkurs. Fragen Sie, machen Sie Vorschläge und reagieren Sie.",
        turns: [
          {
            id: "a2-t5-s5", part: 3, title: "Vorschlag machen",
            instruction: "Ihr Partner beginnt. Reagieren Sie und machen Sie einen Vorschlag.",
            prompt: "Tag: Donnerstag oder Freitag ab 19 Uhr · Film: Komödie oder Abenteuerfilm. Karten: im Internet oder an der Kasse. Treffpunkt: vor dem Kino oder am Bahnhof. Kosten: höchstens 12 Euro pro Person.",
            partnerText: "Ich habe nur am Donnerstag- oder Freitagabend Zeit. Wann wollen wir ins Kino gehen? Und welchen Film möchten Sie sehen?",
            maxSeconds: 90,
          },
          {
            id: "a2-t5-s6", part: 3, title: "Gemeinsam entscheiden",
            instruction: "Reagieren Sie auf den Vorschlag Ihres Partners und klären Sie die Details.",
            prompt: "Uhrzeit · Treffpunkt · Karten kaufen · Wer bezahlt was?",
            partnerText: "Gute Idee. Ich kann erst um 19 Uhr. Treffen wir uns direkt vor dem Kino? Sollen wir die Karten vorher online kaufen?",
            maxSeconds: 90,
          },
        ],
      },
    ],
  },
};
