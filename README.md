# 🏎️ Carro-IA

Carros que aprendem a dirigir sozinhos usando **algoritmo genético** + **rede neural** e **sensores de distância**, tudo rodando no navegador com Canvas.

## Como rodar

O projeto é só HTML, CSS e JavaScript — não precisa instalar nada.

### Opção 1 — Abrir direto

Abra o arquivo `index.html` no navegador (clique duas vezes ou arraste para a janela).

### Opção 2 — Servidor local (recomendado)

Alguns navegadores bloqueiam scripts ao abrir o arquivo direto. Se isso acontecer, suba um servidor simples na pasta do projeto:

```bash
# Python 3
python3 -m http.server 8000
```

Depois acesse: http://localhost:8000

## Como usar

1. Clique em **▶ Iniciar treino** e acompanhe os carros evoluindo a cada geração.
2. Ajuste a **velocidade da simulação** para treinar mais rápido.
3. Quando houver um cérebro treinado, use **🚗 Dirigir nesta pista** ou **🏁 Testar nas 3 pistas**.
4. Você pode **💾 salvar** o cérebro em `.json` e **📂 carregar** depois.

## Teste headless (opcional)

Valida, sem navegador, que o algoritmo genético converge:

```bash
node teste-treino.js
```
