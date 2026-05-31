# Pokédex — Equipe Caio

Galeria de Pokémon (Pokédex) construída com **HTML + CSS3 puro + JavaScript vanilla**, consumindo a [PokeAPI](https://pokeapi.co) via `fetch()`. Projeto acadêmico da **UniFECAF** (Parte Prática).

Os **cards são 100% dinâmicos**: o HTML entrega apenas um container vazio (`<div id="pokemon-grid">`) e todo o conteúdo é gerado em JavaScript com `document.createElement` + `append`, usando os dados retornados pela API.

---

## Como rodar

### Opção 1 — Servidor Node (zero dependências)

Não precisa instalar nada além do [Node.js](https://nodejs.org). O `server.js` usa apenas módulos nativos (`http`, `fs`, `path`).

```bash
cd Caio
node server.js
```

Abra no navegador: **http://localhost:5501**

Para parar: `Ctrl + C`.

### Opção 2 — Live Server (VS Code)

Abra a pasta `Caio` no VS Code, instale a extensão **Live Server** e clique em **"Go Live"**. O projeto foi pensado para a porta **5501** (a mesma do `server.js`), mas funciona em qualquer porta.

> Dica: por usar `fetch()` para uma API externa, prefira servir via HTTP (uma das opções acima) em vez de abrir o `index.html` direto pelo `file://`.

---

## Estrutura de arquivos

```
Caio/
├── index.html        # marcação semântica; container vazio para os cards
├── css/
│   └── styles.css    # CSS3 puro (sem frameworks): @layer, tokens, grid, animações
├── js/
│   └── app.js        # fetch da PokeAPI, criação dos cards, busca/filtro, modal
├── server.js         # servidor estático Node (http/fs/path) na porta 5501
└── README.txt
```

---

## Funcionalidades

- **Consumo da PokeAPI em 2 passos** com `fetch()`:
  1. `GET /pokemon?limit=24&offset=0` → lista (nome + url).
  2. `Promise.all` dos detalhes de cada Pokémon (id, tipos, sprites, stats, habilidades).
- **Imagem de alta qualidade**: `sprites.other["official-artwork"].front_default` (com _fallback_ para o sprite simples e placeholder em caso de erro).
- **Cards dinâmicos** com nome (capitalizado), número estilo Pokédex (`#0001`), ilustração oficial sobre um disco/halo da cor do tipo, **badges de tipo coloridos**, altura e peso.
- **Busca** por nome ou número e **filtro por tipo** (dropdown + chips).
- **Paginação** com botão "Carregar mais" (`offset += limit`, acumulando no grid).
- **Estado de carregamento** (skeleton com efeito _shimmer_) e **estado de erro** (banner com botão "Tentar novamente") tratados.
- **Modal de detalhe** (diferencial): atributos base em **barras CSS animadas** (HP, Ataque, Defesa, etc.), altura, peso, experiência base e habilidades.

---

## Destaques de CSS3 puro

- **`@layer`** (reset, tokens, base, components, utilities) para uma cascata previsível, sem `!important`.
- **Design tokens** em `:root` (cores, espaçamento, raios, sombras) e **tipografia fluida** com `clamp()`.
- **Grid responsivo** com `repeat(auto-fill, minmax())` e **container queries** (`@container`) nos cards.
- **`color-mix()`** (espaço `oklch`/`srgb`) para realces derivados da cor do tipo.
- **Microinterações**: hover com **tilt 3D** (`perspective` + `rotateX/Y`), halo radial, efeito _spotlight_ com `:has()`.
- **Animações**: entrada dos cards com _stagger_, _shimmer_ no skeleton, barras de stats, **scroll-driven animations** (`animation-timeline: view()`) como _progressive enhancement_.
- **Efeitos**: gradientes (linear/radial/conic), **`backdrop-filter`** (glass), `@property` para animar `--angle`/`--shimmer`, sombras em camadas.
- **Acessibilidade**: `:focus-visible`, navegação por teclado, `aria-label`, `alt` nas imagens, contraste adequado e **`prefers-reduced-motion`** para desligar animações.
- **Responsivo mobile-first** (testado em ~360px, ~768px e ~1200px+), sem scroll horizontal.

---

## Créditos

- Dados e sprites: **[PokeAPI](https://pokeapi.co)** — API pública, gratuita e sem token.
- Pokémon © Nintendo / Game Freak / The Pokémon Company. Uso estritamente educacional.
- Desenvolvimento: **Equipe Caio** — UniFECAF.
