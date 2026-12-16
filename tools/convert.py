"""Собирает assets/hero.glb из файлов Mixamo в art-src/.

art-src/character.fbx         — персонаж (With Skin / T-pose)
art-src/anim-run.fbx          — Running (In Place, Without Skin)
art-src/anim-jump.fbx         — Jump
art-src/anim-slide.fbx        — Running Slide
art-src/anim-fall.fbx         — Falling Back Death
art-src/anim-walk.fbx         — Walking (In Place) — шаг у точки доставки
art-src/anim-stumble.fbx      — Jogging Stumble — отскок от машины боком
art-src/anim-give.fbx         — Picking Up Object — передача сумки (берём момент, где рука вытянута)
art-src/anim-idle.fbx         — Idle — стартовый экран
art-src/anim-wave.fbx         — Waving — стартовый экран (машет)
art-src/anim-victory.fbx      — Victory — новый рекорд
Отсутствующие анимации пропускаются.

Запуск из корня проекта:  python3 tools/convert.py
Нужны Playwright и Chrome: конвертация идёт в браузере (FBXLoader → GLTFExporter).
После сборки модель сжимается (tools/optimize.sh, нужен Node: npx @gltf-transform/cli):
текстуры 512 px WebP, упрощение сетки ×0.5, квантование и meshopt — ~0,8 МБ вместо ~4,7 МБ.
"""
import subprocess
import asyncio
import base64
import http.server
import socketserver
import threading
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
PORT = 8799


def serve():
    handler = lambda *a: http.server.SimpleHTTPRequestHandler(*a, directory=str(ROOT))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def main():
    anims = {n: f"../art-src/anim-{n}.fbx" for n in ("run", "jump", "slide", "fall", "walk", "stumble", "give", "idle", "wave", "victory")
             if (ROOT / f"art-src/anim-{n}.fbx").exists()}
    httpd = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page()
        pg.on("pageerror", lambda e: print("ERR", e))
        await pg.goto(f"http://127.0.0.1:{PORT}/tools/convert.html")
        await pg.wait_for_function("window.ready === true")
        res = await pg.evaluate("([a]) => convert('../art-src/character.fbx', a)", [anims])
        await b.close()
    httpd.shutdown()
    out = ROOT / "assets" / "hero.glb"
    out.write_bytes(base64.b64decode(res["b64"]))
    print(res["log"])
    subprocess.run(["bash", str(ROOT / "tools" / "optimize.sh"), str(out)], check=True)
    print("сохранено:", out, out.stat().st_size // 1024, "КБ")


asyncio.run(main())
