// ============================================================
// Rede neural — o "cérebro" de cada carro
//
// Feedforward simples (totalmente conectada) com uma camada oculta:
//
//   ENTRADAS (8, todas normalizadas em [0, 1]):
//     0..6 - distância lida por cada um dos 7 sensores
//            (0 = parede colada no carro; 1 = nada à vista até o alcance)
//     7    - velocidade atual do carro
//
//   OCULTA (12 neurônios, ativação tanh)
//
//   SAÍDAS (2, ativação tanh, cada uma em [-1, 1]):
//     0 - direção:    < 0 vira à esquerda, > 0 vira à direita
//     1 - acelerador: > 0 acelera, < 0 freia
//
// O genoma é um vetor plano com TODOS os pesos e vieses da rede.
// É ele que o algoritmo genético cruza e muta.
// ============================================================

const N_ENTRADAS = 8;
const N_OCULTA = 12;
const N_SAIDA = 2;

const TAMANHO_GENOMA =
    N_ENTRADAS * N_OCULTA + N_OCULTA +   // entradas → oculta + vieses da oculta
    N_OCULTA * N_SAIDA + N_SAIDA;        // oculta → saída + vieses da saída

// Cria um genoma aleatório (pesos em [-1, 1]).
function gerarGenoma() {
    const genes = new Array(TAMANHO_GENOMA);
    for (let i = 0; i < TAMANHO_GENOMA; i++) genes[i] = Math.random() * 2 - 1;
    return genes;
}

// Propaga as entradas pela rede e devolve [direcao, acelerador].
function decidir(genes, entradas) {
    let idx = 0;

    const oculta = new Array(N_OCULTA);
    for (let h = 0; h < N_OCULTA; h++) {
        let soma = 0;
        for (let i = 0; i < N_ENTRADAS; i++) soma += entradas[i] * genes[idx++];
        soma += genes[idx++]; // viés
        oculta[h] = Math.tanh(soma);
    }

    const saidas = new Array(N_SAIDA);
    for (let s = 0; s < N_SAIDA; s++) {
        let soma = 0;
        for (let h = 0; h < N_OCULTA; h++) soma += oculta[h] * genes[idx++];
        soma += genes[idx++]; // viés
        saidas[s] = Math.tanh(soma);
    }
    return saidas;
}
