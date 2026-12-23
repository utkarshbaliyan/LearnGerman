# Mock exam listening audio

The 35 listening recordings (A1: 3 parts, A2: 4 parts, 5 tests each) are made with the
free [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) models (Apache 2.0). All voices are
invented from a description; no real person is cloned. No paid service is used.

`content/exams/listening-voices.json` says who speaks each line:

- `voices`: the description and sample sentence of each voice.
- `parts`: the setting (dialogue, voicemail, announcement, radio, interview) and the lines.
  `text` is the exact transcript text. `say` spells out numbers the way they are spoken.
- `transcriptHash`: a test fails when a transcript changes without a new recording.

Speaker labels such as "Frau:" are not spoken. The narrator reads only the item numbers
and the example question.

## Make the recordings again

The models and Python packages stay outside the repository. You need Python 3, FFmpeg,
`pip install qwen-tts faster-whisper soundfile`, and these Hugging Face models in one
folder: `Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign`, `Qwen/Qwen3-TTS-12Hz-1.7B-Base` and
`Systran/faster-whisper-large-v3`.

```sh
python scripts/generate-exam-audio.py voices --models MODELS --cache CACHE
python scripts/generate-exam-audio.py lines --models MODELS --cache CACHE
python scripts/generate-exam-audio.py mix --models MODELS --cache CACHE
```

Add `--only a1-test-1/hoeren-teil1` for one part. Finished lines are cached. To publish a
changed recording, use a new file version (`-v3`), so no one hears an old cached copy.

## Checks

Speech recognition writes down every line, and the script compares it with the text.
Every number has to match, because the answers depend on times, prices and platforms.
It also measures pitch and pace, so a voice does not drift or hurry. A line that fails is
generated again, up to six times. The best take is kept, and what is left is listed as
`UNRESOLVED`. Lines that are still a little fast are slowed down by at most 13 %.

These checks do not prove that the audio sounds natural. A person has to listen to it.
