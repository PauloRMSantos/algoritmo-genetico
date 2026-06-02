// ============================================================
// Algoritmo genético
//
//   início
//     gera população inicial
//     repete
//       avalia aptidão (rodando os carros nas pistas)
//       seleciona os melhores (torneio dentro do pool dos melhores)
//       cruza (crossover) os pais
//       muta com taxa BAIXA
//       monta a próxima geração (com elitismo)
//     até o cérebro completar as 3 pistas
//   fim
//
// Os indivíduos que chegam mais longe têm aptidão maior e dominam a
// reprodução; os que vão pior praticamente não deixam descendentes —
// é assim que "punimos" os piores.
// ============================================================

const POPULACAO_TAMANHO = 120;
const POOL_REPRODUCAO = 24;     // só os 24 melhores podem ser pais
const ELITISMO = 8;             // melhores genomas passam intactos
const TAMANHO_TORNEIO = 3;      // pressão seletiva
const TAXA_MUTACAO = 0.04;      // taxa BAIXA de mutação (por gene)
const FORCA_MUTACAO = 0.25;     // intensidade da perturbação gaussiana

function gerarPopulacaoInicial() {
    const pop = [];
    for (let i = 0; i < POPULACAO_TAMANHO; i++) pop.push(gerarCarro());
    return pop;
}

// Seleção por torneio: sorteia TAMANHO_TORNEIO candidatos do pool e
// devolve o de maior aptidão.
function selecionar(pool) {
    let melhor = pool[aleatorioInt(0, pool.length - 1)];
    for (let i = 1; i < TAMANHO_TORNEIO; i++) {
        const c = pool[aleatorioInt(0, pool.length - 1)];
        if (c.aptidao > melhor.aptidao) melhor = c;
    }
    return melhor;
}

// Crossover uniforme: cada gene do filho vem (aleatoriamente) de um dos pais.
function crossover(genesPai, genesMae) {
    const filho = new Array(TAMANHO_GENOMA);
    for (let i = 0; i < TAMANHO_GENOMA; i++) {
        filho[i] = Math.random() < 0.5 ? genesPai[i] : genesMae[i];
    }
    return filho;
}

// Mutação: com probabilidade TAXA_MUTACAO por gene, soma ruído gaussiano.
function mutar(genes) {
    for (let i = 0; i < genes.length; i++) {
        if (Math.random() < TAXA_MUTACAO) genes[i] += gaussiana() * FORCA_MUTACAO;
    }
    return genes;
}

// Monta a próxima geração a partir da população já avaliada (com .aptidao).
function proximaGeracao(populacao) {
    populacao.sort((a, b) => b.aptidao - a.aptidao);

    const nova = [];
    // Elitismo: os melhores cérebros seguem sem alteração.
    for (let i = 0; i < ELITISMO; i++) nova.push(gerarCarro(populacao[i].genes.slice()));

    // Resto: filhos dos melhores (pool de reprodução).
    const pool = populacao.slice(0, POOL_REPRODUCAO);
    while (nova.length < POPULACAO_TAMANHO) {
        const pai = selecionar(pool);
        const mae = selecionar(pool);
        nova.push(gerarCarro(mutar(crossover(pai.genes, mae.genes))));
    }
    return nova;
}
