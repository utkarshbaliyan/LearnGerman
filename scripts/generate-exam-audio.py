"""Generate the mock exam listening audio from content/exams/listening-voices.json.

Runs locally with the free Qwen3-TTS models; see docs/EXAM_AUDIO.md. Every step is cached,
so an interrupted run continues where it stopped.
"""
import argparse, difflib, hashlib, json, re, subprocess, time
from pathlib import Path
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
RATE = 24000
parser = argparse.ArgumentParser()
parser.add_argument('stage', choices=['voices', 'lines', 'mix'])
parser.add_argument('--models', type=Path, required=True)
parser.add_argument('--cache', type=Path, required=True)
parser.add_argument('--only', nargs='*', help='Part keys such as a1-test-1/hoeren-teil1')
parser.add_argument('--batch', type=int, default=4)
parser.add_argument('--output', type=Path, default=ROOT / 'public/audio/exams')
args = parser.parse_args()
plan = json.loads((ROOT / 'content/exams/listening-voices.json').read_text())
parts = {key: part for key, part in plan['parts'].items() if not args.only or key in args.only}
args.cache.mkdir(parents=True, exist_ok=True)
digest = lambda *values: hashlib.sha256('\0'.join(values).encode()).hexdigest()[:16]

ONES = 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split()
TENS = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig']
ORDINALS = {1: 'ersten', 2: 'zweiten', 3: 'dritten'}

