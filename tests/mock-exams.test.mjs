import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { providerTransport } from "./helpers/provider-transport.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

function sqliteAdapter(sqlite) {
  return {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            async first(column) {
              const row = sqlite.prepare(sql).get(...params);
              if (row === undefined) return null;
              return column === undefined ? row : (row[column] ?? null);
            },
            async all() { return { success: true, results: sqlite.prepare(sql).all(...params) }; },
            async run() { return { success: true, meta: { changes: Number(sqlite.prepare(sql).run(...params).changes) } }; },
          };
        },
      };
    },
  };
}

function examServer({ ai = false } = {}) {
  return createServer({
    root, configFile: false, appType: "custom", resolve: { alias: { "@": root } },
    server: { middlewareMode: true, ws: false, watch: null },
    plugins: [
      providerTransport,
      {
        name: "exam-fixtures", enforce: "pre",
        resolveId(id) { if (id.startsWith("exam-test:")) return `\0${id}`; },
        load(id) {
          if (id === "\0exam-test:db") return "export const getD1 = async () => globalThis.__examDb;";
          if (id === "\0exam-test:auth") return "export const getAuthenticatedUser = async r => r.headers.get('x-test-user') ? { id: r.headers.get('x-test-user') } : null;";
        },
        transform(code, id) {
          if (ai && id.endsWith("/app/lib/feature-availability.ts")) {
            const on = code.replace(/(EXAM_AI_ENABLED[^=]*= )false/, "$1true");
            assert.notEqual(on, code, "exam AI ships switched off");
            return on;
          }
          if (id.endsWith("/app/api/exams/attempts/route.ts") || id.endsWith("/app/api/exams/attempts/[attemptId]/route.ts")) {
            return code.replaceAll('"@/db"', '"exam-test:db"').replaceAll('"@/app/lib/supabase-auth"', '"exam-test:auth"');
          }
        },
      },
    ],
  });
}

