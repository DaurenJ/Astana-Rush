#!/usr/bin/env bash
# Сжатие модели персонажа для телефонов: bash tools/optimize.sh assets/hero.glb
# Текстуры 512 px WebP, упрощение сетки (половина треугольников), квантование вершин, meshopt.
# В игре модель грузится с MeshoptDecoder (lib/jsm/libs/meshopt_decoder.module.js).
set -e
IN="$1"; T=$(mktemp -d)
GT="npx -y @gltf-transform/cli@4"
$GT prune "$IN" "$T/a.glb"
$GT dedup "$T/a.glb" "$T/b.glb"
$GT resize "$T/b.glb" "$T/c.glb" --width 512 --height 512
$GT webp "$T/c.glb" "$T/d.glb" --quality 85
$GT simplify "$T/d.glb" "$T/e.glb" --ratio 0.5 --error 0.001
$GT quantize "$T/e.glb" "$T/f.glb"
$GT meshopt "$T/f.glb" "$IN"
rm -rf "$T"
echo "сжато: $IN $(( $(stat -c%s "$IN") / 1024 )) КБ"
