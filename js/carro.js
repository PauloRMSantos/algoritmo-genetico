// ============================================================
// Carro
//
// Cada carro tem um genoma (cérebro), física simples (posição, ângulo,
// velocidade) e um conjunto de SENSORES que medem a distância até as
// paredes da pista — exatamente a ideia dos sensores do projeto do
// dinossauro, só que agora em várias direções ao redor do carro.
// ============================================================

// --- Sensores ---------------------------------------------------------------
// 7 raios distribuídos num leque à frente do carro (em graus, relativos ao
// sentido em que o carro aponta). Devem ser 7 para casar com N_ENTRADAS - 1.
const SENSOR_ANGULOS = [-90, -55, -25, 0, 25, 55, 90].map(g => g * Math.PI / 180);
const ALCANCE_SENSOR = 200;       // até onde cada sensor enxerga (pixels)

// --- Física -----------------------------------------------------------------
const VEL_MAXIMA = 4.6;
const ACELERACAO = 0.22;
const ATRITO = 0.94;
const VIRADA_MAX = 0.075;          // rad por frame (na velocidade máxima)
const RAIO_CARRO = 7;              // usado na colisão com a borda da pista
const CARRO_COMP = 20;
const CARRO_LARG = 11;

// --- Limites de uma corrida -------------------------------------------------
const FRAMES_SEM_PROGRESSO = 90;   // trava parado/andando em círculo → morre
const PROGRESSO_MINIMO = 0.5;      // ganho mínimo de progresso para "contar"

function gerarCarro(genes) {
    return {
        genes: genes || gerarGenoma(),
        x: 0, y: 0,
        angulo: 0,
        velocidade: 0,
        vivo: true,
        completou: false,
        progresso: 0,           // progresso na corrida atual
        progressoMax: 0,
        framesSemProgresso: 0,
        tempo: 0,               // frames vividos na corrida atual
        leituras: [],           // distâncias dos sensores (para desenho)
        aptidao: 0              // aptidão ACUMULADA entre as pistas avaliadas
    };
}

// Coloca o carro na largada de uma pista e zera o estado da corrida.
function posicionarNaPista(carro, pista) {
    carro.x = pista.inicio.x;
    carro.y = pista.inicio.y;
    carro.angulo = pista.anguloInicial;
    carro.velocidade = 0;
    carro.vivo = true;
    carro.completou = false;
    carro.progresso = 0;
    carro.progressoMax = 0;
    carro.framesSemProgresso = 0;
    carro.tempo = 0;
    carro.leituras = SENSOR_ANGULOS.map(() => ALCANCE_SENSOR);
}

// Lê todos os sensores: para cada raio, a distância até a parede mais próxima.
function lerSensores(carro, pista) {
    const leituras = new Array(SENSOR_ANGULOS.length);
    for (let s = 0; s < SENSOR_ANGULOS.length; s++) {
        const a = carro.angulo + SENSOR_ANGULOS[s];
        const dx = Math.cos(a), dy = Math.sin(a);
        let menor = ALCANCE_SENSOR;
        for (const p of pista.paredes) {
            const t = intersecaoRaioSegmento(carro.x, carro.y, dx, dy, p.ax, p.ay, p.bx, p.by);
            if (t < menor) menor = t;
        }
        leituras[s] = menor;
    }
    return leituras;
}

// Avança um frame do carro nesta pista.
function atualizarCarro(carro, pista) {
    if (!carro.vivo || carro.completou) return;

    // --- Sensores → entradas da rede ---
    carro.leituras = lerSensores(carro, pista);
    const entradas = new Array(N_ENTRADAS);
    for (let i = 0; i < SENSOR_ANGULOS.length; i++) {
        entradas[i] = carro.leituras[i] / ALCANCE_SENSOR;       // 0..1
    }
    entradas[N_ENTRADAS - 1] = carro.velocidade / VEL_MAXIMA;   // 0..1

    // --- Decisão da rede ---
    const [direcao, acelerador] = decidir(carro.genes, entradas);

    // --- Física ---
    carro.velocidade += acelerador * ACELERACAO;
    carro.velocidade *= ATRITO;
    carro.velocidade = clamp(carro.velocidade, 0, VEL_MAXIMA); // só anda para frente

    // Só consegue virar de verdade se estiver em movimento.
    const fator = carro.velocidade / VEL_MAXIMA;
    carro.angulo += direcao * VIRADA_MAX * fator;

    carro.x += Math.cos(carro.angulo) * carro.velocidade;
    carro.y += Math.sin(carro.angulo) * carro.velocidade;
    carro.tempo++;

    // --- Progresso e colisão ---
    const proj = projetarNaPista(pista, carro.x, carro.y);
    carro.progresso = proj.progresso;

    // Saiu da pista (lateral além da borda)? Morre.
    if (proj.lateral > pista.meiaLargura - RAIO_CARRO) {
        carro.vivo = false;
        return;
    }

    // Chegou ao fim?
    if (carro.progresso >= pista.comprimento - pista.meiaLargura) {
        carro.completou = true;
        carro.progresso = pista.comprimento;
        return;
    }

    // Controle de estagnação: pune quem trava ou anda em círculos.
    if (carro.progresso > carro.progressoMax + PROGRESSO_MINIMO) {
        carro.progressoMax = carro.progresso;
        carro.framesSemProgresso = 0;
    } else {
        carro.framesSemProgresso++;
        if (carro.framesSemProgresso > FRAMES_SEM_PROGRESSO) carro.vivo = false;
    }
}

// Aptidão de UMA corrida (numa pista). Soma-se entre as pistas.
//   - progresso é o que mais importa (quem foi mais longe vence)
//   - bônus grande por completar
//   - completar rápido vale um pouco mais (incentiva velocidade)
function aptidaoCorrida(carro, pista) {
    const fracao = carro.progresso / pista.comprimento; // 0..1
    let pontos = fracao * 1000;
    if (carro.completou) {
        pontos += 1000;                          // bônus por chegar ao fim
        pontos += Math.max(0, 600 - carro.tempo); // bônus por ser rápido
    }
    return pontos;
}