test("ten complete mock exams have official structure, original audio, unique ids and valid keys", async () => {
  const vite = await createServer({ root, configFile: false, appType: "custom", resolve: { alias: { "@": root } }, server: { middlewareMode: true, ws: false, watch: null } });
  try {
    const registry = await vite.ssrLoadModule("/app/lib/mock-exams/registry.ts");
    const summaries = registry.listExamSummaries();
    assert.equal(summaries.length, 10);
    for (const level of ["A1", "A2"]) {
      assert.equal(summaries.filter((summary) => summary.level === level).length, 5);
    }
    const allItemIds = new Set();
    const allTurnIds = new Set();
    const allAudio = new Set();
    for (const summary of summaries) {
      const definition = registry.getExamDefinition(summary.id);
      assert.ok(definition, summary.id);
      if (definition.level === "A1") {
        assert.equal(definition.writtenMinutes, 65);
        assert.equal(definition.speakingMinutes, 15);
        assert.deepEqual(definition.writtenOrder, ["listening", "reading", "writing"]);
        assert.deepEqual(definition.sectionMinutes, { listening: 20, reading: 25, writing: 20 });
        assert.deepEqual(definition.listening.parts.map((part) => part.items.length), [6, 4, 5]);
        assert.deepEqual(definition.listening.parts.map((part) => part.playLimit), [2, 1, 2]);
        assert.deepEqual(definition.reading.parts.map((part) => part.items.length), [5, 5, 5]);
        assert.deepEqual(definition.writing.parts.map((part) => part.kind), ["form", "text"]);
        const form = definition.writing.parts[0];
        assert.equal(form.kind, "form"); assert.equal(form.fields.length, 5);
        const message = definition.writing.parts[1];
        assert.equal(message.kind, "text"); assert.equal(message.points.length, 3);
        assert.equal(definition.speaking.parts.flatMap((part) => part.turns).length, 8);
      } else {
        assert.equal(definition.writtenMinutes, 90);
        assert.equal(definition.speakingMinutes, 15);
        assert.deepEqual(definition.writtenOrder, ["reading", "listening", "writing"]);
        assert.deepEqual(definition.sectionMinutes, { reading: 30, listening: 30, writing: 30 });
        assert.deepEqual(definition.listening.parts.map((part) => part.items.length), [5, 5, 5, 5]);
        assert.deepEqual(definition.listening.parts.map((part) => part.playLimit), [2, 1, 1, 2]);
        assert.deepEqual(definition.reading.parts.map((part) => part.items.length), [5, 5, 5, 5]);
        assert.deepEqual(definition.writing.parts.map((part) => part.id), ["sms", "email"]);
        for (const part of definition.writing.parts) {
          assert.equal(part.kind, "text"); assert.equal(part.points.length, 3);
        }
        assert.equal(definition.writing.parts[0].minWords, 10);
        assert.equal(definition.writing.parts[1].minWords, 15);
        assert.equal(definition.speaking.parts.flatMap((part) => part.turns).length, 6);
      }
      for (const section of ["listening", "reading"]) {
        const sectionItemIds = new Set();
        for (const part of definition[section].parts) {
          assert.ok(part.items.length > 0);
          for (const item of part.items) {
            assert.ok(!sectionItemIds.has(item.id), `duplicate ${section} item id ${item.id}`);
            sectionItemIds.add(item.id);
            const globalId = `${definition.id}:${section}:${item.id}`;
            assert.ok(!allItemIds.has(globalId), `duplicate item id ${globalId}`);
            allItemIds.add(globalId);
            assert.ok(item.options.some((option) => option.id === item.correct), `answer key for ${item.id}`);
            assert.equal(new Set(item.options.map((option) => option.id)).size, item.options.length);
          }
        }
      }
      for (const part of definition.listening.parts) {
        assert.ok(part.transcript.trim().length > 20, `${part.id} transcript`);
        assert.ok(part.audioSrc?.startsWith(`/audio/exams/${definition.id}/`), `${part.id} audio path`);
        assert.ok(!allAudio.has(part.audioSrc), `duplicate audio path ${part.audioSrc}`);
        allAudio.add(part.audioSrc);
        const file = `${root}/public${part.audioSrc}`;
        assert.ok(existsSync(file), `missing audio ${part.audioSrc}`);
        assert.ok(statSync(file).size > 2_000, `tiny audio ${part.audioSrc}`);
      }
      for (const part of definition.speaking.parts) {
        for (const turn of part.turns) {
          assert.ok(!allTurnIds.has(turn.id), `duplicate turn id ${turn.id}`);
          allTurnIds.add(turn.id);
          assert.ok(turn.maxSeconds > 0);
        }
      }
    }
    assert.equal(allAudio.size, 35);
    const { normalizeFieldAnswer, scoreObjective, normalizeA1WritingBand, normalizeA2WritingBand, buildScoreSummary, writingRaw, a1WrittenPass, scoreA1 } = await vite.ssrLoadModule("/app/lib/mock-exams/scoring.ts");
    assert.equal(a1WrittenPass(21), true, "21 raw A1 written points round to 35 weighted points");
    assert.equal(a1WrittenPass(20.5), false, "20.5 raw A1 written points round to 34 weighted points");
    assert.equal(scoreA1({ listening: 15, reading: 15, writing: 5.5, speaking: 15 }).totalPoints, 84);
    assert.equal(scoreA1({ listening: 7, reading: 7, writing: 7 }).writtenPass, true);
    assert.equal(scoreA1({ listening: 7, reading: 7, writing: 6.5 }).writtenPass, false);
    const pendingA1 = scoreA1({ listening: 15, reading: 15, writing: 0, speaking: 15, writingPending: true });
    assert.equal(pendingA1.speakingPoints, 25);
    assert.equal(pendingA1.totalPoints, undefined);
    assert.equal(pendingA1.pass, undefined);
    assert.equal(normalizeFieldAnswer("  Bergstraße 18. "), normalizeFieldAnswer("bergstraße 18"));
    const a1 = registry.getExamDefinition("a1-test-1");
    const listening = scoreObjective(a1.listening.parts.flatMap((part) => part.items), Object.fromEntries(a1.listening.parts.flatMap((part) => part.items).map((item) => [item.id, item.correct])));
    assert.equal(listening.raw, 15);
    const a1Band = normalizeA1WritingBand("message", {
      contentPoints: [{ band: 3, evidence: "a", feedback: "b" }, { band: 1.5, evidence: "a", feedback: "b" }, { band: 0, evidence: "a", feedback: "b" }],
      communicativeDesign: { band: 1, feedback: "good" }, feedback: "ok", corrections: [], correctedText: "Hallo",
    }, "Liebe Anna, vielen Dank für die Einladung. Ich komme gern. Was soll ich mitbringen? Liebe Grüße");
    assert.equal(a1Band.raw, 5.5);
    assert.equal(writingRaw({ status: "complete", tasks: [a1Band], raw: 5.5, maxRaw: 10 }), 5.5);
    const a2 = registry.getExamDefinition("a2-test-1");
    const a2Short = normalizeA2WritingBand("sms", { taskFulfilment: { band: 5, feedback: "x" }, language: { band: 5, feedback: "x" }, feedback: "x" }, "Ich komme später.", 10);
    assert.equal(a2Short.belowMinimumLength, true);
    assert.equal(a2Short.raw, 0);
    assert.equal(a2Short.maxRaw, 10);
    const a1Score = buildScoreSummary(a1, { responses: { listening: {}, reading: {}, writing: { forms: {}, texts: {} } }, result: { listeningRaw: 15, readingRaw: 15, writingFormRaw: 5, objectiveRaw: 35 } }, { status: "complete", tasks: [a1Band], raw: 5.5, maxRaw: 10 }, { status: "complete", bands: { a1: { part1: 3, part2: 6, part3: 6 }, raw: 15, maxRaw: 15, maxOfficialRaw: 15, feedback: "", strengths: [], improvements: [], correctedAnswer: "" } });
    assert.equal(a1Score.writtenPoints, 67);
    assert.equal(a1Score.speakingPoints, 25);
    assert.equal(a1Score.totalPoints, 92);
    assert.equal(a1Score.pass, true);
    const a2Score = buildScoreSummary(a2, { responses: { listening: {}, reading: {}, writing: { forms: {}, texts: {} } }, result: { listeningRaw: 20, readingRaw: 20, writingFormRaw: 0, objectiveRaw: 40 } }, { status: "complete", tasks: [{ ...a2Short, raw: 20, belowMinimumLength: false, taskId: "sms" }, { ...a2Short, raw: 0, taskId: "email" }], raw: 20, maxRaw: 20 }, { status: "complete", bands: { a2: { part1: { fulfilment: 2, language: 2 }, part2: { fulfilment: 4, language: 4 }, part3: { fulfilment: 4, language: 4 }, pronunciation: "not_assessed" }, raw: 20, maxRaw: 20, maxOfficialRaw: 25, feedback: "", strengths: [], improvements: [], correctedAnswer: "" } });
    assert.equal(a2Score.totalPoints, undefined);
    assert.equal(a2Score.pass, undefined);
    assert.equal(a2Score.speakingPoints, undefined);
    assert.match(a2Score.passNote, /Aussprache/);
  } finally {
    await vite.close();
  }
});

