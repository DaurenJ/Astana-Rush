#!/usr/bin/env python3
"""Генерация 3D-моделей через Meshy (картинка → модель) и облегчение для телефона.

Ключ: /home/claude/.secrets/meshy.env со строкой MESHY_KEY=... (не в репозитории!).

  python3 tools/meshy.py img <картинка.png> <имя> [--poly 8000] [--prompt "текст про текстуру"]
      создаёт задачу Image to 3D, ждёт, скачивает tools/meshy/out/<имя>/raw.glb и превью
  python3 tools/meshy.py opt <имя> [--tex 1024] [--ratio 0.5]
      облегчает модель → assets/models/<имя>.glb (meshopt, webp-текстуры, упрощение)
  python3 tools/meshy.py t2i <имя> "описание"
      рисует картинку (Text to Image) → tools/meshy/in/<имя>.png, чтобы посмотреть до 3D
  python3 tools/meshy.py char <имя> "описание" [--height 1.75] [--poly 6000]
      персонаж целиком: картинка в A-позе → модель → скелет Mixamo → клипы ходьбы и бега
      (tools/meshy/out/<имя>/rigged.glb, walk.glb, run.glb)
  python3 tools/meshy.py check
      проверка ключа и доступа к API
"""
import base64, json, mimetypes, os, subprocess, sys, time, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'tools' / 'meshy' / 'out'
MODELS = ROOT / 'assets' / 'models'
API = 'https://api.meshy.ai/openapi/v1'
GT = '/tmp/gt/node_modules/.bin/gltf-transform'


def key():
    env = Path('/home/claude/.secrets/meshy.env')
    if env.exists():
        for line in env.read_text().splitlines():
            if line.startswith('MESHY_KEY='):
                return line.split('=', 1)[1].strip()
    k = os.environ.get('MESHY_KEY')
    if not k:
        sys.exit('нет ключа: /home/claude/.secrets/meshy.env (MESHY_KEY=...)')
    return k


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Authorization': 'Bearer ' + key(), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        sys.exit(f'Meshy {e.code}: {e.read().decode(errors="replace")[:400]}')


def download(url, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=300) as r:
        dest.write_bytes(r.read())
    return dest.stat().st_size


def img(path, name, poly=8000, prompt=None):
    p = Path(path)
    mime = mimetypes.guess_type(p.name)[0] or 'image/png'
    uri = f'data:{mime};base64,' + base64.b64encode(p.read_bytes()).decode()
    body = {'image_url': uri, 'ai_model': 'latest', 'topology': 'triangle', 'should_remesh': True,
            'target_polycount': poly, 'should_texture': True, 'enable_pbr': False, 'target_formats': ['glb']}
    if prompt:
        body['texture_prompt'] = prompt[:800]
    task = call('POST', '/image-to-3d', body)
    tid = task.get('result') or task.get('id')
    print('задача', tid)
    while True:
        t = call('GET', f'/image-to-3d/{tid}')
        st = t.get('status')
        print(f"  {st} {t.get('progress', 0)}%", flush=True)
        if st == 'SUCCEEDED':
            break
        if st in ('FAILED', 'CANCELED'):
            sys.exit(f"не вышло: {t.get('task_error')}")
        time.sleep(10)
    d = OUT / name
    size = download(t['model_urls']['glb'], d / 'raw.glb')
    if t.get('thumbnail_url'):
        download(t['thumbnail_url'], d / 'preview.png')
    (d / 'task.json').write_text(json.dumps({k: t.get(k) for k in ('id', 'consumed_credits', 'created_at', 'finished_at')}, indent=1))
    print(f"готово: {d / 'raw.glb'} ({size // 1024} КБ), кредитов: {t.get('consumed_credits')}")


def opt(name, tex=1024, ratio=0.5):
    src = OUT / name / 'raw.glb'
    MODELS.mkdir(parents=True, exist_ok=True)
    dst = MODELS / f'{name}.glb'
    subprocess.run([GT, 'optimize', str(src), str(dst), '--compress', 'meshopt', '--texture-compress', 'webp',
                    '--texture-size', str(tex), '--simplify-ratio', str(ratio), '--simplify-error', '0.002'], check=True)
    print(f'{dst}: {src.stat().st_size // 1024} КБ → {dst.stat().st_size // 1024} КБ')