def number(n):
    if n < 20: return ONES[n]
    if n < 100: return ((('ein' if n % 10 == 1 else ONES[n % 10]) + 'und') if n % 10 else '') + TENS[n // 10]
    if n < 1000: return ('ein' if n // 100 == 1 else ONES[n // 100]) + 'hundert' + (number(n % 100) if n % 100 else '')
    return str(n)

def spoken(text):
    """One comparable form for the script and for what speech recognition wrote."""
    text = text.replace('€', ' Euro').replace('Dr.', 'Doktor').lower()
    text = re.sub(r'(\d+)[,.](\d\d) euro', lambda m: f'{m[1]} euro {m[2]}', text)
    text = re.sub(r'(\d+)[:.](\d\d) uhr', lambda m: f'{m[1]} uhr {m[2]}', text).replace(' uhr 00', ' uhr')
    text = re.sub(r'\b112\b', 'eins eins zwei', text)
    text = re.sub(r'\b([123])\. (stock)', lambda m: f'{ORDINALS[int(m[1])]} {m[2]}', text)
    text = re.sub(r'\d+', lambda m: number(int(m[0])), text)
    text = re.sub(r'\bein (uhr|euro)', r'eins \1', text)
    return re.findall(r'[a-zäöüß]+', text.replace('ß', 'ss'))

NUMBER = re.compile('|'.join(sorted({number(n).replace('ß', 'ss') for n in range(1, 100)} | {'halb'}, key=len, reverse=True)))

def problem(text, heard):
    want, got = spoken(text), spoken(heard)
    a, b = ''.join(want), ''.join(got)
    ratio = difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
    numbers = [w for w in want if NUMBER.fullmatch(w)]
    rest = list(got)
    missing = []
    for w in numbers:
        if w in rest: rest.remove(w)
        elif w not in b: missing.append(w)
    if missing: return f'numbers {missing}', ratio
    return ('' if ratio >= .94 else f'ratio {ratio:.2f}'), ratio

_asr = None
def transcribe(path):
    global _asr
    if _asr is None:
        from faster_whisper import WhisperModel
        _asr = WhisperModel(str(args.models / 'faster-whisper-large-v3'), device='cpu', compute_type='int8', cpu_threads=4)
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ar', '16000', '-ac', '1', '-'], capture_output=True, check=True).stdout
    segments, _ = _asr.transcribe(np.frombuffer(pcm, dtype='<f4'), language='de', beam_size=1, condition_on_previous_text=False)
    return ' '.join(segment.text.strip() for segment in segments)

def load(name):
    import torch
    from qwen_tts import Qwen3TTSModel
    torch.set_num_threads(4)
    return torch, Qwen3TTSModel.from_pretrained(str(args.models / name), device_map='cpu', dtype=torch.bfloat16)

def trim(audio):
    """Cut the silence around a line, keeping a little room so no sound is clipped."""
    frame = 240
    level = np.array([np.sqrt(np.mean(audio[i:i + frame] ** 2)) for i in range(0, max(len(audio) - frame, 1), frame)])
    loud = np.flatnonzero(level > max(level.max() * .012, 1e-4))
    if not len(loud): return audio
    return audio[max(loud[0] * frame - 1200, 0):(loud[-1] + 1) * frame + 2400]

def pitch(audio, rate):
    import librosa
    return float(np.nanmedian(librosa.pyin(audio, fmin=65, fmax=500, sr=rate, hop_length=480)[0]))

def voice_file(name):
    voice = plan['voices'][name]
    return args.cache / 'voices' / f"{name}-{digest(voice['instruct'], voice['sample'])}.wav"

def label_line(segment): return {'voice': 'narrator', 'text': segment['label'], 'say': re.sub(r'\d+', lambda m: number(int(m[0])), segment['label']) + '.'}
def lines_of(part):
    for segment in part['segments']:
        if segment.get('label'): yield label_line(segment)
        yield from segment['lines']
def say(line): return line.get('say', line['text'])
def line_file(line): return args.cache / 'lines' / f"{line['voice']}-{digest(voice_file(line['voice']).name, say(line))}.wav"

SPELLINGS = {'meier': 'meyer', 'maier': 'meyer', 'sarah': 'sara', 'marc': 'mark', 'marck': 'mark'}
_references = {}
def flaws(line, path, heard):
    """0 means fine. Wrong words count most, then a voice that drifts from its reference, then hurry."""
    issue, _ = problem(say(line), heard)
    score, notes = (10, [issue]) if issue else (0, [])
    said = ''.join(SPELLINGS.get(word, word) for word in spoken(heard))
    lost = [word for word in spoken(say(line)) if SPELLINGS.get(word, word) not in said]
    if lost: score += len(lost); notes.append(f'words {lost}')
    audio, rate = sf.read(path, dtype='float32')
    name = line['voice']
    if name not in _references: _references[name] = pitch(*sf.read(voice_file(name), dtype='float32'))
    if len(say(line)) > 12:
        drift = 12 * np.log2(pitch(audio, rate) / _references[name])
        if abs(drift) > 4.5: score += (abs(drift) - 4.5) / 4; notes.append(f'drift {drift:+.1f}')
        pace = len(say(line)) / (len(audio) / rate)
        if not 8 < pace < 20.5: score += abs(pace - 14) / 14; notes.append(f'pace {pace:.1f}')
    return float(score), ', '.join(notes)

if args.stage == 'voices':
    (args.cache / 'voices').mkdir(exist_ok=True)
    torch, model = load('Qwen3-TTS-12Hz-1.7B-VoiceDesign')
    for name, voice in plan['voices'].items():
        path = voice_file(name)
        if path.exists(): continue
        low, high = voice['pitch']; best = None
        for seed in range(7, 15):
            started = time.time(); torch.manual_seed(seed)
            wavs, rate = model.generate_voice_design(text=voice['sample'], language='German', instruct=voice['instruct'])
            audio = trim(np.asarray(wavs[0], dtype=np.float32))
            hz, pace = pitch(audio, rate), len(voice['sample']) / (len(audio) / rate)
            # How far the voice is outside the wanted pitch and a pace learners can follow.
            miss = max(low - hz, hz - high, 0) / low + max(pace - 15.5, 10 - pace, 0) / 10
            print(name, seed, f'{hz:.0f} Hz {pace:.1f} chars/s, {time.time() - started:.0f}s', flush=True)
            if best is None or miss < best[0]: best = (miss, audio, rate)
            if miss == 0: break
        sf.write(path, best[1], best[2])
        print(name, 'OK' if best[0] == 0 else f'OUTSIDE TARGET {best[0]:.2f}', problem(voice['sample'], transcribe(path)), flush=True)

if args.stage == 'lines':
    (args.cache / 'lines').mkdir(exist_ok=True)
    reports_path = args.cache / 'reports.json'
    reports = json.loads(reports_path.read_text()) if reports_path.exists() else {}
    lines = {line_file(line): line for part in parts.values() for line in lines_of(part)}
    # Lines from an earlier run are measured again, and only the flawed ones are redone.
    best, todo = {}, {}
    for path, line in lines.items():
        if not path.exists(): todo[path] = line; continue
        known = reports.setdefault(path.stem, {'say': say(line)})
        if 'score' not in known:
            known['heard'] = known.get('heard') or transcribe(path)
            known['score'], known['issue'] = flaws(line, path, known['heard'])
        if known['score'] and not known.get('final'): todo[path] = line; best[path] = known['score']
    print(len(todo), 'lines to generate', flush=True)
    torch, model = load('Qwen3-TTS-12Hz-1.7B-Base')
    prompts = {}
    def prompt(name):
        if name not in prompts: prompts[name] = model.create_voice_clone_prompt(ref_audio=str(voice_file(name)), ref_text=plan['voices'][name]['sample'])[0]
        return prompts[name]
    for attempt, temperature in enumerate([.7, .8, .6, .5, .9, .65]):
        pending = sorted((item for item in todo.items() if best.get(item[0], 1) > 0), key=lambda item: len(say(item[1])))
        for start in range(0, len(pending), args.batch):
            batch = pending[start:start + args.batch]
            started = time.time(); torch.manual_seed(100 * attempt + start + 11)
            longest = max(len(say(line)) for _, line in batch)
            wavs, rate = model.generate_voice_clone(text=[say(line) for _, line in batch], language=['German'] * len(batch),
                voice_clone_prompt=[prompt(line['voice']) for _, line in batch], max_new_tokens=60 + longest * 2, temperature=temperature)
            for (path, line), wav in zip(batch, wavs):
                temporary = path.with_suffix('.try.wav'); sf.write(temporary, trim(np.asarray(wav, dtype=np.float32)), rate)
                heard = transcribe(temporary); score, issue = flaws(line, temporary, heard)
                if score < best.get(path, 1000):
                    best[path] = score; temporary.replace(path)
                    reports[path.stem] = {'say': say(line), 'heard': heard, 'score': score, 'issue': issue}
                else: temporary.unlink()
                if issue: print('  retry', line['voice'], issue, '|', say(line)[:80], flush=True)
            reports_path.write_text(json.dumps(reports, ensure_ascii=False, indent=1))
            print(f'{attempt + 1}: {min(start + args.batch, len(pending))}/{len(pending)} in {time.time() - started:.0f}s', flush=True)
    for path in todo: reports[path.stem]['final'] = True
    reports_path.write_text(json.dumps(reports, ensure_ascii=False, indent=1))
    left = [reports[path.stem] for path in lines if reports[path.stem]['score']]
    print('UNRESOLVED', len(left))
    for report in left: print('  ', f"{report['score']:.2f}", report['issue'], '|', report['say'], '|', report['heard'])

def tempo(line, audio):
    """Slow a hurried line down a little; more than this would be audible."""
    pace = len(say(line)) / (len(audio) / RATE)
    if pace <= 17.5 or len(say(line)) <= 20: return audio
    return ffmpeg_filter(audio, f'atempo={max(17.5 / pace, .87):.3f}')

def silence(seconds): return np.zeros(int(seconds * RATE), dtype=np.float32)

def level(audio, target=-20):
    active = audio[np.abs(audio) > .01]
    gain = 10 ** (target / 20) / max(np.sqrt(np.mean(active ** 2)) if len(active) else 1, 1e-4)
    return audio * min(gain, .89 / max(np.abs(audio).max(), 1e-4))

def tone(frequency, seconds, volume=.12):
    t = np.arange(int(seconds * RATE)) / RATE
    return (volume * np.sin(2 * np.pi * frequency * t) * np.exp(-3 * t / seconds) * np.minimum(t / .01, 1)).astype(np.float32)

# Light effects only: every word has to stay clear for A1 learners.
FILTERS = {
    'voicemail': 'highpass=f=220,lowpass=f=5200,acompressor=threshold=-20dB:ratio=2:attack=5:release=80',
    'announcement': 'highpass=f=180,lowpass=f=7000,aecho=0.9:0.6:45|80:0.10|0.06',
    'radio': 'highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=80',
}
def effect(audio, setting): return ffmpeg_filter(audio, FILTERS[setting]) if setting in FILTERS else audio

def ffmpeg_filter(audio, chain):
    result = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', chain, '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-'], input=audio.astype('<f4').tobytes(), capture_output=True, check=True)
    return np.frombuffer(result.stdout, dtype='<f4')

if args.stage == 'mix':
    for key, part in parts.items():
        read = lambda line: level(tempo(line, sf.read(line_file(line), dtype='float32')[0]))
        track = [silence(.4)]
        for index, segment in enumerate(part['segments']):
            if index: track.append(silence(5))  # time to choose an answer
            if segment.get('label'): track += [read(label_line(segment)), silence(1.1)]
            if segment['setting'] == 'announcement': track += [tone(659, .55), tone(523, .8), silence(.25)]
            if segment['setting'] == 'voicemail': track += [tone(1000, .3, .08), silence(.4)]
            for position, line in enumerate(segment['lines']):
                if position:
                    narrator = line['voice'] == 'narrator'
                    track.append(silence(1.2 if narrator else .4 if len(segment['lines'][position - 1]['text']) < 25 else .55))
                track.append(level(effect(read(line), segment['setting'] if line['voice'] != 'narrator' else '')))
        track.append(silence(.8))
        target = args.output / f'{key}-v2.mp3'; target.parent.mkdir(parents=True, exist_ok=True)
        audio = np.concatenate(track)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', 'loudnorm=I=-18:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', str(target)], input=audio.astype('<f4').tobytes(), check=True)
        print(target, f'{len(audio) / RATE:.0f}s')