test("mock-exam API enforces ownership, play limits, section locks, deadlines, quotas and AI rubric scoring", async () => {
  const sqlite = new DatabaseSync(":memory:");
  for (const file of readdirSync(`${root}/drizzle`).filter((file) => file.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(`${root}/drizzle/${file}`, "utf8"));
  }
  globalThis.__examDb = sqliteAdapter(sqlite);
  const vite = await examServer({ ai: true });
  const oldFetch = globalThis.fetch, oldKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "test-key";
  let transcriptions = 0, writingCalls = 0, speakingCalls = 0, failWriting = false;
  globalThis.fetch = async (url, init) => {
    assert.ok(init.signal, "provider calls carry a timeout");
    const target = String(url);
    if (target.endsWith("/audio/transcriptions")) {
      transcriptions++;
      return Response.json({ text: `Guten Tag, hier ist Antwort ${transcriptions}.` });
    }
    const body = JSON.parse(init.body);
    const system = body.messages[0].content;
    if (system.includes("writing assessor")) {
      writingCalls++;
      if (failWriting) return Response.json({}, { status: 503 });
      if (system.includes("mock-exam writing assessor for LeseLaut") && body.messages[1].content.includes('"level":"A1"')) {
        return Response.json({ choices: [{ message: { content: JSON.stringify({
          contentPoints: [{ band: 3, evidence: "Danke gesagt", feedback: "good" }, { band: 3, evidence: "Frage gestellt", feedback: "good" }, { band: 3, evidence: "Zusage", feedback: "good" }],
          communicativeDesign: { band: 1, feedback: "fits" }, feedback: "Nice email", corrections: [{ original: "Ich komen", corrected: "Ich komme", explanation: "Use komme with ich." }], correctedText: "Liebe Anna, vielen Dank für die Einladung. Ich komme gern. Was soll ich mitbringen? Liebe Grüße",
        }) } }] });
      }
      return Response.json({ choices: [{ message: { content: JSON.stringify({
        tasks: [
          { taskId: "sms", taskFulfilment: { band: 5, feedback: "clear" }, language: { band: 5, feedback: "correct" }, feedback: "short but clear", corrections: [], correctedText: "Ich komme später." },
          { taskId: "email", taskFulfilment: { band: 3.5, feedback: "good" }, language: { band: 2, feedback: "some errors" }, feedback: "good email", corrections: [], correctedText: "Liebe Frau Berger, vielen Dank." },
        ],
      }) } }] });
    }
    speakingCalls++;
    if (body.messages[1].content.includes('"level":"A1"')) {
      return Response.json({ choices: [{ message: { content: JSON.stringify({
        parts: { part1: { band: 3, feedback: "intro ok" }, part2: { band: 6, feedback: "good questions" }, part3: { band: 6, feedback: "polite request" } },
        feedback: "Good speaking", strengths: ["clear introduction", "asked questions"], improvements: ["use longer sentences", "practise requests"], correctedAnswer: "Guten Tag, ich heiße ...",
      }) } }] });
    }
    return Response.json({ choices: [{ message: { content: JSON.stringify({
      parts: { part1: { fulfilment: 2, language: 2, feedback: "a" }, part2: { fulfilment: 3, language: 4, feedback: "b" }, part3: { fulfilment: 3, language: 3, feedback: "c" } },
      feedback: "Solid speaking", strengths: ["clear", "fluent"], improvements: ["more detail", "more precision"], correctedAnswer: "Guten Tag.",
    }) } }] });
  };

  try {
    const registry = await vite.ssrLoadModule("/app/lib/mock-exams/registry.ts");
    const attemptsRoute = await vite.ssrLoadModule("/app/api/exams/attempts/route.ts");
    const attemptRoute = await vite.ssrLoadModule("/app/api/exams/attempts/[attemptId]/route.ts");
    const a1 = registry.getExamDefinition("a1-test-1");
    const a2 = registry.getExamDefinition("a2-test-1");
    const context = (attemptId) => ({ params: Promise.resolve({ attemptId }) });
    const call = (method, user, attemptId, body) => attemptRoute[method](new Request(`https://leselaut.com/api/exams/attempts/${attemptId}`, {
      method: method === "GET" ? "GET" : "POST",
      headers: { ...(user ? { "x-test-user": user } : {}), ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), context(attemptId));
    const create = (user, examId, mode, scope) => attemptsRoute.POST(new Request("https://leselaut.com/api/exams/attempts", {
      method: "POST", headers: { ...(user ? { "x-test-user": user } : {}), "content-type": "application/json" },
      body: JSON.stringify({ examId, mode, ...(scope === undefined ? {} : { scope }) }),
    }));
    const upload = (user, attemptId, version, turnId, requestId, extra = {}) => {
      const form = new FormData();
      form.set("audio", new File([new Uint8Array(extra.size ?? 200)], "answer.webm", { type: extra.type ?? "audio/webm" }));
      form.set("version", String(version)); form.set("turnId", turnId); form.set("requestId", requestId); form.set("consent", extra.consent ?? "true");
      return attemptRoute.POST(new Request(`https://leselaut.com/api/exams/attempts/${attemptId}`, { method: "POST", headers: { "x-test-user": user }, body: form }), context(attemptId));
    };
    const requestId = (() => { let n = 0; return () => `exam-request-${String(++n).padStart(8, "0")}`; })();
    const privateHeaders = (response) => {
      assert.match(response.headers.get("cache-control"), /private, no-store/);
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      assert.match(response.headers.get("x-robots-tag"), /noindex/);
    };

    assert.equal((await attemptsRoute.GET(new Request("https://leselaut.com/api/exams/attempts"))).status, 401);
    assert.equal((await create(null, "a1-test-1", "untimed")).status, 401);
    assert.equal((await create("alice", "missing", "untimed")).status, 404);
    assert.equal((await create("alice", "a1-test-1", "fast")).status, 400);
    assert.equal((await call("GET", null, "whatever")).status, 401);
    assert.equal((await call("GET", "alice", "missing")).status, 404);

    // Full A1 attempt in untimed mode.
    let response = await create("alice", "a1-test-1", "untimed");
    assert.equal(response.status, 201); privateHeaders(response);
    let view = await response.json();
    const a1Attempt = view.attemptId;
    assert.equal(view.written.status, "not_started");
    assert.deepEqual(view.content.listening.parts, []);
    assert.deepEqual(view.content.reading.parts, []);
    assert.deepEqual(view.content.writing.parts, []);
    assert.equal(view.quota.limit, 12);
    assert.equal((await call("GET", "bob", a1Attempt)).status, 404, "another learner cannot open the attempt");
    assert.equal((await call("POST", "bob", a1Attempt, { action: "start-written", version: 0 })).status, 404);
    assert.equal((await call("GET", "alice", a1Attempt)).status, 200);

    response = await call("POST", "alice", a1Attempt, { action: "start-written", version: view.version });
    assert.equal(response.status, 200); privateHeaders(response);
    view = await response.json();
    assert.equal(view.written.status, "in_progress");
    assert.equal(view.written.currentSection, "listening");
    assert.equal(view.written.writtenDeadlineAt, undefined, "untimed mode has no deadline");
    const publicJson = JSON.stringify(view.content);
    assert.equal(view.content.listening.parts.length, 3);
    assert.equal(view.content.listening.parts[0].items[0].correct, undefined);
    assert.equal(view.content.listening.parts[0].transcript, undefined);
    assert.equal(view.content.listening.parts[0].audioSrc, "/audio/exams/a1-test-1/hoeren-teil1-v2.mp3");
    assert.ok(!publicJson.includes(a1.listening.parts[0].transcript.slice(0, 30)));
    assert.equal(view.content.reading.parts.length, 0);
    assert.equal(view.content.writing.parts.length, 0);

    response = await call("POST", "alice", a1Attempt, { action: "play-listening", partId: "a1-t1-l1", version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.written.listeningPlays["a1-t1-l1"], 1);
    response = await call("POST", "alice", a1Attempt, { action: "play-listening", partId: "a1-t1-l1", version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.written.listeningPlays["a1-t1-l1"], 2);
    assert.equal((await call("POST", "alice", a1Attempt, { action: "play-listening", partId: "a1-t1-l1", version: view.version })).status, 429);
    response = await call("POST", "alice", a1Attempt, { action: "play-listening", partId: "a1-t1-l2", version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal((await call("POST", "alice", a1Attempt, { action: "play-listening", partId: "a1-t1-l2", version: view.version })).status, 429);
    assert.equal((await call("POST", "alice", a1Attempt, { action: "save-answer", section: "reading", itemId: "a1-t1-1", value: "a", version: view.version })).status, 409);
    assert.equal((await call("POST", "alice", a1Attempt, { action: "save-answer", section: "listening", itemId: "a1-t1-1", value: "z", version: view.version })).status, 400);
    assert.equal((await call("POST", "alice", a1Attempt, { action: "save-answer", section: "listening", itemId: "a1-t1-1", value: "a", version: view.version - 1 })).status, 409);

    for (const item of a1.listening.parts.flatMap((part) => part.items)) {
      const answer = await call("POST", "alice", a1Attempt, { action: "save-answer", section: "listening", itemId: item.id, value: item.correct, version: view.version });
      assert.equal(answer.status, 200); view = await answer.json();
    }
    assert.equal(Object.keys(view.written.responses.listening).length, 15);
    assert.equal((await call("POST", "alice", a1Attempt, { action: "next-section", version: view.version })).status, 200);
    view = await (await call("GET", "alice", a1Attempt)).json();
    assert.equal(view.written.currentSection, "reading");
    assert.equal(view.content.listening.parts.length, 0);
    assert.equal(view.content.reading.parts.length, 3);
    assert.equal(view.content.reading.parts[0].items[0].correct, undefined);
    assert.equal((await call("POST", "alice", a1Attempt, { action: "save-answer", section: "listening", itemId: "a1-t1-1", value: "a", version: view.version })).status, 409);
    for (const item of a1.reading.parts.flatMap((part) => part.items)) {
      const answer = await call("POST", "alice", a1Attempt, { action: "save-answer", section: "reading", itemId: item.id, value: item.correct, version: view.version });
      assert.equal(answer.status, 200); view = await answer.json();
    }
    response = await call("POST", "alice", a1Attempt, { action: "next-section", version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.written.currentSection, "writing");
    assert.equal(view.content.writing.parts.length, 2);
    assert.equal(view.content.writing.parts[0].fields[0].accepted, undefined);
    assert.equal((await call("POST", "alice", a1Attempt, { action: "next-section", version: view.version })).status, 409);

    const formPart = a1.writing.parts.find((part) => part.kind === "form");
    for (const field of formPart.fields) {
      response = await call("POST", "alice", a1Attempt, { action: "save-form", fieldId: field.id, value: field.accepted[0], version: view.version });
      assert.equal(response.status, 200); view = await response.json();
    }
    const message = "Liebe Anna, vielen Dank für die Einladung zum Abendessen. Ich komme sehr gern. Bitte sag mir, was ich mitbringen soll. Liebe Grüße";
    response = await call("POST", "alice", a1Attempt, { action: "save-text", taskId: "message", value: message, version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    response = await call("POST", "alice", a1Attempt, { action: "submit-written", version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.written.status, "submitted");
    assert.equal(view.written.result.listening.raw, 15);
    assert.equal(view.written.result.reading.raw, 15);
    assert.equal(view.written.result.writingForm.raw, 5);
    assert.equal(view.written.result.objectiveRaw, 35);
    assert.equal((await call("POST", "alice", a1Attempt, { action: "save-text", taskId: "message", value: "changed", version: view.version })).status, 409);
    assert.equal(view.score.writingPending, true);
    assert.equal(view.score.speakingRaw, undefined);

    // Writing feedback: provider failure is recoverable; successful retry is stored and scored.
    failWriting = true;
    const failedWriting = await call("POST", "alice", a1Attempt, { action: "evaluate-writing", requestId: requestId(), version: view.version });
    assert.equal(failedWriting.status, 502); privateHeaders(failedWriting);
    const failedView = await failedWriting.json();
    assert.equal(failedView.writingEvaluation.status, "failed");
    view = await (await call("GET", "alice", a1Attempt)).json();
    assert.equal(view.writingEvaluation.status, "failed");
    failWriting = false;
    const beforeWritingCalls = writingCalls;
    response = await call("POST", "alice", a1Attempt, { action: "evaluate-writing", requestId: requestId(), version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.writingEvaluation.status, "complete");
    assert.equal(writingCalls, beforeWritingCalls + 1);
    assert.equal(view.writingEvaluation.tasks[0].raw, 10);
    assert.equal(view.writingEvaluation.tasks[0].corrections[0].corrected, "Ich komme");
    assert.match(view.writingEvaluation.tasks[0].correctedText, /vielen Dank/);
    assert.equal(view.score.writtenPoints, 75);
    assert.equal(view.score.writtenPass, true);
    assert.equal(view.score.totalPoints, undefined, "A1 total waits for Speaking");
    const completeWriting = await call("POST", "alice", a1Attempt, { action: "evaluate-writing", requestId: requestId(), version: view.version });
    assert.equal(completeWriting.status, 200);
    assert.equal(writingCalls, beforeWritingCalls + 1, "completed feedback is idempotent");

    response = await call("POST", "alice", a1Attempt, { action: "start-speaking", version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.speaking.status, "in_progress");
    assert.equal(view.speaking.currentTurnId, a1.speaking.parts[0].turns[0].id);
    assert.equal(view.content.speaking.parts.length, 3);
    assert.equal((await upload("alice", a1Attempt, view.version, a1.speaking.parts[0].turns[0].id, requestId(), { consent: "false" })).status, 400);
    assert.equal((await upload("alice", a1Attempt, view.version, a1.speaking.parts[0].turns[0].id, requestId(), { type: "text/plain" })).status, 400);
    assert.equal((await upload("alice", a1Attempt, view.version, "wrong-turn", requestId())).status, 409);
    assert.equal(transcriptions, 0);

    const turns = a1.speaking.parts.flatMap((part) => part.turns);
    assert.equal((await call("POST", "alice", a1Attempt, { action: "confirm-turn", turnId: turns[0].id, transcript: "Ohne Aufnahme.", version: view.version })).status, 409, "a transcript cannot be confirmed before recording");
    for (const [index, turn] of turns.entries()) {
      let turnRequest = requestId();
      response = await upload("alice", a1Attempt, view.version, turn.id, turnRequest);
      assert.equal(response.status, 200); view = await response.json();
      assert.equal(view.speaking.turns[index].status, "transcribed");
      assert.ok(view.speaking.turns[index].transcript);
      if (index === 0) {
        const discard = await call("POST", "alice", a1Attempt, { action: "discard-turn", turnId: turn.id, version: view.version });
        assert.equal(discard.status, 200);
        view = await discard.json();
        assert.equal(view.speaking.turns[0].status, "empty");
        assert.equal(view.speaking.turns[0].transcript, undefined);
        turnRequest = requestId();
        response = await upload("alice", a1Attempt, view.version, turn.id, turnRequest);
        assert.equal(response.status, 200); view = await response.json();
        assert.equal(view.speaking.turns[0].status, "transcribed");
      }
      const transcriptionCount = transcriptions;
      const duplicate = await upload("alice", a1Attempt, view.version, turn.id, turnRequest);
      assert.equal(duplicate.status, 200);
      assert.equal(transcriptions, transcriptionCount, "duplicate transcription request is idempotent");
      view = await duplicate.json();
      const transcript = `Ich heiße Rohan und wohne in Essen. Antwort ${index + 1}.`;
      response = await call("POST", "alice", a1Attempt, { action: "confirm-turn", turnId: turn.id, transcript, version: view.version });
      assert.equal(response.status, 200); view = await response.json();
      if (index < turns.length - 1) {
        assert.equal(view.speaking.status, "in_progress");
        assert.equal(view.speaking.currentTurnId, turns[index + 1].id);
      }
    }
    assert.equal(view.speaking.status, "submitted");
    assert.equal(view.speaking.turns.at(-1).confirmed, true);
    response = await call("POST", "alice", a1Attempt, { action: "evaluate-speaking", requestId: requestId(), version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.speaking.result.status, "complete");
    assert.equal(speakingCalls, 1);
    assert.equal(view.speaking.result.bands.raw, 15);
    assert.equal(view.score.speakingPoints, 25);
    assert.equal(view.score.totalPoints, 100);
    assert.equal(view.score.pass, true);
    assert.equal(writingCalls, beforeWritingCalls + 1);
    assert.equal(transcriptions, turns.length + 1);
    const a1Quota = sqlite.prepare("SELECT used FROM exam_quotas WHERE user_id = ?").get("alice").used;
    assert.equal(a1Quota, turns.length + 4, "failed writing request, successful writing feedback, re-recorded transcriptions and speaking feedback each reserve one unit");
    const list = await (await attemptsRoute.GET(new Request("https://leselaut.com/api/exams/attempts", { headers: { "x-test-user": "alice" } }))).json();
    assert.equal(list.attempts.length, 1);
    assert.equal(list.attempts[0].attemptId, a1Attempt);
    assert.equal(list.quota.remaining, 12 - a1Quota);
    assert.equal((await attemptRoute.DELETE(new Request("https://leselaut.com/api/exams/attempts/x", { method: "DELETE" }), { params: Promise.resolve({ attemptId: a1Attempt }) })).status, 401);
    assert.equal((await attemptRoute.DELETE(new Request("https://leselaut.com/api/exams/attempts/x", { method: "DELETE", headers: { "x-test-user": "bob" } }), { params: Promise.resolve({ attemptId: a1Attempt }) })).status, 404);
    const deletedAttempt = await attemptRoute.DELETE(new Request("https://leselaut.com/api/exams/attempts/x", { method: "DELETE", headers: { "x-test-user": "alice" } }), { params: Promise.resolve({ attemptId: a1Attempt }) });
    assert.equal(deletedAttempt.status, 200); privateHeaders(deletedAttempt);
    assert.equal((await call("GET", "alice", a1Attempt)).status, 404, "deleted attempts are gone");
    const listAfterDelete = await (await attemptsRoute.GET(new Request("https://leselaut.com/api/exams/attempts", { headers: { "x-test-user": "alice" } }))).json();
    assert.equal(listAfterDelete.attempts.length, 0);

    // A2 attempt: SMS below 50% length is zeroed, A2 pronunciation is withheld from totals.
    response = await create("bob", "a2-test-1", "untimed");
    assert.equal(response.status, 201); view = await response.json();
    const a2Attempt = view.attemptId;
    view = await (await call("POST", "bob", a2Attempt, { action: "start-written", version: view.version })).json();
    assert.equal(view.written.currentSection, "reading");
    for (const item of a2.reading.parts.flatMap((part) => part.items)) {
      response = await call("POST", "bob", a2Attempt, { action: "save-answer", section: "reading", itemId: item.id, value: item.correct, version: view.version });
      assert.equal(response.status, 200); view = await response.json();
    }
    view = await (await call("POST", "bob", a2Attempt, { action: "next-section", version: view.version })).json();
    assert.equal(view.written.currentSection, "listening");
    for (const item of a2.listening.parts.flatMap((part) => part.items)) {
      response = await call("POST", "bob", a2Attempt, { action: "save-answer", section: "listening", itemId: item.id, value: item.correct, version: view.version });
      assert.equal(response.status, 200); view = await response.json();
    }
    view = await (await call("POST", "bob", a2Attempt, { action: "next-section", version: view.version })).json();
    assert.equal(view.written.currentSection, "writing");
    view = await (await call("POST", "bob", a2Attempt, { action: "save-text", taskId: "sms", value: "Ich komme später.", version: view.version })).json();
    const email = "Liebe Frau Berger, vielen Dank für Ihre Einladung zum Kursabend. Ich komme sehr gern und möchte wissen, wo und wann wir uns treffen. Viele Grüße";
    view = await (await call("POST", "bob", a2Attempt, { action: "save-text", taskId: "email", value: email, version: view.version })).json();
    view = await (await call("POST", "bob", a2Attempt, { action: "submit-written", version: view.version })).json();
    assert.equal(view.written.status, "submitted");
    assert.equal(view.score.listeningPoints, 25);
    assert.equal(view.score.readingPoints, 25);
    response = await call("POST", "bob", a2Attempt, { action: "evaluate-writing", requestId: requestId(), version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.writingEvaluation.status, "complete");
    assert.equal(view.writingEvaluation.tasks[0].taskId, "sms");
    assert.equal(view.writingEvaluation.tasks[0].belowMinimumLength, true);
    assert.equal(view.writingEvaluation.tasks[0].raw, 0);
    assert.equal(view.writingEvaluation.tasks[1].raw, 5.5);
    assert.ok(view.score.writingPoints < 25);
    assert.equal(view.score.writtenPass, true);
    view = await (await call("POST", "bob", a2Attempt, { action: "start-speaking", version: view.version })).json();
    const a2Turns = a2.speaking.parts.flatMap((part) => part.turns);
    for (const turn of a2Turns) {
      response = await call("POST", "bob", a2Attempt, { action: "confirm-turn", turnId: turn.id, transcript: "Guten Tag.", skip: true, version: view.version });
      assert.equal(response.status, 200); view = await response.json();
    }
    assert.equal(view.speaking.status, "submitted");
    response = await call("POST", "bob", a2Attempt, { action: "evaluate-speaking", requestId: requestId(), version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.speaking.result.bands.a2.pronunciation, "not_assessed");
    assert.equal(view.speaking.result.bands.raw, 17);
    assert.equal(view.score.speakingAssessedPoints, 17);
    assert.equal(view.score.speakingPoints, undefined);
    assert.equal(view.score.totalPoints, undefined);
    assert.equal(view.score.pass, undefined);
    assert.match(view.score.passNote, /Aussprache/);
    assert.equal((await call("GET", "bob", a1Attempt)).status, 404, "attempts are owner isolated in both directions");

    // Module-scoped practice: one section only, no cross-module answer leakage or AI actions.
    assert.equal((await create("module", "a1-test-1", "untimed", "invalid")).status, 400);
    response = await create("module", "a1-test-1", "untimed", "listening");
    assert.equal(response.status, 201); view = await response.json();
    const moduleAttempt = view.attemptId;
    assert.equal(view.scope, "listening");
    assert.equal(view.content.listening.parts.length, 3);
    assert.equal(view.content.reading.parts.length, 0);
    assert.equal(view.content.writing.parts.length, 0);
    assert.equal(view.content.speaking.parts.length, 0);
    view = await (await call("POST", "module", moduleAttempt, { action: "start-written", version: view.version })).json();
    assert.equal(view.written.currentSection, "listening");
    assert.equal(view.written.writtenDeadlineAt, undefined);
    for (const item of a1.listening.parts.flatMap((part) => part.items)) {
      response = await call("POST", "module", moduleAttempt, { action: "save-answer", section: "listening", itemId: item.id, value: item.correct, version: view.version });
      assert.equal(response.status, 200); view = await response.json();
    }
    assert.equal((await call("POST", "module", moduleAttempt, { action: "next-section", version: view.version })).status, 409);
    view = await (await call("POST", "module", moduleAttempt, { action: "submit-written", version: view.version })).json();
    assert.equal(view.written.status, "submitted");
    assert.equal(view.written.result.listening.raw, 15);
    assert.equal(view.written.result.reading.results.length, 0, "unattempted module answers are not returned");
    assert.equal(view.written.result.writingForm, undefined);
    assert.equal(view.score, undefined, "module attempts do not show a full-exam score");
    assert.equal((await call("POST", "module", moduleAttempt, { action: "evaluate-writing", requestId: requestId(), version: view.version })).status, 409);
    assert.equal((await call("POST", "module", moduleAttempt, { action: "start-speaking", version: view.version })).status, 409);
    const moduleList = await (await attemptsRoute.GET(new Request("https://leselaut.com/api/exams/attempts", { headers: { "x-test-user": "module" } }))).json();
    assert.equal(moduleList.attempts[0].scope, "listening");

    // Timed module practice uses only that module's official duration.
    response = await create("moduletimer", "a1-test-1", "timed", "reading");
    let moduleTimedView = await response.json();
    moduleTimedView = await (await call("POST", "moduletimer", moduleTimedView.attemptId, { action: "start-written", version: moduleTimedView.version })).json();
    assert.equal(moduleTimedView.written.currentSection, "reading");
    assert.ok(Date.parse(moduleTimedView.written.writtenDeadlineAt) > Date.now() + 24 * 60_000);
    assert.ok(Date.parse(moduleTimedView.written.writtenDeadlineAt) < Date.now() + 26 * 60_000);
    assert.ok(Date.parse(moduleTimedView.written.sectionDeadlineAt) > Date.now() + 24 * 60_000);

    // Speaking-only practice starts without the written block.
    response = await create("speaker", "a1-test-1", "untimed", "speaking");
    assert.equal(response.status, 201); view = await response.json();
    const speakerAttempt = view.attemptId;
    assert.equal(view.scope, "speaking");
    assert.equal(view.written.status, "not_started");
    assert.equal(view.content.speaking.parts.length, 3);
    assert.equal(view.content.writing.parts.length, 0);
    assert.equal((await call("POST", "speaker", speakerAttempt, { action: "start-written", version: view.version })).status, 409);
    view = await (await call("POST", "speaker", speakerAttempt, { action: "start-speaking", version: view.version })).json();
    assert.equal(view.speaking.status, "in_progress");
    for (const turn of a1.speaking.parts.flatMap((part) => part.turns)) {
      response = await call("POST", "speaker", speakerAttempt, { action: "confirm-turn", turnId: turn.id, transcript: "Guten Tag.", skip: true, version: view.version });
      assert.equal(response.status, 200); view = await response.json();
    }
    assert.equal(view.speaking.status, "submitted");
    response = await call("POST", "speaker", speakerAttempt, { action: "evaluate-speaking", requestId: requestId(), version: view.version });
    assert.equal(response.status, 200); view = await response.json();
    assert.equal(view.speaking.result.status, "complete");
    assert.equal(view.score, undefined);

    // Daily exam quota fails closed without calling the provider.
    response = await create("quota", "a1-test-1", "untimed");
    let quotaView = await response.json();
    const quotaAttempt = quotaView.attemptId;
    quotaView = await (await call("POST", "quota", quotaAttempt, { action: "start-written", version: quotaView.version })).json();
    quotaView = await (await call("POST", "quota", quotaAttempt, { action: "next-section", version: quotaView.version })).json();
    quotaView = await (await call("POST", "quota", quotaAttempt, { action: "next-section", version: quotaView.version })).json();
    quotaView = await (await call("POST", "quota", quotaAttempt, { action: "submit-written", version: quotaView.version })).json();
    sqlite.prepare("INSERT INTO exam_quotas(user_id, day, used) VALUES(?,?,12)").run("quota", new Date().toISOString().slice(0, 10));
    const callsBeforeQuota = writingCalls;
    response = await call("POST", "quota", quotaAttempt, { action: "evaluate-writing", requestId: requestId(), version: quotaView.version });
    assert.equal(response.status, 429); privateHeaders(response);
    const quotaBody = await response.json();
    assert.match(quotaBody.error, /daily exam AI allowance/);
    assert.equal(quotaBody.writingEvaluation.status, "failed");
    assert.equal(quotaBody.quota.remaining, 0);
    assert.equal(writingCalls, callsBeforeQuota, "exhausted exam quota must not call the provider");

    // Timed mode deadlines are enforced by the server on read and mutation.
    response = await create("timer", "a1-test-1", "timed");
    let timedView = await response.json();
    const timedAttempt = timedView.attemptId;
    response = await call("POST", "timer", timedAttempt, { action: "start-written", version: timedView.version });
    timedView = await response.json();
    assert.ok(Date.parse(timedView.written.writtenDeadlineAt) > Date.now() + 64 * 60_000);
    assert.ok(Date.parse(timedView.written.sectionDeadlineAt) > Date.now() + 19 * 60_000);
    const row = sqlite.prepare("SELECT data, version FROM exam_attempts WHERE user_id = ? AND attempt_id = ?").get("timer", timedAttempt);
    const record = JSON.parse(row.data);
    record.written.writtenDeadlineAt = new Date(Date.now() - 1000).toISOString();
    sqlite.prepare("UPDATE exam_attempts SET data = ? WHERE user_id = ? AND attempt_id = ?").run(JSON.stringify(record), "timer", timedAttempt);
    response = await call("GET", "timer", timedAttempt);
    assert.equal(response.status, 200);
    timedView = await response.json();
    assert.equal(timedView.written.status, "submitted");
    assert.match(timedView.written.result.note, /Zeit abgelaufen/);
    const afterExpiry = await call("POST", "timer", timedAttempt, { action: "save-answer", section: "listening", itemId: "a1-t1-1", value: "a", version: timedView.version });
    assert.equal(afterExpiry.status, 409);
    // Speaking deadline expiry is also processed server-side.
    response = await create("timer", "a2-test-1", "timed");
    let timedSpeaking = await response.json();
    const timedSpeakingAttempt = timedSpeaking.attemptId;
    const row2 = sqlite.prepare("SELECT data, version FROM exam_attempts WHERE user_id = ? AND attempt_id = ?").get("timer", timedSpeakingAttempt);
    const record2 = JSON.parse(row2.data);
    record2.written = { ...record2.written, status: "submitted", submittedAt: new Date().toISOString() };
    record2.speaking = { ...record2.speaking, status: "in_progress", startedAt: new Date(Date.now() - 1000).toISOString(), deadlineAt: new Date(Date.now() - 1000).toISOString(), currentTurnIndex: 0 };
    sqlite.prepare("UPDATE exam_attempts SET data = ? WHERE user_id = ? AND attempt_id = ?").run(JSON.stringify(record2), "timer", timedSpeakingAttempt);
    timedSpeaking = await (await call("GET", "timer", timedSpeakingAttempt)).json();
    assert.equal(timedSpeaking.speaking.status, "submitted");
    assert.ok(timedSpeaking.speaking.submittedAt);
    assert.equal((await call("POST", "timer", timedSpeakingAttempt, { action: "evaluate-speaking", requestId: requestId(), version: timingVersion(timedSpeaking.version) })).status, 200);
    function timingVersion(version) { return version; }
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = oldKey;
    delete globalThis.__examDb;
    await vite.close();
    sqlite.close();
  }
});

const words = (text) => text.trim().split(/\s+/u).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;

test("every free writing task and speaking turn has an example answer of the right length", async () => {
  const vite = await examServer();
  try {
    const registry = await vite.ssrLoadModule("/app/lib/mock-exams/registry.ts");
    const { getExamModelAnswers } = await vite.ssrLoadModule("/app/lib/mock-exams/content/model-answers.ts");
    for (const id of registry.EXAM_IDS) {
      const definition = registry.getExamDefinition(id);
      const answers = getExamModelAnswers(id);
      const tasks = definition.writing.parts.filter((part) => part.kind === "text");
      assert.deepEqual(Object.keys(answers.writing), tasks.map((part) => part.id), id);
      assert.deepEqual(Object.keys(answers.speaking), definition.speaking.parts.flatMap((part) => part.turns.map((turn) => turn.id)), id);
      for (const task of tasks) {
        const count = words(answers.writing[task.id]);
        const [low, high] = definition.level === "A1" ? [25, 40] : task.id === "sms" ? [20, 30] : [30, 40];
        assert.ok(count >= low && count <= high, `${id} ${task.id}: ${count} words`);
      }
      const spelling = definition.speaking.parts.flatMap((part) => part.turns).find((turn) => turn.title === "Buchstabieren und Nummer");
      if (spelling) {
        const [, name, number] = /Name: (\S+) · Nummer: ([\d ]+)/.exec(spelling.prompt);
        const answer = answers.speaking[spelling.id];
        const digits = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun"];
        assert.equal(answer.match(/\p{L}(?: – \p{L})+/u)[0].replaceAll(" – ", ""), name.toUpperCase());
        assert.equal(answer.split("Die Nummer ist ")[1].replace(/[.,]/g, "").split(" ").map((word) => digits.indexOf(word)).join(""), number.replaceAll(" ", ""));
      }
    }
  } finally {
    await vite.close();
  }
});

test("with exam AI off nothing reaches a provider, answers stay hidden until submission and there is no total", async () => {
  const sqlite = new DatabaseSync(":memory:");
  for (const file of readdirSync(`${root}/drizzle`).filter((file) => file.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(`${root}/drizzle/${file}`, "utf8"));
  }
  globalThis.__examDb = sqliteAdapter(sqlite);
  const vite = await examServer();
  const oldFetch = globalThis.fetch, oldKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "test-key";
  let providerCalls = 0;
  globalThis.fetch = async () => { providerCalls++; return Response.json({}, { status: 500 }); };
  try {
    const attempts = await vite.ssrLoadModule("/app/api/exams/attempts/route.ts");
    const attempt = await vite.ssrLoadModule("/app/api/exams/attempts/[attemptId]/route.ts");
    const url = "https://leselaut.com/api/exams/attempts";
    const context = (attemptId) => ({ params: Promise.resolve({ attemptId }) });
    const create = async (scope, examId = "a1-test-1", headers = { "x-test-user": "alice" }) =>
      attempts.POST(new Request(url, { method: "POST", headers, body: JSON.stringify({ examId, mode: "untimed", scope }) }));
    let view;
    const send = (action, extra = {}) => attempt.POST(new Request(`${url}/${view.attemptId}`, {
      method: "POST", headers: { "x-test-user": "alice" }, body: JSON.stringify({ action, version: view.version, ...extra }),
    }), context(view.attemptId));
    const act = async (action, extra) => {
      const response = await send(action, extra);
      view = await response.json();
      assert.equal(response.status, 200, `${action}: ${view.error}`);
    };

    assert.equal((await create("full", "a1-test-1", {})).status, 401);
    assert.equal((await create("full", "a1-test-1", { "x-exam-guest": "c0ffee00000040008000000000000000" })).status, 401, "a self-made guest token is not an account");
    assert.equal(sqlite.prepare("SELECT count(*) AS n FROM exam_attempts").get().n, 0);

    view = await (await create("full")).json();
    assert.equal(view.aiFeedback, false);
    assert.equal(view.quota, undefined);
    await act("start-written");
    await act("next-section");
    await act("next-section");
    assert.deepEqual(view.modelAnswers, {}, "no example answer while writing");
    await act("save-text", { taskId: "message", value: "Liebe Anna, ich komme gern." });
    await act("submit-written");
    assert.match(view.modelAnswers.writing.message, /Einladung/);
    assert.equal(view.modelAnswers.speaking, undefined, "speaking examples wait for speaking");
    assert.equal(view.score, undefined, "no total, threshold or pass/fail");
    assert.equal(view.written.result.listening.maxRaw, 15);
    assert.equal(view.written.result.writingForm.maxRaw, 5);
    for (const action of ["evaluate-writing", "evaluate-speaking", "transcribe-turn"]) {
      assert.equal((await send(action, { requestId: "exam-request-00000001" })).status, 403, action);
    }

    await act("start-speaking");
    const form = new FormData();
    form.set("audio", new File([new Uint8Array(200)], "answer.webm", { type: "audio/webm" }));
    form.set("version", String(view.version)); form.set("turnId", view.speaking.currentTurnId);
    form.set("requestId", "exam-request-00000002"); form.set("consent", "true");
    const upload = await attempt.POST(new Request(`${url}/${view.attemptId}`, { method: "POST", headers: { "x-test-user": "alice" }, body: form }), context(view.attemptId));
    assert.equal(upload.status, 403, "audio is refused");
    await act("confirm-turn", { turnId: view.speaking.currentTurnId, skip: true });
    while (view.speaking.status === "in_progress") {
      assert.equal(view.modelAnswers.speaking, undefined);
      await act("confirm-turn", { turnId: view.speaking.currentTurnId, transcript: "ignored" });
    }
    assert.deepEqual(view.speaking.turns.map((turn) => turn.status), ["empty", ...Array(7).fill("recorded")]);
    assert.ok(view.speaking.turns.every((turn) => turn.transcript === undefined));
    assert.equal(Object.keys(view.modelAnswers.speaking).length, 8);
    assert.equal(view.score, undefined);

    view = await (await create("reading")).json();
    await act("start-written");
    await act("submit-written");
    assert.deepEqual(view.modelAnswers, {}, "reading practice does not reveal writing or speaking examples");

    assert.equal(providerCalls, 0);
    assert.equal(sqlite.prepare("SELECT count(*) AS n FROM exam_quotas").get().n, 0);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = oldKey;
    delete globalThis.__examDb;
    await vite.close();
    sqlite.close();
  }
});

test("listening voices match the transcripts, and speakers in one text sound different", async () => {
  const plan = JSON.parse(readFileSync(`${root}/content/exams/listening-voices.json`, "utf8"));
  const vite = await createServer({ configFile: false, root, resolve: { alias: { "@": root } }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, ws: false, watch: null }, appType: "custom" });
  try {
    const { EXAM_IDS, getExamDefinition } = await vite.ssrLoadModule("/app/lib/mock-exams/registry.ts");
    const parts = EXAM_IDS.flatMap((id) => getExamDefinition(id).listening.parts);
    assert.equal(parts.length, 35);
    assert.deepEqual(parts.map((part) => part.audioSrc).sort(), Object.keys(plan.parts).map((key) => `/audio/exams/${key}-v2.mp3`).sort());
    for (const part of parts) {
      const key = part.audioSrc.slice("/audio/exams/".length, -"-v2.mp3".length);
      const entry = plan.parts[key];
      assert.equal(entry.transcriptHash, createHash("sha256").update(part.transcript).digest("hex"), `${key}: the transcript changed, so record this part again`);
      // Everything in the transcript is spoken, except the speaker labels.
      let rest = part.transcript;
      for (const segment of entry.segments) {
        const lines = segment.lines;
        for (const { voice, text, say } of lines) {
          assert.ok(plan.voices[voice], `${key}: unknown voice ${voice}`);
          const at = rest.indexOf(text);
          assert.ok(at >= 0, `${key}: not in the transcript: ${text}`);
          assert.match(rest.slice(0, at), /^\s*(?:(?:Beispiel:|Nummer \d+\.)\s*)?(?:[A-ZÄÖÜ][a-zäöüß]+(?: [A-ZÄÖÜ][a-zäöüß]+)?:)?\s*$/, `${key}: skipped text before: ${text}`);
          rest = rest.slice(at + text.length);
          assert.doesNotMatch(say ?? text, /\d/, `${key}: write numbers as they are spoken`);
          assert.doesNotMatch(text, /^(?:Frau|Mann|Moderator|Kunde|Kundin|Gast|Arzt):/, `${key}: a label would be read aloud`);
        }
        const dialogue = lines.filter((line) => line.voice !== "narrator");
        if (segment.setting === "dialogue" || segment.setting === "interview") {
          assert.ok(new Set(dialogue.map((line) => line.voice)).size === 2, `${key} ${segment.label ?? ""}: two people need two voices`);
          dialogue.slice(1).forEach((line, index) => assert.notEqual(line.voice, dialogue[index].voice, `${key}: a new speaker needs a new voice`));
        } else assert.equal(lines.length, 1, key);
      }
      assert.equal(rest.trim(), "", `${key}: text without a voice`);
    }
  } finally { await vite.close(); }
});
