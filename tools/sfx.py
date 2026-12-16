"""Звуки Astana Rush через ElevenLabs Sound Effects → assets/sfx/*.mp3

Запуск: ELEVEN_KEY=sk_... python3 tools/sfx.py [имя ...]
Без имён генерирует отсутствующие файлы; с именами — перегенерирует только их.
Каждый звук обрезается от тишины, сводится в моно и сжимается (ffmpeg), чтобы весь набор был лёгким.
"""
import json
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'sfx'

# имя: (описание для ElevenLabs, длительность, сила следования описанию)
SFX = {
    'step1': ('single sneaker footstep on asphalt while running, close up, dry, no reverb', 0.5, 0.7),
    'step2': ('one running footstep, rubber sole on street pavement, short, dry', 0.5, 0.7),
    'step3': ('quick light footstep of a jogger on concrete sidewalk, single step', 0.5, 0.7),
    'coin': ('single bright gold coin pickup chime, arcade mobile game, clean, very short', 0.5, 0.7),
    'jump': ('quick whoosh of a runner jumping up, cloth and backpack movement, short', 0.5, 0.6),
    'land': ('sneakers landing on pavement after a jump, soft thud, short', 0.5, 0.6),
    'slide': ('runner sliding on knees across asphalt, short skid whoosh', 0.8, 0.6),
    'lane': ('very short quick air swish, fast side dodge', 0.5, 0.6),
    'horn': ('modern sedan car horn honk, two short beeps', 1.0, 0.7),
    'hornBus': ('city bus air horn, one long deep honk', 1.2, 0.7),
    'sms': ('smartphone text message notification sound, two short pleasant beeps', 1.0, 0.6),
    'wind': ('strong gust of cold steppe wind, howling, rising and fading away', 2.5, 0.5),
    'shutter': ('traffic speed camera photo shutter click with flash charge beep', 0.6, 0.6),
    'flutter': ('flock of city pigeons suddenly taking off, wings flapping', 1.5, 0.6),
    'weddingHorn': ('wedding car convoy honking horns rhythmically in celebration, several cars', 1.6, 0.6),
    'siren': ('police escort motorcade siren wailing, passing by on a city street', 4.0, 0.6),
    'whistle': ('traffic police officer whistle, two sharp blasts', 1.2, 0.7),
    'scooterOn': ('electric scooter accelerating, electric motor whine rising, short', 1.0, 0.6),
    'scooterOff': ('electric motor winding down and stopping', 0.8, 0.6),
    'bonk': ('cartoon bump into a car door, soft body hit with hollow metal thunk, game', 0.5, 0.6),
    'crash': ('runner crashes into a car, heavy body thud with metal impact, video game', 1.0, 0.6),
    'delivery': ('cash register ding with happy coins jingle, order delivered, mobile game reward', 1.2, 0.6),
    'tick': ('single short clock tick', 0.5, 0.7),
    'timeUp': ('time is up, descending game over buzzer, cartoon, short', 1.5, 0.6),
    'record': ('short joyful victory fanfare jingle, new high score, plucked strings, mobile game', 2.5, 0.5),
    'click': ('soft user interface button click, short', 0.5, 0.7),
    'energyDrink': ('energy drink aluminum can cracked open with fizz, then two quick gulps, then short electric power-up zap, video game', 1.6, 0.6),
    'energyJump': ('powerful electric zap whoosh, super jump launch, crackling electricity, short, video game', 0.8, 0.6),
    'scooterLoop': ('electric kick scooter riding on smooth asphalt, steady electric motor hum and soft wheel rolling, constant, seamless loop, no beginning no end', 4.0, 0.6),
    # мягкие варианты (17.12): без резкого гула мотора
    'scooterLoopA': ('smooth gentle gliding of small rubber wheels on clean asphalt, soft airy whoosh of wind, calm and pleasant, no motor, no whine, constant, seamless loop', 4.0, 0.7),
    'scooterLoopB': ('quiet modern electric scooter cruising, very soft low smooth hum with gentle rolling wheels and light breeze, warm and pleasant, no high pitch whine, constant, seamless loop', 4.0, 0.7),
    'scooterLoopC': ('soft rolling whirr of polyurethane scooter wheels on smooth pavement with a light rhythmic tick, relaxed and pleasant, no engine, constant, seamless loop', 4.0, 0.7),
}


def generate(name, text, dur, infl, key):
    req = urllib.request.Request(
        'https://api.elevenlabs.io/v1/sound-generation',
        data=json.dumps({'text': text, 'duration_seconds': dur, 'prompt_influence': infl}).encode(),
        headers={'xi-api-key': key, 'Content-Type': 'application/json'}, method='POST')
    raw = OUT / f'.{name}.raw.mp3'
    with urllib.request.urlopen(req, timeout=120) as r:
        raw.write_bytes(r.read())
    # тишину по краям — прочь, моно, 64 кбит/с, мягкое затухание в конце
    out = OUT / f'{name}.mp3'
    if name.endswith('Loop'):   # петля: бесшовный шов (tools/loopify.py)
        subprocess.run(['python3', str(ROOT / 'tools' / 'loopify.py'), str(raw), str(out)], check=True)
        raw.unlink(); return out.stat().st_size
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(raw), '-af',
                    'silenceremove=start_periods=1:start_threshold=-50dB,areverse,'
                    'silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.02,areverse,loudnorm=I=-16:TP=-1.5',
                    '-ac', '1', '-ar', '44100', '-b:a', '64k', str(out)], check=True)
    raw.unlink()
    return out.stat().st_size


def main():
    key = os.environ.get('ELEVEN_KEY')
    if not key:
        sys.exit('нужен ELEVEN_KEY')
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[1:] or [n for n in SFX if not (OUT / f'{n}.mp3').exists()]
    for n in names:
        size = generate(n, *SFX[n], key)
        print(f'{n}: {size // 1024} КБ')


main()
