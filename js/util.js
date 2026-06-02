// ============================================================
// Utilidades matemáticas compartilhadas
// ============================================================

function aleatorio(min, max) { return min + Math.random() * (max - min); }
function aleatorioInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function clamp(v, mn, mx) { return Math.max(mn, Math.min(mx, v)); }
function distancia(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

// Amostra de uma distribuição normal (média 0, desvio 1) — Box-Muller.
// Usada para perturbar genes na mutação.
function gaussiana() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Interseção de um RAIO (origem o, direção d unitária) com um SEGMENTO (a → b).
// Retorna a distância ao longo do raio até o ponto de impacto, ou Infinity se não há.
// Base dos sensores do carro: cada sensor é um raio que "enxerga" a parede mais próxima.
function intersecaoRaioSegmento(ox, oy, dx, dy, ax, ay, bx, by) {
    const sx = bx - ax;
    const sy = by - ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-9) return Infinity; // paralelos
    const t = ((ax - ox) * sy - (ay - oy) * sx) / denom; // distância ao longo do raio
    const u = ((ax - ox) * dy - (ay - oy) * dx) / denom; // posição no segmento [0,1]
    if (t >= 0 && u >= 0 && u <= 1) return t;
    return Infinity;
}

// Projeta o ponto P sobre o segmento (a → b), com o resultado preso (clamp) ao segmento.
// Retorna { t, px, py, dist } onde t ∈ [0,1] é a fração percorrida no segmento.
function projetarNoSegmento(px, py, ax, ay, bx, by) {
    const sx = bx - ax;
    const sy = by - ay;
    const len2 = sx * sx + sy * sy;
    let t = len2 > 0 ? ((px - ax) * sx + (py - ay) * sy) / len2 : 0;
    t = clamp(t, 0, 1);
    const cx = ax + sx * t;
    const cy = ay + sy * t;
    return { t, px: cx, py: cy, dist: Math.hypot(px - cx, py - cy) };
}
