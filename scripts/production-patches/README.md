# Local ZONOS3-Mini production adapter

This is a code-only patch for the locally maintained LeseLaut production
pipeline. It assumes the Gate v2.2 launcher, render environment, and reference
voice library are already installed on the production Mac.

From the repository root, inspect the patch and confirm that it applies cleanly
before applying it to an unmodified local pipeline:

```sh
git apply --check scripts/production-patches/zonos3-mini.patch
git apply scripts/production-patches/zonos3-mini.patch
```

The local integration can be confirmed with
`git apply --reverse --check scripts/production-patches/zonos3-mini.patch`.
Keep the existing Chatterbox and Neural adapters byte-for-byte intact because
their source hashes participate in their cache keys.

## Runtime

- Model: `mlx-community/ZONOS3-Mini`, installed in the local Hugging Face cache.
- Interpreter: `.local-piper/tts-bakeoff-venv/bin/python` (Python 3.13,
  mlx-audio 0.6.12, mlx 0.33.0). Requires access to the Apple Silicon Metal GPU.
- Opt in with `LESELAUT_TTS=zonos3`. The default remains Chatterbox.
- Voice cache: `youtube-course/production/voices/out_zonos3/`. MD5 keys include
  the runtime/model revision, source fingerprint, voice reference digest,
  language, and normalized utterance. Output is mono PCM at 48 kHz.
- Stable cast: T/A/N/M/Y clone their existing refs_v2 clips; O uses Wolfgang,
  S uses Liesel and K clones the locked legacy reference in refs/K.wav.
- The launcher scores each take with the production fluency analyzer and
  retries seeded generations, clause fallback, and targeted extended repair.
  A remaining defect blocks the normal unified render. Takes and stitched
  clauses with implausibly long duration are rejected before caching.

Inspect status and run the read-only dry run before generating an owner-selected
episode. Replace the shell variable with the chosen existing episode ID.

```sh
.local-piper/render-venv/bin/python3 -B youtube-course/production/run_production.py --status
LESELAUT_TTS=zonos3 .local-piper/render-venv/bin/python3 -B youtube-course/production/run_production.py --podcast "$EPISODE_ID" --dry-run
LESELAUT_TTS=zonos3 .local-piper/render-venv/bin/python3 -B youtube-course/production/run_production.py --podcast "$EPISODE_ID"
```

The launcher retains POD-01 German-only speech and Gate v2.2 auditing.
It enforces the 10 GiB free-disk guard. Technical promotion still requires
separate human listening, visual and editorial approval before publishing.

## Verification and candidate limitations

```sh
.local-piper/render-venv/bin/python3 -B youtube-course/production/voices/test_zonos3_voices.py
.local-piper/render-venv/bin/python3 -B youtube-course/production/voices/test_voice_parity.py
.local-piper/render-venv/bin/python3 -B youtube-course/production/voices/test_fluency.py
.local-piper/render-venv/bin/python3 -B youtube-course/production/test_engine_defects.py
```

The candidate uses the existing normalization pipeline and expands German
cardinal numbers and decimal digits before synthesis. Unambiguous thousands and clock times are also expanded. Dates, telephone
number conventions, currency notations and grammatical number inflection can require editorially
spelled-out inputs. The standalone `--repair-voices` launcher option supports
ZONOS3 when explicitly selected; repairs also run automatically in the
selected production job.

This patch is intended for the opt-in candidate evaluation. The local
production assets, episode scripts, rendered files, reference audio, venvs,
and approval reports remain in the ignored production directory.
