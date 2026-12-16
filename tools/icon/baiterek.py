# Генерирует a.svg: иконка с Байтереком (ствол-пучок, чаша из рёбер, золотой шар с сеткой)
import math
CX, SY, R = 256, 150, 52          # центр шара и радиус
TOP, BOT = 228, 404               # верх ствола (начало чаши) и низ
def rib(th, front):
    # ребро чаши: от верха ствола наружу и вверх, кончик на окружности шара
    a = math.sin(th)
    sx = CX + a * 7
    ex = CX + (R + 9) * a
    ey = SY + (8 if front else -6) - 18 * (1 - abs(a)) * (1 if front else -0.3)
    c1 = (CX + a * 12, TOP - 22)
    c2 = (CX + a * (R + 16), SY + 52 - 10 * abs(a))
    return f'M{sx:.1f} {TOP+6} C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {ex:.1f} {ey:.1f}'
back = ''.join(f'<path d="{rib(math.radians(t), False)}"/>' for t in range(-75, 80, 15))
front = ''.join(f'<path d="{rib(math.radians(t), True)}"/>' for t in range(-70, 75, 20))
# сетка шара: меридианы (эллипсы) и параллели
grid = ''
for k in range(1, 6):
    rx = R * math.cos(math.pi * k / 12)
    grid += f'<ellipse cx="{CX}" cy="{SY}" rx="{rx:.1f}" ry="{R}"/>'
for k in range(-4, 5):
    y = SY + R * math.sin(math.pi * k / 10)
    w = math.sqrt(max(0, R*R - (y-SY)**2))
    grid += f'<ellipse cx="{CX}" cy="{y:.1f}" rx="{w:.1f}" ry="{w*0.16:.1f}"/>'
# ствол: пучок колонн, сужается кверху, у основания расширяется
trunk = f'M{CX-9} {TOP} L{CX+9} {TOP} C{CX+11} 330 {CX+14} 380 {CX+30} {BOT} L{CX-30} {BOT} C{CX-14} 380 {CX-11} 330 {CX-9} {TOP} Z'
cols = ''.join(f'<path d="M{CX+o*0.45:.1f} {TOP+4} C{CX+o*0.5:.1f} 330 {CX+o*0.7:.1f} 380 {CX+o*1.6:.1f} {BOT}"/>' for o in (-12, -6, 0, 6, 12))
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5cb8f5"/><stop offset=".62" stop-color="#2a86d4"/><stop offset="1" stop-color="#0d4f8a"/></linearGradient>
    <radialGradient id="gold" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff6c2"/><stop offset=".3" stop-color="#ffd24a"/><stop offset=".7" stop-color="#e0a316"/><stop offset="1" stop-color="#a86d08"/></radialGradient>
    <linearGradient id="white" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#eef3f8"/><stop offset="1" stop-color="#b9c7d6"/></linearGradient>
    <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4656"/><stop offset="1" stop-color="#1b2430"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff2a8" stop-opacity=".55"/><stop offset="1" stop-color="#fff2a8" stop-opacity="0"/></radialGradient>
    <clipPath id="ball"><circle cx="{CX}" cy="{SY}" r="{R}"/></clipPath>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <g fill="#1d5f9c" opacity=".55">
    <rect x="18" y="250" width="52" height="150"/><rect x="74" y="215" width="40" height="185"/><rect x="116" y="270" width="46" height="130"/>
    <rect x="352" y="262" width="44" height="138"/><rect x="398" y="205" width="48" height="195"/><rect x="448" y="248" width="50" height="152"/>
  </g>
  <g stroke="#ffffff" stroke-width="9" stroke-linecap="round" opacity=".8">
    <path d="M50 120 L140 120"/><path d="M28 160 L112 160"/><path d="M384 110 L474 110"/><path d="M406 150 L488 150"/>
  </g>
  <circle cx="{CX}" cy="{SY}" r="{R+40}" fill="url(#glow)"/>
  <!-- задние рёбра чаши -->
  <g fill="none" stroke="#c9d6e3" stroke-width="4.5" stroke-linecap="round">{back}</g>
  <!-- шар -->
  <circle cx="{CX}" cy="{SY}" r="{R}" fill="url(#gold)"/>
  <g clip-path="url(#ball)" fill="none" stroke="#9a6406" stroke-width="1.6" opacity=".45">{grid}</g>
  <ellipse cx="{CX-18}" cy="{SY-22}" rx="15" ry="9" fill="#ffffff" opacity=".55" transform="rotate(-30 {CX-18} {SY-22})"/>
  <!-- ствол -->
  <path d="{trunk}" fill="url(#white)"/>
  <g fill="none" stroke="#a9b9ca" stroke-width="1.6" opacity=".8">{cols}</g>
  <!-- передние рёбра чаши -->
  <g fill="none" stroke="url(#white)" stroke-width="6" stroke-linecap="round">{front}</g>
  <!-- основание -->
  <path d="M{CX-62} {BOT} L{CX+62} {BOT} L{CX+70} {BOT+10} L{CX-70} {BOT+10} Z" fill="#e4ebf2"/>
  <!-- дорога -->
  <path d="M0 512 L196 414 L316 414 L512 512 Z" fill="url(#road)"/>
  <path d="M0 414 L512 414 L512 404 L0 404 Z" fill="#cfd8e2"/>
  <g fill="#f6c21c"><path d="M251 420 L261 420 L263 438 L249 438 Z"/><path d="M247 452 L265 452 L268 480 L244 480 Z"/><path d="M241 496 L271 496 L273 512 L239 512 Z"/></g>
</svg>'''
open('a.svg', 'w').write(svg)
