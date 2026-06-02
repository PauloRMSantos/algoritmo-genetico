// Teste headless: concatena a lógica (sem browser) com a rotina de treino
// num único escopo e roda até concluir ou atingir o limite de gerações.
// Valida que o algoritmo genético converge. Não faz parte da página.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let codigo = '';
for (const f of ['util.js', 'rede-neural.js', 'pistas.js', 'carro.js', 'genetico.js']) {
    codigo += fs.readFileSync(path.join(__dirname, 'js', f), 'utf8') + '\n';
}

codigo += `
const MAX_GER = 400;
let pop = gerarPopulacaoInicial();
for (const c of pop) c.completadas = 0;
let concluido = false, geracao = 0;
const t0 = Date.now();

for (geracao = 1; geracao <= MAX_GER && !concluido; geracao++) {
    for (const c of pop) { c.aptidao = 0; c.completadas = 0; }
    for (const pista of PISTAS) {
        for (const c of pop) posicionarNaPista(c, pista);
        let frames = 0;
        while (pop.some(c => c.vivo && !c.completou) && frames < 4000) {
            for (const c of pop) atualizarCarro(c, pista);
            frames++;
        }
        for (const c of pop) {
            c.aptidao += aptidaoCorrida(c, pista);
            if (c.completou) c.completadas++;
        }
    }
    pop.sort((a, b) => b.aptidao - a.aptidao);
    const campeao = pop[0];
    const completam3 = pop.filter(c => c.completadas === PISTAS.length).length;
    if (geracao % 10 === 0 || completam3 > 0) {
        console.log('Ger ' + geracao + ': melhor apt ' + campeao.aptidao.toFixed(0) +
            ', campeao completou ' + campeao.completadas + '/3, fazem as 3: ' + completam3);
    }
    if (completam3 > 0) { concluido = true; break; }
    pop = proximaGeracao(pop);
}
const seg = ((Date.now() - t0) / 1000).toFixed(1);
if (concluido) console.log('\\n✔ CONCLUIDO na geracao ' + geracao + ' (' + seg + 's).');
else console.log('\\n✗ Nao concluiu em ' + MAX_GER + ' geracoes (' + seg + 's). Melhor: ' + pop[0].completadas + '/3.');
`;

vm.runInNewContext(codigo, { console, Math, Date, Array, Infinity });
