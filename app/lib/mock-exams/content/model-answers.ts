/**
 * Server-only example answers. The service returns them only after the matching
 * section is submitted. They are original examples, not official solutions.
 */
export type ExamModelAnswers = { writing: Record<string, string>; speaking: Record<string, string> };

const MODEL_ANSWERS: Record<string, ExamModelAnswers> = {
  "a1-test-1": {
    writing: {
      message: "Liebe Anna,\nvielen Dank für die Einladung zum Abendessen. Ich komme sehr gern! Was soll ich mitbringen? Vielleicht einen Salat oder einen Kuchen?\nIch freue mich auf den Abend.\nLiebe Grüße\nRohan",
    },
    speaking: {
      "a1-t1-s1": "Guten Tag, ich heiße Rohan Kumar. Ich bin 32 Jahre alt und wohne in Essen. Ich spreche Hindi, Englisch und ein bisschen Deutsch. Ich bin Programmierer von Beruf. Mein Hobby ist Kochen.",
      "a1-t1-s2": "Der Name ist Hoffmann: H – O – F – F – M – A – N – N. Die Nummer ist null eins sieben drei, fünf acht zwei neun eins vier.",
      "a1-t1-s3": "Was essen Sie gern? Und was trinken Sie gern zum Mittagessen?",
      "a1-t1-s4": "Ich trinke gern Tee mit Milch. Zum Frühstück esse ich gern Brot mit Käse und einen Apfel.",
      "a1-t1-s5": "Was machen Sie am Wochenende? Besuchen Sie oft Freunde?",
      "a1-t1-s6": "Am Wochenende treffe ich Freunde und wir spielen Fußball. Am Samstag stehe ich um neun Uhr auf.",
      "a1-t1-s7": "Entschuldigung, ich möchte bitte zahlen. Können Sie mir die Rechnung bringen?",
      "a1-t1-s8": "Ja, natürlich. Ich schließe das Fenster sofort.",
    },
  },
  "a1-test-2": {
    writing: {
      message: "Lieber Markus,\nich habe endlich eine neue Wohnung! Am Samstag ziehe ich um. Kannst du mir beim Umzug helfen? Danach können wir zusammen Pizza essen.\nIch freue mich auf deine Antwort.\nViele Grüße\nElena",
    },
    speaking: {
      "a1-t2-s1": "Hallo, mein Name ist Elena Petrov. Ich bin 38 Jahre alt. Ich komme aus Bulgarien und wohne jetzt in Hannover. Ich spreche Bulgarisch, Russisch und Deutsch. Ich arbeite als Köchin. In meiner Freizeit tanze ich gern.",
      "a1-t2-s2": "Der Name ist Neumann: N – E – U – M – A – N – N. Die Nummer ist null eins fünf sieben, vier sechs acht zwei eins drei.",
      "a1-t2-s3": "Wo wohnen Sie? Ist Ihre Wohnung groß oder klein?",
      "a1-t2-s4": "Ich wohne in Hannover, nicht weit vom Bahnhof. Meine Wohnung hat zwei Zimmer, eine Küche und ein Bad.",
      "a1-t2-s5": "Wohin reisen Sie gern im Urlaub? Und mit wem fahren Sie?",
      "a1-t2-s6": "Ich fahre gern ans Meer. Meistens reise ich mit meiner Familie.",
      "a1-t2-s7": "Entschuldigung, können Sie bitte ein Foto von mir machen?",
      "a1-t2-s8": "Oh, Entschuldigung! Ich mache den Fernseher sofort leiser.",
    },
  },
  "a1-test-3": {
    writing: {
      message: "Liebe Julia,\nich habe eine neue Arbeit in Hamburg! Die Stadt ist sehr schön. Besuchst du mich am Wochenende? Ich suche noch eine Wohnung und schlafe jetzt bei meinem Bruder.\nLiebe Grüße\nMiguel",
    },
    speaking: {
      "a1-t3-s1": "Guten Tag, ich bin Miguel Santos. Ich bin 35 Jahre alt und komme aus Portugal. Ich wohne in Bremen. Ich spreche Portugiesisch, Spanisch und Deutsch. Ich bin Busfahrer. Mein Hobby ist Fotografieren.",
      "a1-t3-s2": "Der Name ist Albrecht: A – L – B – R – E – C – H – T. Die Nummer ist null eins sieben acht, sechs zwei eins fünf vier neun.",
      "a1-t3-s3": "Wo kaufen Sie gern ein? Und was kaufen Sie dort?",
      "a1-t3-s4": "Ich kaufe gern auf dem Markt ein. Dort kaufe ich Obst, Gemüse und Käse.",
      "a1-t3-s5": "Was machen Sie in Ihrer Freizeit? Welchen Sport mögen Sie?",
      "a1-t3-s6": "In meiner Freizeit höre ich Musik und lese. Ich mag Schwimmen. Ich gehe jeden Dienstag ins Schwimmbad.",
      "a1-t3-s7": "Entschuldigung, mein Kugelschreiber ist leer. Kannst du mir bitte einen Stift geben?",
      "a1-t3-s8": "Ja, gern. Möchtest du Wasser mit oder ohne Kohlensäure?",
    },
  },
  "a1-test-4": {
    writing: {
      message: "Lieber Markus,\nam Samstag möchte ich einen Ausflug machen. Fahren wir zusammen an den See? Wann und wo treffen wir uns? Ich bringe Brötchen, Obst und Getränke mit.\nBis bald und viele Grüße\nElena",
    },
    speaking: {
      "a1-t4-s1": "Hallo, ich heiße Elena. Ich bin 38 Jahre alt und wohne in Köln. Ich bin verheiratet und habe zwei Kinder. Ich arbeite als Lehrerin. In meiner Freizeit fahre ich gern Fahrrad.",
      "a1-t4-s2": "Der Name ist Nowak: N – O – W – A – K. Die Nummer ist null eins fünf eins, sieben drei vier zwei null acht sechs.",
      "a1-t4-s3": "Wohin reisen Sie gern? Fahren Sie lieber mit dem Zug oder mit dem Auto?",
      "a1-t4-s4": "Ich reise gern nach Italien. Ich mache meistens im August Urlaub.",
      "a1-t4-s5": "Wie wohnen Sie? Haben Sie eine Wohnung oder ein Haus?",
      "a1-t4-s6": "Ich wohne mit meiner Familie in einer Wohnung im zweiten Stock. Wir haben keinen Garten, aber einen kleinen Balkon.",
      "a1-t4-s7": "Entschuldigung, ich möchte bitte ein Glas Wasser.",
      "a1-t4-s8": "Ja, natürlich. Ich schalte das Licht sofort an.",
    },
  },
  "a1-test-5": {
    writing: {
      message: "Sehr geehrte Damen und Herren,\nich möchte im Juli einen Deutschkurs in Berlin machen. Wie viel kostet der Kurs? Und wo kann ich in Berlin wohnen?\nVielen Dank für Ihre Hilfe.\nMit freundlichen Grüßen\nDeniz Yilmaz",
    },
    speaking: {
      "a1-t5-s1": "Guten Tag, mein Name ist Deniz Yilmaz. Ich bin 27 Jahre alt und wohne in Hannover. Meine Eltern leben in der Türkei, und ich habe eine Schwester. Ich bin Student. Mein Lieblingsessen ist Pizza.",
      "a1-t5-s2": "Der Name ist Brückner: B – R – Ü – C – K – N – E – R. Die Nummer ist null eins sechs zwei, acht vier fünf null sieben drei neun.",
      "a1-t5-s3": "Was machen Sie in Ihrer Freizeit? Lesen Sie gern?",
      "a1-t5-s4": "In meiner Freizeit koche ich gern und treffe Freunde. Ja, ich spiele am Mittwoch Basketball.",
      "a1-t5-s5": "Haben Sie Geschwister? Und wo wohnt Ihre Familie?",
      "a1-t5-s6": "Ja, ich habe einen Bruder und eine Schwester. Meine Familie wohnt in Izmir.",
      "a1-t5-s7": "Entschuldigung, kann ich diese Jacke bitte anprobieren?",
      "a1-t5-s8": "Ja, gern. Mir ist auch kalt. Ich schließe das Fenster.",
    },
  },
  "a2-test-1": {
    writing: {
      sms: "Hallo Jana, es tut mir leid, ich komme heute später. Mein Bus hatte Verspätung. Können wir uns um 19 Uhr vor dem Café treffen? Bis gleich!",
      email: "Liebe Frau Berger,\nvielen Dank für die Einladung zum Kursabend. Ich habe mich sehr gefreut und komme gern. Können Sie mir bitte noch sagen, wo wir uns treffen und wann der Abend beginnt?\nViele Grüße\nAmir Haddad",
    },
    speaking: {
      "a2-t1-s1": "Wo wohnen Sie? Arbeiten Sie oder studieren Sie? Was machen Sie gern in Ihrer Freizeit? Welche Sprachen sprechen Sie?",
      "a2-t1-s2": "Ich wohne seit zwei Jahren in Dortmund. Ich arbeite als Krankenpfleger in einem Krankenhaus. In meiner Freizeit gehe ich joggen oder treffe Freunde. Ich spreche Arabisch, Englisch und Deutsch.",
      "a2-t1-s3": "Ich möchte über meinen Alltag erzählen. Ich arbeite als Krankenpfleger. Meistens stehe ich um fünf Uhr auf, weil meine Arbeit schon um sechs Uhr beginnt. Zuerst trinke ich einen Kaffee, dann fahre ich mit dem Fahrrad ins Krankenhaus. Um 14 Uhr habe ich Feierabend. Danach esse ich etwas und schlafe eine halbe Stunde. Am Dienstag und am Donnerstag besuche ich abends einen Deutschkurs. In meiner Freizeit gehe ich gern joggen. Letztes Wochenende habe ich mit Freunden gekocht. Das hat viel Spaß gemacht. In der Zukunft möchte ich die B1-Prüfung machen, damit ich in meinem Beruf mehr Möglichkeiten habe. Außerdem möchte ich eine größere Wohnung finden.",
      "a2-t1-s4": "Nach der Arbeit gehe ich am liebsten im Park spazieren, weil ich mich dort gut erholen kann. In den nächsten Jahren möchte ich besser Deutsch sprechen und eine Weiterbildung machen.",
      "a2-t1-s5": "Ab 10 Uhr passt mir auch gut. Ich schlage vor, dass wir am Samstag an den See fahren. Mit dem Zug kostet das nicht mehr als 20 Euro pro Person. Wir können dort ein Picknick machen. Was meinen Sie?",
      "a2-t1-s6": "Kein Problem, ich kaufe morgen Brot, Käse und Obst. Können Sie bitte Getränke mitbringen? Die Fahrkarten kaufe ich online. Treffen wir uns um Viertel nach zehn am Bahnhof, direkt vor dem Eingang?",
    },
  },
  "a2-test-2": {
    writing: {
      sms: "Liebe Frau Roth, leider kann ich heute Abend nicht zum Sportkurs kommen, weil ich krank bin. Entschuldigung! Kann ich den Kurs nächste Woche nachholen? Viele Grüße, Samira",
      email: "Lieber Herr Wagner,\nvielen Dank für Ihr Angebot! Der Umzug ist am Samstag ab 10 Uhr. Ich brauche Hilfe, weil meine Möbel sehr schwer sind. Haben Sie vielleicht ein Auto? Das wäre toll.\nViele Grüße\nSamira Nouri",
    },
    speaking: {
      "a2-t2-s1": "Wie groß ist Ihre Wohnung? Was arbeiten Sie oder was studieren Sie? Haben Sie eine große Familie? Welche Hobbys haben Sie?",
      "a2-t2-s2": "Meine Wohnung ist 48 Quadratmeter groß und hat zwei Zimmer. Ich studiere Informatik im dritten Semester. In meiner Familie sind wir fünf Personen: meine Eltern, meine zwei Brüder und ich. Meine Hobbys sind Malen und Tennis.",
      "a2-t2-s3": "Ich erzähle über meine Freizeit. Unter der Woche habe ich wenig Zeit, weil ich studiere und am Abend in einem Café arbeite. Deshalb freue ich mich immer auf das Wochenende. Am Samstag schlafe ich lange und frühstücke gemütlich. Danach gehe ich auf den Markt. Mein liebstes Hobby ist Malen. Ich male oft Bilder von der Stadt. Außerdem spiele ich Tennis mit einer Freundin. Letzten Sonntag sind wir zusammen ins Museum gegangen, denn der Eintritt war frei. Die Bilder haben mir sehr gut gefallen. Nächste Woche habe ich viele Pläne: Am Mittwoch gehe ich ins Kino, und am Freitag besucht mich mein Bruder. Wir wollen zusammen kochen.",
      "a2-t2-s4": "Am Wochenende gehe ich am liebsten auf den Tennisplatz, weil ich in der Woche viel sitze. In meinem nächsten Urlaub möchte ich nach Österreich fahren und in den Bergen wandern.",
      "a2-t2-s5": "Das ist eine schöne Idee! Am Freitag muss ich bis 18 Uhr arbeiten, aber am Samstag habe ich den ganzen Tag Zeit. Ich schlage vor, dass wir bei mir in der Wohnung feiern. Jeder bringt etwas zu essen mit, dann wird es nicht teuer. Passt Ihnen Samstag um 17 Uhr?",
      "a2-t2-s6": "Wir müssen nicht alles selbst kochen. Ich mache eine große Suppe, und die Nachbarn bringen Salat und Kuchen mit. Können Sie sich um die Getränke kümmern? Ich schreibe heute noch die Einladungen und hänge sie im Treppenhaus auf.",
    },
  },
  "a2-test-3": {
    writing: {
      sms: "Guten Tag, ich habe morgen, am Dienstag, um 9 Uhr einen Termin. Leider kann ich nicht kommen, weil ich arbeiten muss. Kann ich bitte einen neuen Termin bekommen? Luis Moreno",
      email: "Liebe Maria,\nvielen Dank für die Einladung! Leider kann ich am Samstag nicht kommen, weil meine Eltern mich besuchen. Das tut mir sehr leid. Wollen wir am Mittwoch zusammen Kaffee trinken? Ich lade dich ein.\nLiebe Grüße\nLuis",
    },
    speaking: {
      "a2-t3-s1": "Wie heißen Sie und wie alt sind Sie? In welcher Stadt wohnen Sie? Was sind Sie von Beruf? Was machen Sie gern in Ihrer Freizeit?",
      "a2-t3-s2": "Ich heiße Luis Moreno und bin 29 Jahre alt. Ich wohne in Leipzig, in der Nähe vom Zentrum. Ich arbeite als Koch in einem Hotel. Meine Hobbys sind Gitarre spielen und Wandern.",
      "a2-t3-s3": "Ich möchte von meinem letzten Urlaub erzählen. Im Sommer bin ich mit zwei Freunden an die Ostsee gefahren. Wir sind mit dem Zug gefahren, weil das billiger war als mit dem Auto. Die Fahrt hat ungefähr vier Stunden gedauert. Wir haben in einer kleinen Ferienwohnung gewohnt, nur fünf Minuten vom Strand entfernt. Jeden Morgen sind wir im Meer geschwommen, obwohl das Wasser ziemlich kalt war. Am Nachmittag haben wir Fahrräder geliehen und kleine Dörfer besucht. Besonders schön war ein Abend am Strand: Ich habe Gitarre gespielt und alle haben gesungen. Einmal hat es den ganzen Tag geregnet, aber dann haben wir Karten gespielt. Nächstes Jahr möchte ich wieder dorthin fahren.",
      "a2-t3-s4": "Am liebsten fahre ich ans Meer, weil ich gern schwimme. Ich nehme immer meine Gitarre, ein gutes Buch und eine Regenjacke mit.",
      "a2-t3-s5": "Am Samstagabend habe ich Zeit, am Sonntag nur nachmittags. Ich schlage vor, dass wir am Samstag um 19 Uhr in einem Café feiern. Wenn wir höchstens 12 Gäste einladen, kostet es nur etwa 10 Euro pro Person. Wie finden Sie das?",
      "a2-t3-s6": "Wir können Anna ein Fotobuch schenken, dann vergisst sie uns nicht. Jeder gibt zwei Euro dafür. Ich bestelle den Kuchen im Café. Können Sie bitte die Fotos sammeln? Wir treffen uns am besten schon um halb sieben, damit wir alles vorbereiten können.",
    },
  },
  "a2-test-4": {
    writing: {
      sms: "Liebe Miriam, es tut mir leid, ich kann heute nicht zum Abendessen kommen. Meine Tochter hat Fieber. Hast du am Freitag um 19 Uhr Zeit? Liebe Grüße, Olga",
      email: "Sehr geehrte Damen und Herren,\nich habe Ihre Anzeige gelesen und interessiere mich für den Fotokurs. Wann findet er statt? Was kostet der Kurs und was muss ich mitbringen?\nMit freundlichen Grüßen\nOlga Marin",
    },
    speaking: {
      "a2-t4-s1": "Haben Sie Kinder oder Geschwister? Wohnen Sie in einer Wohnung oder in einem Haus? Was sind Sie von Beruf? Reisen Sie gern?",
      "a2-t4-s2": "Meine Familie ist klein: mein Mann, unsere Tochter und ich. Wir wohnen in einer Dreizimmerwohnung mit Balkon. Ich arbeite als Verkäuferin in einer Buchhandlung. Ich reise gern nach Spanien, weil es dort warm ist.",
      "a2-t4-s3": "Ich erzähle über meine Freizeit und meine Pläne. Mein größtes Hobby ist Fotografieren. Ich mache gern Bilder von Menschen und von der Natur. Am Wochenende treffe ich oft meine Freundin Ina. Wir kennen uns seit zehn Jahren. Meistens trinken wir Kaffee oder gehen auf den Flohmarkt. Sport ist mir auch wichtig. Jeden Montag gehe ich zum Yoga, weil ich bei der Arbeit viel stehe. Im letzten Monat habe ich auch einen Schwimmkurs angefangen. Das ist anstrengend, aber es macht Spaß. Im Frühling möchte ich mit meiner Familie nach Spanien reisen. Wir wollen Valencia besuchen und dort eine Woche bleiben. Ich habe schon ein Hotel gefunden, aber die Flüge müssen wir noch buchen. Ich nehme natürlich meine Kamera mit.",
      "a2-t4-s4": "Am Sonntag frühstücke ich gern lange mit meiner Familie. Danach gehen wir oft spazieren. Im nächsten Urlaub möchte ich nach Valencia fahren, weil ich das Meer und das Essen dort liebe.",
      "a2-t4-s5": "Das passt gut, ich habe am Sonntag von 12 bis 18 Uhr Zeit. Ich schlage vor, dass wir uns um halb eins im Stadtpark treffen und dort ein Picknick machen. Jeder bringt etwas zu essen mit, dann kostet es nicht mehr als 10 Euro. Sind Sie einverstanden?",
      "a2-t4-s6": "Ich mache einen Nudelsalat und bringe eine große Decke mit. Können Sie Getränke und Brot kaufen? Wir treffen uns um halb eins am Haupteingang vom Park. Wenn es regnet, können wir zu mir gehen.",
    },
  },
  "a2-test-5": {
    writing: {
      sms: "Hallo Lisa, entschuldige bitte, ich komme später. Mein Zug hat Verspätung, weil es ein technisches Problem gibt. Ich bin ungefähr um halb acht bei dir. Bis später!",
      email: "Sehr geehrte Damen und Herren,\nich habe Ihre Anzeige gelesen und möchte gern trommeln lernen. An welchem Tag und um wie viel Uhr findet der Kurs statt? Wie viel kostet er im Monat?\nMit freundlichen Grüßen\nDavid Osei",
    },
    speaking: {
      "a2-t5-s1": "Wo wohnen Sie? Haben Sie eine große Familie? Wann stehen Sie normalerweise auf? Welche Hobbys haben Sie?",
      "a2-t5-s2": "Ich wohne in Mainz. In meiner Familie sind wir vier Personen. Ich stehe um halb sieben auf, arbeite von acht bis 16 Uhr und koche am Abend. In meiner Freizeit mache ich gern Musik und spiele Fußball.",
      "a2-t5-s3": "Ich spreche über Urlaub und Reisen. Normalerweise habe ich im Sommer drei Wochen Urlaub. Letztes Jahr bin ich nach Ghana geflogen und habe meine Großeltern besucht. Der Flug war lang, aber ich habe mich sehr gefreut, weil ich sie nur selten sehe. In Deutschland reise ich am liebsten mit dem Zug. Das ist bequem, und ich kann unterwegs lesen. Mit dem Auto fahre ich nicht gern, denn auf der Autobahn gibt es oft Stau. Mein liebstes Reiseziel in Deutschland ist Hamburg. Der Hafen gefällt mir besonders gut. Im nächsten Jahr möchte ich mit meinem Bruder in die Schweiz fahren. Wir wollen wandern und in kleinen Hotels schlafen. Dafür spare ich jeden Monat ein bisschen Geld.",
      "a2-t5-s4": "Ich fahre am liebsten nach Hamburg, weil mir der Hafen so gut gefällt. Im nächsten Jahr möchte ich trommeln lernen und mein Deutsch verbessern.",
      "a2-t5-s5": "Mir passt der Freitag besser, weil ich am Samstag nicht arbeiten muss. Ich möchte gern eine Komödie sehen. Wollen wir die Vorstellung um 20 Uhr nehmen? Die Karten dürfen aber nicht mehr als 12 Euro kosten.",
      "a2-t5-s6": "Ja, wir treffen uns um 19 Uhr direkt vor dem Kino. Am besten kaufe ich die Karten heute online, weil es am Freitag oft voll ist. Sie können mir das Geld dann im Kino geben. Und die Getränke bezahlt jeder selbst, einverstanden?",
    },
  },
};

export function getExamModelAnswers(examId: string): ExamModelAnswers {
  return MODEL_ANSWERS[examId] ?? { writing: {}, speaking: {} };
}
