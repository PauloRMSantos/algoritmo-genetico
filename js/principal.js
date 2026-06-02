// ============================================================
// Orquestração: loop principal, treino, demonstração e interface
//
// TREINO: a cada geração, TODA a população é avaliada nas 3 pistas em
// sequência. A aptidão de cada carro é a SOMA do desempenho nas três.
// Assim, só sobrevivem cérebros que generalizam — não os que decoram
// uma pista. O treino termina quando um indivíduo completa as 3 pistas.
//
// DIRIGIR: com um cérebro treinado (ou carregado de arquivo), você
// escolhe a pista e assiste o carro ir do início ao fim sozinho.
// ============================================================

const CHAVE_STORAGE = 'carro-ia-cerebro';

// --- Estado global ----------------------------------------------------------
let tela, ctx, LARGURA, ALTURA;
let modo = 'ocioso';            // 'ocioso' | 'treino' | 'dirigir'
let treinando = false;
let velocidadeSim = 4;

// Treino
let populacao = [];
let geracao = 0;
let pistaAvaliacao = 0;         // índice da pista sendo avaliada na geração
let pistaAtual = null;
let melhorAptidaoTotal = 0;
let melhorAptidaoGeracao = 0;
let concluido = false;

// Cérebro campeão (vetor de genes) — salvo e usado para dirigir
let cerebroSalvo = null;

// Demonstração (dirigir / testar)
let pilotoCarro = null;
let filaPistas = [];
let resultadosTeste = [];
let mensagemDemo = '';

// Transformação de câmera (mundo → tela) para a pista atual
let view = { escala: 1, ox: 0, oy: 0 };

// ============================================================
// Câmera: enquadra a pista inteira no canvas
// ============================================================
function configurarView(pista) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pista.esquerda.concat(pista.direita)) {
        minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
    }
    const pad = 40;
    const larg = maxX - minX, alt = maxY - minY;
    const escala = Math.min((LARGURA - 2 * pad) / larg, (ALTURA - 2 * pad) / alt);
    const ox = (LARGURA - larg * escala) / 2 - minX * escala;
    const oy = (ALTURA - alt * escala) / 2 - minY * escala;
    view = { escala, ox, oy };
}

function aplicarView() { ctx.setTransform(view.escala, 0, 0, view.escala, view.ox, view.oy); }
function resetarView() { ctx.setTransform(1, 0, 0, 1, 0, 0); }

// ============================================================
// TREINO
// ============================================================
function iniciarTreino() {
    populacao = gerarPopulacaoInicial();
    geracao = 1;
    melhorAptidaoTotal = 0;
    melhorAptidaoGeracao = 0;
    concluido = false;
    pistaAvaliacao = 0;
    pistaAtual = PISTAS[0];
    configurarView(pistaAtual);
    for (const c of populacao) { c.aptidao = 0; c.completadas = 0; posicionarNaPista(c, pistaAtual); }
    modo = 'treino';
    treinando = true;
    atualizarBotoes();
}

// Encerrou a corrida na pista atual: soma a aptidão e passa para a próxima
// pista — ou finaliza a geração se as 3 já foram avaliadas.
function finalizarCorridaPista() {
    for (const c of populacao) {
        c.aptidao += aptidaoCorrida(c, pistaAtual);
        if (c.completou) c.completadas++;
    }
    pistaAvaliacao++;
    if (pistaAvaliacao < PISTAS.length) {
        pistaAtual = PISTAS[pistaAvaliacao];
        configurarView(pistaAtual);
        for (const c of populacao) posicionarNaPista(c, pistaAtual);
    } else {
        fimDaGeracao();
    }
}

function fimDaGeracao() {
    populacao.sort((a, b) => b.aptidao - a.aptidao);
    const campeao = populacao[0];
    melhorAptidaoGeracao = campeao.aptidao;
    if (campeao.aptidao > melhorAptidaoTotal) melhorAptidaoTotal = campeao.aptidao;

    // Guarda sempre o melhor cérebro até agora (auto-save).
    cerebroSalvo = campeao.genes.slice();
    salvarLocal();

    console.log(`[Carro-IA] Geração ${geracao} — melhor aptidão ${campeao.aptidao.toFixed(0)}, ` +
                `pistas completas pelo campeão: ${campeao.completadas}/${PISTAS.length}`);

    // Projeto concluído? Algum indivíduo terminou as 3 pistas.
    const solucionador = populacao.find(c => c.completadas === PISTAS.length);
    if (solucionador) {
        cerebroSalvo = solucionador.genes.slice();
        salvarLocal();
        concluido = true;
        treinando = false;
        modo = 'ocioso';
        atualizarBotoes();
        return;
    }

    // Evolui para a próxima geração.
    populacao = proximaGeracao(populacao);
    geracao++;
    pistaAvaliacao = 0;
    pistaAtual = PISTAS[0];
    configurarView(pistaAtual);
    for (const c of populacao) { c.aptidao = 0; c.completadas = 0; posicionarNaPista(c, pistaAtual); }
}