def wait(kind, tid, every=6):
    while True:
        t = call('GET', f'/{kind}/{tid}')
        st = t.get('status')
        if st == 'SUCCEEDED':
            return t
        if st in ('FAILED', 'CANCELED'):
            sys.exit(f"{kind} не вышло: {t.get('task_error')}")
        time.sleep(every)


def char(name, prompt, height=1.75, poly=6000):
    """Персонаж: картинка (A-поза) → 3D → скелет mixamo + ходьба/бег."""
    spent = 0
    ti = call('POST', '/text-to-image', {'ai_model': 'nano-banana-pro', 'prompt': prompt, 'pose_mode': 'a-pose'})
    ti = wait('text-to-image', ti.get('result'))
    spent += ti.get('consumed_credits') or 0
    d = OUT / name
    download(ti['image_urls'][0], d / 'image.png')
    print('картинка готова', flush=True)
    uri = 'data:image/png;base64,' + base64.b64encode((d / 'image.png').read_bytes()).decode()
    m = call('POST', '/image-to-3d', {'image_url': uri, 'ai_model': 'latest', 'topology': 'triangle', 'should_remesh': True,
                                       'target_polycount': poly, 'should_texture': True, 'target_formats': ['glb']})
    m = wait('image-to-3d', m.get('result'), 10)
    spent += m.get('consumed_credits') or 0
    download(m['model_urls']['glb'], d / 'raw.glb')
    if m.get('thumbnail_url'):
        download(m['thumbnail_url'], d / 'preview.png')
    print('модель готова', flush=True)
    r = call('POST', '/rigging', {'input_task_id': m['id'], 'height_meters': height, 'skeleton_template': 'mixamo'})
    r = wait('rigging', r.get('result'), 8)
    spent += r.get('consumed_credits') or 0
    res = r['result']
    download(res['rigged_character_glb_url'], d / 'rigged.glb')
    ba = res.get('basic_animations') or {}
    if ba.get('walking_glb_url'):
        download(ba['walking_glb_url'], d / 'walk.glb')
    if ba.get('running_glb_url'):
        download(ba['running_glb_url'], d / 'run.glb')
    (d / 'task.json').write_text(json.dumps({'image': ti['id'], 'model': m['id'], 'rig': r['id'], 'credits': spent}, indent=1))
    print(f'готово: {d}, кредитов всего: {spent}')


def t2i(name, prompt, model='nano-banana-pro'):
    task = call('POST', '/text-to-image', {'ai_model': model, 'prompt': prompt, 'aspect_ratio': '1:1'})
    tid = task.get('result') or task.get('id')
    while True:
        t = call('GET', f'/text-to-image/{tid}')
        st = t.get('status')
        if st == 'SUCCEEDED':
            break
        if st in ('FAILED', 'CANCELED'):
            sys.exit(f"не вышло: {t.get('task_error')}")
        time.sleep(5)
    dest = ROOT / 'tools' / 'meshy' / 'in' / f'{name}.png'
    download(t['image_urls'][0], dest)
    print(f"картинка: {dest}, кредитов: {t.get('consumed_credits')}")


def check():
    try:
        call('GET', '/image-to-3d?page_size=1')
        print('ключ работает, API доступен')
    except SystemExit as e:
        print(e)


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    flag = lambda n, d: (a[a.index(n) + 1] if d is None else type(d)(a[a.index(n) + 1])) if n in a else d
    if a[0] == 'img':
        img(a[1], a[2], flag('--poly', 8000), flag('--prompt', None))
    elif a[0] == 'opt':
        opt(a[1], flag('--tex', 1024), flag('--ratio', 0.5))
    elif a[0] == 'char':
        char(a[1], a[2], flag('--height', 1.75), flag('--poly', 6000))
    elif a[0] == 't2i':
        t2i(a[1], a[2], flag('--model', 'nano-banana-pro'))
    elif a[0] == 'check':
        check()
    else:
        sys.exit(__doc__)
