"""Бесшовная петля: хвост плавно переходит в начало. python3 tools/loopify.py in.(mp3|wav) out.mp3 [секунды шва]"""
import subprocess, sys, wave
import numpy as np
src, out = sys.argv[1], sys.argv[2]
X = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-ac', '1', '-ar', '44100', '/tmp/_loop_in.wav'], check=True)
with wave.open('/tmp/_loop_in.wav') as w:
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32)
a = a[int(0.1 * 44100):]                      # срез возможного щелчка в начале
n = int(X * 44100)
y = a[n:].copy()
t = np.linspace(0, 1, n)
y[-n:] = y[-n:] * np.cos(t * np.pi / 2) + a[:n] * np.sin(t * np.pi / 2)   # равная мощность
y = np.clip(y, -32768, 32767).astype(np.int16)
with wave.open('/tmp/_loop_out.wav', 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100); w.writeframes(y.tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/_loop_out.wav', '-af', 'loudnorm=I=-18:TP=-2', '-ar', '44100', '-b:a', '64k', out], check=True)
print(out, len(y) / 44100, 'с')