function passoTreino() {
    const algumAtivo = populacao.some(c => c.vivo && !c.completou);
    if (algumAtivo) {
        for (const c of populacao) atualizarCarro(c, pistaAtual);
    } else {
        finalizarCorridaPista();
    }
}

// ============================================================
// DIRIGIR / TESTAR (demonstração com o cérebro treinado)
// ============================================================
function iniciarDemo(indices) {
    if (!cerebroSalvo) {
        mensagemDemo = 'Nenhum cérebro treinado. Treine primeiro ou carregue um arquivo.';
        return;
    }
    treinando = false;
    modo = 'dirigir';
    filaPistas = indices.slice();
    resultadosTeste = [];
    mensagemDemo = '';
    proximaPistaDemo();
    atualizarBotoes();
}

function proximaPistaDemo() {
    if (filaPistas.length === 0) {
        pilotoCarro = null;
        modo = 'ocioso';
        const ok = resultadosTeste.filter(r => r.ok).length;
        mensagemDemo = `Resultado: ${ok}/${resultadosTeste.length} pistas concluídas — ` +
            resultadosTeste.map(r => `${r.nome.split('—')[0].trim()}: ${r.ok ? '✔' : '✗'}`).join('  |  ');
        atualizarBotoes();
        return;
    }
    const idx = filaPistas.shift();
    pistaAtual = PISTAS[idx];
    configurarView(pistaAtual);
    pilotoCarro = gerarCarro(cerebroSalvo.slice());
    posicionarNaPista(pilotoCarro, pistaAtual);
}

function passoDemo() {
    if (!pilotoCarro) return;
    if (pilotoCarro.vivo && !pilotoCarro.completou) {
        atualizarCarro(pilotoCarro, pistaAtual);
    } else {
        resultadosTeste.push({ nome: pistaAtual.nome, ok: pilotoCarro.completou });
        proximaPistaDemo();
    }
}

// ============================================================
// Salvar / carregar cérebro
// ============================================================
function salvarLocal() {
    try { localStorage.setItem(CHAVE_STORAGE, JSON.stringify(cerebroSalvo)); } catch (e) {}
}

function carregarLocal() {
    try {
        const dado = localStorage.getItem(CHAVE_STORAGE);
        if (dado) cerebroSalvo = JSON.parse(dado);
    } catch (e) {}
}

function baixarCerebro() {
    if (!cerebroSalvo) { mensagemDemo = 'Nada para salvar ainda.'; return; }
    const conteudo = JSON.stringify({
        tipo: 'carro-ia-cerebro',
        entradas: N_ENTRADAS, oculta: N_OCULTA, saidas: N_SAIDA,
        genes: cerebroSalvo
    });
    const blob = new Blob([conteudo], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'carro-cerebro.json';
    a.click();
    URL.revokeObjectURL(a.href);
}

function carregarArquivo(arquivo) {
    const leitor = new FileReader();
    leitor.onload = () => {
        try {
            const obj = JSON.parse(leitor.result);
            const genes = Array.isArray(obj) ? obj : obj.genes;
            if (!Array.isArray(genes) || genes.length !== TAMANHO_GENOMA) {
                mensagemDemo = 'Arquivo inválido (tamanho do genoma não confere).';
                return;
            }
            cerebroSalvo = genes;
            salvarLocal();
            mensagemDemo = 'Cérebro carregado! Escolha uma pista e clique em Dirigir.';
            atualizarBotoes();
        } catch (e) {
            mensagemDemo = 'Não foi possível ler o arquivo.';
        }
    };
    leitor.readAsText(arquivo);
}

// ============================================================
// Renderização
// ============================================================
function desenharPista(pista) {
    // Asfalto: polígono entre as paredes esquerda e direita.
    ctx.beginPath();
    ctx.moveTo(pista.esquerda[0].x, pista.esquerda[0].y);
    for (const p of pista.esquerda) ctx.lineTo(p.x, p.y);
    for (let i = pista.direita.length - 1; i >= 0; i--) ctx.lineTo(pista.direita[i].x, pista.direita[i].y);
    ctx.closePath();
    ctx.fillStyle = '#2c2f36';
    ctx.fill();

    // Faixa central tracejada.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2 / view.escala;
    ctx.setLineDash([10 / view.escala, 12 / view.escala]);
    ctx.beginPath();
    ctx.moveTo(pista.centro[0].x, pista.centro[0].y);
    for (const p of pista.centro) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Paredes.
    ctx.strokeStyle = '#f1c40f';
    ctx.lineWidth = 3 / view.escala;
    for (const lado of [pista.esquerda, pista.direita]) {
        ctx.beginPath();
        ctx.moveTo(lado[0].x, lado[0].y);
        for (const p of lado) ctx.lineTo(p.x, p.y);
        ctx.stroke();
    }

    // Largada (verde) e chegada (vermelho).
    desenharBarreira(pista.esquerda[0], pista.direita[0], '#2ecc71');
    const n = pista.esquerda.length - 1;
    desenharBarreira(pista.esquerda[n], pista.direita[n], '#e74c3c');
}

function desenharBarreira(a, b, cor) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = 5 / view.escala;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
}

