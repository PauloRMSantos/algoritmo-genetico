// ============================================================
// Pistas
//
// Cada pista é definida por uma LINHA CENTRAL (lista de pontos) e uma
// LARGURA. A partir disso a geometria é construída automaticamente:
//
//   - parede esquerda e direita (deslocando a linha central para os lados)
//   - segmentos de parede usados pelos sensores e pela colisão
//   - comprimentos acumulados, para medir o PROGRESSO do carro
//
// As pistas são ABERTAS (vão do início ao fim), pois o objetivo é
// "ir do início ao fim". Há 3 pistas com traçados bem diferentes para
// forçar o cérebro a generalizar, não decorar uma só.
// ============================================================

// --- Definições das 3 pistas (linha central + largura) ---------------------
const DEFINICOES_PISTAS = [
    {
        nome: 'Pista 1 — Curvas suaves',
        largura: 90,
        pontos: [
            { x: 120, y: 480 }, { x: 260, y: 470 }, { x: 400, y: 430 },
            { x: 520, y: 340 }, { x: 600, y: 250 }, { x: 700, y: 200 },
            { x: 820, y: 220 }, { x: 900, y: 320 }, { x: 880, y: 440 },
            { x: 760, y: 500 }, { x: 620, y: 510 }
        ]
    },
    {
        nome: 'Pista 2 — Zigue-zague',
        largura: 80,
        pontos: [
            { x: 100, y: 120 }, { x: 250, y: 160 }, { x: 320, y: 300 },
            { x: 220, y: 420 }, { x: 300, y: 540 }, { x: 480, y: 540 },
            { x: 560, y: 400 }, { x: 470, y: 280 }, { x: 560, y: 160 },
            { x: 740, y: 150 }, { x: 840, y: 280 }, { x: 800, y: 460 },
            { x: 900, y: 540 }
        ]
    },
    {
        // Serpentina: três passagens horizontais ligadas por curvas em U.
        // As passagens ficam ~190px afastadas (largura é só 84), então
        // trechos distintos nunca se aproximam — o carro não tem como
        // "atravessar" de um corredor para outro.
        nome: 'Pista 3 — Serpentina',
        largura: 84,
        pontos: [
            { x: 120, y: 150 }, { x: 320, y: 150 }, { x: 520, y: 150 },
            { x: 700, y: 165 }, { x: 840, y: 235 }, { x: 850, y: 350 },
            { x: 760, y: 360 }, { x: 560, y: 350 }, { x: 360, y: 350 },
            { x: 185, y: 360 }, { x: 110, y: 445 }, { x: 135, y: 540 },
            { x: 320, y: 540 }, { x: 520, y: 540 }, { x: 740, y: 540 }
        ]
    }
];

// Constrói toda a geometria de uma pista a partir da sua definição.
function construirPista(def) {
    const pts = def.pontos;
    const meia = def.largura / 2;
    const n = pts.length;

    const esquerda = [];
    const direita = [];
    for (let i = 0; i < n; i++) {
        // Direção local (média do segmento que chega e do que sai do ponto).
        const ant = pts[Math.max(0, i - 1)];
        const prox = pts[Math.min(n - 1, i + 1)];
        let dx = prox.x - ant.x;
        let dy = prox.y - ant.y;
        const m = Math.hypot(dx, dy) || 1;
        dx /= m; dy /= m;
        // Normal (perpendicular à direção).
        const nx = -dy, ny = dx;
        esquerda.push({ x: pts[i].x + nx * meia, y: pts[i].y + ny * meia });
        direita.push({ x: pts[i].x - nx * meia, y: pts[i].y - ny * meia });
    }

    // Segmentos de parede (para sensores e colisão visual).
    const paredes = [];
    for (let i = 0; i < n - 1; i++) {
        paredes.push({ ax: esquerda[i].x, ay: esquerda[i].y, bx: esquerda[i + 1].x, by: esquerda[i + 1].y });
        paredes.push({ ax: direita[i].x, ay: direita[i].y, bx: direita[i + 1].x, by: direita[i + 1].y });
    }
    // "Tampas" no início e no fim, para o carro enxergar parede atrás/à frente.
    paredes.push({ ax: esquerda[0].x, ay: esquerda[0].y, bx: direita[0].x, by: direita[0].y });
    paredes.push({ ax: esquerda[n - 1].x, ay: esquerda[n - 1].y, bx: direita[n - 1].x, by: direita[n - 1].y });

    // Comprimentos acumulados da linha central (para medir progresso).
    const acumulado = [0];
    for (let i = 1; i < n; i++) {
        acumulado.push(acumulado[i - 1] + distancia(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y));
    }
    const comprimento = acumulado[n - 1];

    // Ângulo inicial: apontando do primeiro ponto para o segundo.
    const anguloInicial = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);

    return {
        nome: def.nome,
        centro: pts,
        esquerda, direita, paredes,
        acumulado, comprimento,
        meiaLargura: meia,
        anguloInicial,
        inicio: { x: pts[0].x, y: pts[0].y },
        fim: { x: pts[n - 1].x, y: pts[n - 1].y }
    };
}

// Projeta o carro na linha central e devolve:
//   progresso - distância percorrida ao longo da pista (em pixels de mundo)
//   lateral   - distância perpendicular até o centro (0 = no meio da pista)
// Se |lateral| > meiaLargura, o carro saiu da pista.
function projetarNaPista(pista, x, y) {
    const pts = pista.centro;
    let melhorDist = Infinity;
    let progresso = 0;
    let lateral = 0;
    for (let i = 0; i < pts.length - 1; i++) {
        const p = projetarNoSegmento(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        if (p.dist < melhorDist) {
            melhorDist = p.dist;
            const segLen = pista.acumulado[i + 1] - pista.acumulado[i];
            progresso = pista.acumulado[i] + p.t * segLen;
            lateral = p.dist;
        }
    }
    return { progresso, lateral };
}

// Constrói todas as pistas uma vez.
const PISTAS = DEFINICOES_PISTAS.map(construirPista);