function desenharSensores(carro) {
    ctx.lineWidth = 1.2 / view.escala;
    for (let i = 0; i < SENSOR_ANGULOS.length; i++) {
        const a = carro.angulo + SENSOR_ANGULOS[i];
        const d = carro.leituras[i] !== undefined ? carro.leituras[i] : ALCANCE_SENSOR;
        const ex = carro.x + Math.cos(a) * d;
        const ey = carro.y + Math.sin(a) * d;
        const perto = d < ALCANCE_SENSOR * 0.4;
        ctx.strokeStyle = perto ? 'rgba(231,76,60,0.8)' : 'rgba(46,204,113,0.5)';
        ctx.beginPath();
        ctx.moveTo(carro.x, carro.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
    }
}

function desenharCarro(carro, cor, alpha) {
    ctx.save();
    ctx.translate(carro.x, carro.y);
    ctx.rotate(carro.angulo);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = cor;
    ctx.fillRect(-CARRO_COMP / 2, -CARRO_LARG / 2, CARRO_COMP, CARRO_LARG);
    // Frente do carro (indica o sentido).
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(CARRO_COMP / 2 - 4, -CARRO_LARG / 2, 4, CARRO_LARG);
    ctx.restore();
    ctx.globalAlpha = 1;
}

// Líder da população: o vivo que está mais à frente (maior progresso).
function encontrarLider() {
    let lider = null;
    for (const c of populacao) {
        if (!c.vivo || c.completou) continue;
        if (!lider || c.progresso > lider.progresso) lider = c;
    }
    return lider;
}

function renderizar() {
    resetarView();
    ctx.clearRect(0, 0, LARGURA, ALTURA);
    if (!pistaAtual) return;

    aplicarView();
    desenharPista(pistaAtual);

    if (modo === 'treino') {
        // Mortos esmaecidos, vivos em destaque.
        const vivos = populacao.filter(c => c.vivo && !c.completou);
        const alpha = vivos.length > 0 ? Math.max(0.12, 0.7 / Math.sqrt(vivos.length)) : 0;
        for (const c of populacao) {
            if (c.completou) desenharCarro(c, '#2ecc71', 0.9);
            else if (!c.vivo) desenharCarro(c, '#555', 0.06);
        }
        for (const c of vivos) desenharCarro(c, '#3498db', alpha);
        const lider = encontrarLider();
        if (lider) { desenharSensores(lider); desenharCarro(lider, '#f39c12', 1); }
    } else if (pilotoCarro) {
        desenharSensores(pilotoCarro);
        const cor = pilotoCarro.completou ? '#2ecc71' : (pilotoCarro.vivo ? '#f39c12' : '#e74c3c');
        desenharCarro(pilotoCarro, cor, 1);
    }

    resetarView();
}

// ============================================================
// Interface (HUD e botões)
// ============================================================
function texto(id, v) { const e = document.getElementById(id); if (e) e.textContent = v; }

function atualizarHUD() {
    texto('estGeracao', geracao);
    if (modo === 'treino') {
        const vivos = populacao.filter(c => c.vivo && !c.completou).length;
        texto('estVivos', `${vivos} / ${populacao.length}`);
        const barra = document.getElementById('barraVivos');
        if (barra) barra.style.width = `${(vivos / populacao.length) * 100}%`;
        texto('estPista', `${pistaAtual.nome} (${pistaAvaliacao + 1}/${PISTAS.length})`);
        const completos = populacao.filter(c => c.completou).length;
        texto('estCompletos', completos);
    } else if (modo === 'dirigir' && pilotoCarro) {
        texto('estVivos', '1 / 1');
        texto('estPista', pistaAtual.nome);
        const frac = (pilotoCarro.progresso / pistaAtual.comprimento) * 100;
        texto('estCompletos', `${frac.toFixed(0)}% do percurso`);
        const barra = document.getElementById('barraVivos');
        if (barra) barra.style.width = `${clamp(frac, 0, 100)}%`;
    }
    texto('estMelhorGer', melhorAptidaoGeracao.toFixed(0));
    texto('estMelhorTotal', melhorAptidaoTotal.toFixed(0));

    const status = document.getElementById('status');
    if (status) {
        if (concluido) {
            status.textContent = `✔ PROJETO CONCLUÍDO na geração ${geracao}! O cérebro completa as 3 pistas.`;
            status.className = 'status ok';
        } else if (mensagemDemo) {
            status.textContent = mensagemDemo;
            status.className = 'status';
        } else if (modo === 'treino') {
            status.textContent = `Treinando… avaliando ${pistaAtual.nome}`;
            status.className = 'status';
        } else if (modo === 'dirigir') {
            status.textContent = `Dirigindo: ${pistaAtual ? pistaAtual.nome : ''}`;
            status.className = 'status';
        } else {
            status.textContent = cerebroSalvo ? 'Cérebro pronto. Escolha uma pista e dirija.' : 'Pronto para treinar.';
            status.className = 'status';
        }
    }
}

function atualizarBotoes() {
    const btnTreinar = document.getElementById('btnTreinar');
    if (btnTreinar) btnTreinar.textContent = treinando ? '⏸ Pausar treino' : (populacao.length ? '▶ Continuar treino' : '▶ Iniciar treino');
    const temCerebro = !!cerebroSalvo;
    for (const id of ['btnDirigir', 'btnTestar', 'btnSalvar']) {
        const b = document.getElementById(id);
        if (b) b.disabled = !temCerebro;
    }
}

// ============================================================
// Loop principal
// ============================================================
function passo() {
    requestAnimationFrame(passo);
    if (modo === 'treino' && treinando && !concluido) {
        for (let i = 0; i < velocidadeSim; i++) {
            passoTreino();
            if (concluido) break;
        }
    } else if (modo === 'dirigir') {
        for (let i = 0; i < velocidadeSim; i++) {
            if (modo !== 'dirigir') break;
            passoDemo();
        }
    }
    renderizar();
    atualizarHUD();
}

// ============================================================
// Inicialização
// ============================================================
function iniciar() {
    tela = document.getElementById('tela');
    ctx = tela.getContext('2d');
    LARGURA = tela.width;
    ALTURA = tela.height;

    carregarLocal();

    // Pré-visualiza a primeira pista mesmo sem treinar.
    pistaAtual = PISTAS[0];
    configurarView(pistaAtual);

    // Botões
    document.getElementById('btnTreinar').addEventListener('click', () => {
        if (concluido) return;
        if (!populacao.length) iniciarTreino();
        else if (modo !== 'treino') { modo = 'treino'; treinando = true; pistaAtual = PISTAS[pistaAvaliacao]; configurarView(pistaAtual); }
        else treinando = !treinando;
        atualizarBotoes();
    });

    document.getElementById('btnReiniciar').addEventListener('click', () => {
        populacao = []; geracao = 0; concluido = false; treinando = false;
        melhorAptidaoTotal = 0; melhorAptidaoGeracao = 0;
        modo = 'ocioso'; pilotoCarro = null; mensagemDemo = '';
        pistaAtual = PISTAS[0]; configurarView(pistaAtual);
        atualizarBotoes();
    });

    document.getElementById('btnDirigir').addEventListener('click', () => {
        const idx = parseInt(document.getElementById('seletorPista').value);
        iniciarDemo([idx]);
    });

    document.getElementById('btnTestar').addEventListener('click', () => {
        iniciarDemo([0, 1, 2]);
    });

    document.getElementById('btnSalvar').addEventListener('click', baixarCerebro);

    document.getElementById('arquivoCarregar').addEventListener('change', (e) => {
        if (e.target.files[0]) carregarArquivo(e.target.files[0]);
    });

    const slider = document.getElementById('velocidadeSim');
    const label = document.getElementById('velocidadeSimLabel');
    slider.addEventListener('input', () => {
        velocidadeSim = parseInt(slider.value);
        label.textContent = `${velocidadeSim}×`;
    });

    document.getElementById('seletorPista').addEventListener('change', (e) => {
        if (modo === 'ocioso') {
            pistaAtual = PISTAS[parseInt(e.target.value)];
            configurarView(pistaAtual);
        }
    });

    atualizarBotoes();
    requestAnimationFrame(passo);
}

window.addEventListener('DOMContentLoaded', iniciar);
