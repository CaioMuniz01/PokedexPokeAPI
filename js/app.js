/* =========================================================================
   POKÉDEX — Equipe Caio  (JavaScript VANILLA, sem bibliotecas)
   - Consome a PokeAPI com fetch() em 2 passos (lista -> detalhes).
   - Cria os cards 100% via document.createElement + append (nada estático no HTML).
   - Trata loading (skeleton) e erro (falha de rede).
   - Busca por nome/nº, filtro por tipo e paginação por offset/limit.
   - Modal de detalhe com stats em barras, altura, peso e habilidades.
   ========================================================================= */

"use strict";

/* ---------------------------------------------------------------
   CONFIGURAÇÃO
   --------------------------------------------------------------- */
const API = "https://pokeapi.co/api/v2";
const PAGE_SIZE = 24; // quantos pokémon por "página"

/* Mapa de cores por TIPO (espelha o CSS; usado p/ pintar badges/realces) */
const TYPE_COLORS = {
  normal: "#a8a878", fire: "#f08030", water: "#6890f0", grass: "#78c850",
  electric: "#f8d030", ice: "#98d8d8", fighting: "#c03028", poison: "#a040a0",
  ground: "#e0c068", flying: "#a890f0", psychic: "#f85888", bug: "#a8b820",
  rock: "#b8a038", ghost: "#705898", dragon: "#7038f8", dark: "#705848",
  steel: "#b8b8d0", fairy: "#ee99ac",
};

/* Tradução PT-BR dos nomes de tipo (apenas exibição) */
const TYPE_PT = {
  normal: "normal", fire: "fogo", water: "água", grass: "planta",
  electric: "elétrico", ice: "gelo", fighting: "lutador", poison: "veneno",
  ground: "terra", flying: "voador", psychic: "psíquico", bug: "inseto",
  rock: "pedra", ghost: "fantasma", dragon: "dragão", dark: "sombrio",
  steel: "aço", fairy: "fada",
};

/* Rótulos curtos dos stats */
const STAT_LABELS = {
  hp: "HP", attack: "Ataque", defense: "Defesa",
  "special-attack": "Atq. Esp.", "special-defense": "Def. Esp.", speed: "Veloc.",
};

/* ---------------------------------------------------------------
   ESTADO DA APLICAÇÃO
   --------------------------------------------------------------- */
const state = {
  offset: 0,          // deslocamento atual da paginação
  total: 0,           // total de pokémon na API (count)
  loadedPokemon: [],  // todos os detalhes já carregados (cache em memória)
  isLoading: false,   // trava p/ não disparar dois fetch ao mesmo tempo
  search: "",         // texto da busca
  typeFilter: "all",  // tipo selecionado
  lastFocused: null,  // elemento que abriu o modal (p/ devolver o foco)
};

/* ---------------------------------------------------------------
   REFERÊNCIAS DO DOM (cacheadas uma vez)
   --------------------------------------------------------------- */
const els = {
  grid: document.getElementById("pokemon-grid"),
  loadMore: document.getElementById("load-more"),
  loadMoreLabel: document.getElementById("load-more-label"),
  error: document.getElementById("error-state"),
  empty: document.getElementById("empty-state"),
  retry: document.getElementById("retry-btn"),
  search: document.getElementById("search-input"),
  typeFilter: document.getElementById("type-filter"),
  chips: document.getElementById("type-chips"),
  loadedCount: document.getElementById("loaded-count"),
  totalCount: document.getElementById("total-count"),
  modal: document.getElementById("modal"),
  modalBody: document.getElementById("modal-body"),
  modalClose: document.getElementById("modal-close"),
};

/* Timer do auto-load (encadeia as levas automaticamente até trazer todos). */
let autoTimer = null;

/* =========================================================================
   UTILIDADES
   ========================================================================= */

/** Capitaliza a primeira letra ("pikachu" -> "Pikachu"). */
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/** Formata o id no estilo Pokédex (#0001). */
function formatId(id) {
  return "#" + String(id).padStart(4, "0");
}

/** Pega a melhor imagem possível: official-artwork -> sprite simples. */
function getArtwork(p) {
  const other = p.sprites?.other;
  return (
    other?.["official-artwork"]?.front_default ||
    other?.dream_world?.front_default ||
    p.sprites?.front_default ||
    "" // sem imagem (usaremos placeholder)
  );
}

/** Cor do tipo (com fallback p/ cinza). */
function colorOf(type) {
  return TYPE_COLORS[type] || "#777";
}

/** Nome de tipo traduzido p/ exibição. */
function typeLabel(type) {
  return capitalize(TYPE_PT[type] || type);
}

/* =========================================================================
   CAMADA DE DADOS (fetch) — TRECHO-CHAVE
   ========================================================================= */

/**
 * fetchJSON: wrapper de fetch() que valida o status HTTP e
 * lança erro quando a resposta não for OK (p/ cair no catch).
 */
async function fetchJSON(url) {
  const res = await fetch(url); // <- fetch() obrigatório
  if (!res.ok) {
    throw new Error("HTTP " + res.status + " ao buscar " + url);
  }
  return res.json();
}

/**
 * fetchPokemonPage:
 *  PASSO 1 — busca a LISTA paginada (só nome + url).
 *  PASSO 2 — Promise.all dos DETALHES de cada pokémon (id, types, sprites, stats...).
 * Retorna { total, details[] }.
 */
async function fetchPokemonPage(offset, limit) {
  // Passo 1: lista
  const list = await fetchJSON(
    `${API}/pokemon?limit=${limit}&offset=${offset}`
  );

  // Passo 2: detalhes em paralelo (cada item.url aponta p/ o detalhe completo)
  const details = await Promise.all(
    list.results.map((item) => fetchJSON(item.url))
  );

  return { total: list.count, details };
}

/* =========================================================================
   SKELETON (estado de carregamento)
   ========================================================================= */

/** Cria um card-fantasma (skeleton) com shimmer enquanto a API responde. */
function createSkeleton() {
  const card = document.createElement("div");
  card.className = "skeleton-card";
  card.setAttribute("aria-hidden", "true");

  const disc = document.createElement("div");
  disc.className = "sk sk--disc";

  const line1 = document.createElement("div");
  line1.className = "sk sk--line";

  const badges = document.createElement("div");
  badges.className = "sk sk--badges";

  const line2 = document.createElement("div");
  line2.className = "sk sk--line short";

  card.append(disc, line1, badges, line2);
  return card;
}

/** Mostra N skeletons no grid (durante o loading). */
function showSkeletons(count) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) frag.appendChild(createSkeleton());
  els.grid.appendChild(frag);
  els.grid.setAttribute("aria-busy", "true");
}

/** Remove todos os skeletons do grid. */
function clearSkeletons() {
  els.grid.querySelectorAll(".skeleton-card").forEach((n) => n.remove());
  els.grid.setAttribute("aria-busy", "false");
}

/* =========================================================================
   CRIAÇÃO DOS CARDS — TRECHO-CHAVE
   Tudo com document.createElement + append. Dados via textContent.
   ========================================================================= */

/**
 * createCard: monta o card de UM pokémon inteiramente em JS.
 * Estrutura: cena 3D > card[botão] > (id, arte+disco+img, nome, tipos, meta)
 */
function createCard(p, index) {
  const primaryType = p.types[0]?.type?.name || "normal";
  const accent = colorOf(primaryType);

  // Cena com perspectiva (necessária p/ o tilt 3D do CSS)
  const scene = document.createElement("div");
  scene.className = "card-scene";

  // O card é um <button> -> acessível por teclado e clicável nativamente
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  // injeta a cor do tipo primário como custom property (CSS consome --c)
  card.style.setProperty("--c", accent);
  // stagger da animação de entrada (cada card entra um pouco depois)
  card.style.animationDelay = `calc(${index % PAGE_SIZE} * 45ms)`;
  card.setAttribute(
    "aria-label",
    `${capitalize(p.name)}, número ${p.id}. Ver detalhes.`
  );

  // --- Número (#0001) ---
  const idEl = document.createElement("span");
  idEl.className = "card__id";
  idEl.textContent = formatId(p.id);

  // --- Arte: disco/halo + imagem ---
  const art = document.createElement("div");
  art.className = "card__art";

  const disc = document.createElement("div");
  disc.className = "card__disc";

  const img = document.createElement("img");
  img.className = "card__img";
  img.loading = "lazy";          // performance: carrega imagem sob demanda
  img.decoding = "async";
  img.width = 150;
  img.height = 150;
  img.alt = `Ilustração oficial de ${capitalize(p.name)}`;
  img.src =
    getArtwork(p) ||
    // placeholder (Pokébola) caso o pokémon não tenha artwork
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='40' fill='%23999'/%3E%3C/svg%3E";
  // se a imagem falhar, troca por placeholder (não quebra o card)
  img.addEventListener("error", () => {
    img.src =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='40' fill='%23666'/%3E%3C/svg%3E";
  });

  art.append(disc, img);

  // --- Nome ---
  const name = document.createElement("h3");
  name.className = "card__name";
  name.textContent = capitalize(p.name);

  // --- Badges de tipo (1 ou 2) ---
  const typesWrap = document.createElement("div");
  typesWrap.className = "card__types";
  p.types.forEach((t) => {
    const type = t.type.name;
    const badge = document.createElement("span");
    badge.className = "type-badge";
    badge.style.setProperty("--c", colorOf(type));
    badge.textContent = typeLabel(type);
    typesWrap.appendChild(badge);
  });

  // --- Meta (status/descrição: altura e peso vindos da API) ---
  const meta = document.createElement("div");
  meta.className = "card__meta";

  const heightBox = document.createElement("div");
  const hVal = document.createElement("b");
  hVal.textContent = (p.height / 10).toFixed(1) + " m"; // decímetros -> metros
  heightBox.append(hVal, document.createTextNode("Altura"));

  const weightBox = document.createElement("div");
  const wVal = document.createElement("b");
  wVal.textContent = (p.weight / 10).toFixed(1) + " kg"; // hectogramas -> kg
  weightBox.append(wVal, document.createTextNode("Peso"));

  meta.append(heightBox, weightBox);

  // monta o card e injeta na cena
  card.append(idEl, art, name, typesWrap, meta);
  scene.appendChild(card);

  // clique/Enter abre o modal de detalhe
  card.addEventListener("click", () => openModal(p));

  return scene;
}

/**
 * renderCards: recebe uma lista de pokémon (detalhes) e cria os cards,
 * adicionando ao grid via DocumentFragment (1 reflow só).
 */
function renderCards(pokemons) {
  const frag = document.createDocumentFragment();
  pokemons.forEach((p, i) => frag.appendChild(createCard(p, i)));
  els.grid.appendChild(frag);
}

/* =========================================================================
   FILTRO + BUSCA (re-render a partir do cache em memória)
   ========================================================================= */

/** Aplica busca (nome ou nº) + filtro de tipo sobre os pokémon já carregados. */
function getFilteredPokemon() {
  const q = state.search.trim().toLowerCase();
  return state.loadedPokemon.filter((p) => {
    // filtro por tipo
    const matchType =
      state.typeFilter === "all" ||
      p.types.some((t) => t.type.name === state.typeFilter);

    // busca por nome OU por número (com ou sem zeros à esquerda)
    const matchSearch =
      q === "" ||
      p.name.toLowerCase().includes(q) ||
      String(p.id).includes(q) ||
      formatId(p.id).toLowerCase().includes(q);

    return matchType && matchSearch;
  });
}

/** Redesenha o grid inteiro conforme busca/filtro (sem nova chamada de rede). */
function applyFilters() {
  els.grid.innerHTML = ""; // limpa o grid
  const filtered = getFilteredPokemon();

  if (filtered.length === 0) {
    els.empty.hidden = false;
  } else {
    els.empty.hidden = true;
    renderCards(filtered);
  }

  // Esconde "carregar mais" quando há busca/filtro ativos (lista vira finita)
  const filtering = state.search.trim() !== "" || state.typeFilter !== "all";
  els.loadMore.style.display =
    filtering || state.offset >= state.total ? "none" : "";
}

/* =========================================================================
   CARREGAMENTO PRINCIPAL (com loading + tratamento de erro)
   ========================================================================= */

/**
 * loadMore: carrega UMA leva da API e, em seguida, dispara a PRÓXIMA
 * automaticamente (auto-load) até trazer TODOS os pokémon — sem o usuário
 * precisar clicar em "Carregar mais".
 *  - mostra skeletons só na 1ª leva (depois o contador mostra o progresso)
 *  - em sucesso: faz cache, ANEXA só os novos cards (rápido mesmo com 1000+)
 *  - em erro: mostra o banner de erro (rede) e permite retomar
 */
async function loadMore() {
  if (state.isLoading) return;
  // se já carregou tudo, encerra o auto-load
  if (state.total !== 0 && state.offset >= state.total) {
    finishAutoLoad();
    return;
  }

  state.isLoading = true;
  els.error.hidden = true;
  els.loadMore.disabled = true;

  // Skeletons apenas na primeira leva (grid ainda vazio)
  const firstBatch = state.loadedPokemon.length === 0;
  if (firstBatch) showSkeletons(PAGE_SIZE);

  try {
    const { total, details } = await fetchPokemonPage(state.offset, PAGE_SIZE);

    state.total = total;
    state.loadedPokemon.push(...details); // cache em memória
    state.offset += PAGE_SIZE;

    if (firstBatch) clearSkeletons();

    // Renderização:
    //  - sem busca/filtro: ANEXA apenas a nova leva (não re-renderiza tudo)
    //  - com busca/filtro: re-render completo respeitando os critérios
    const filtering = state.search.trim() !== "" || state.typeFilter !== "all";
    if (filtering) {
      applyFilters();
    } else {
      els.empty.hidden = true;
      renderCards(details); // só os novos
    }

    // contadores do header (progresso do auto-load)
    els.loadedCount.textContent = String(state.loadedPokemon.length);
    els.totalCount.textContent = String(state.total);

    state.isLoading = false;

    // AUTO-LOAD: ainda há pokémon? carrega a próxima leva sozinho.
    if (state.offset < state.total) {
      els.loadMoreLabel.textContent =
        `Carregando ${state.loadedPokemon.length}/${state.total}…`;
      autoTimer = setTimeout(loadMore, 180); // respiro gentil entre as levas
    } else {
      finishAutoLoad(); // trouxe todos
    }
  } catch (err) {
    // TRATAMENTO DE ERRO (falha de rede / API fora do ar)
    console.error("Falha ao carregar pokémon:", err);
    if (firstBatch) clearSkeletons();
    els.error.hidden = false;
    state.isLoading = false;
    els.loadMore.disabled = false;
    els.loadMore.style.display = ""; // permite retomar manualmente
    els.loadMoreLabel.textContent = "Tentar novamente";
  }
}

/** Encerra o auto-load: todos os pokémon foram carregados. */
function finishAutoLoad() {
  state.isLoading = false;
  els.loadMore.disabled = false;
  els.loadMore.style.display = "none"; // não há mais o que carregar
}

/* =========================================================================
   MODAL DE DETALHE (diferencial)
   ========================================================================= */

/** Monta e abre o modal com stats em barras, altura, peso e habilidades. */
function openModal(p) {
  // guarda quem abriu o modal p/ devolver o foco ao fechar (acessibilidade)
  state.lastFocused = document.activeElement;

  const primaryType = p.types[0]?.type?.name || "normal";
  const accent = colorOf(primaryType);

  // cor do tipo guia o realce do modal
  els.modal.querySelector(".modal__panel").style.setProperty("--c", accent);

  // limpa conteúdo anterior
  els.modalBody.innerHTML = "";

  /* ---- Cabeçalho: número, sprite com disco e nome ---- */
  const head = document.createElement("div");
  head.className = "modal__head";

  const idEl = document.createElement("p");
  idEl.className = "modal__id";
  idEl.textContent = formatId(p.id);

  const disc = document.createElement("div");
  disc.className = "card__disc";
  disc.style.setProperty("--c", accent);

  const img = document.createElement("img");
  img.className = "modal__img";
  img.decoding = "async";
  img.alt = `Ilustração oficial de ${capitalize(p.name)}`;
  img.src =
    getArtwork(p) ||
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='40' fill='%23999'/%3E%3C/svg%3E";
  // fallback se a arte não carregar (não deixa o modal sem imagem)
  img.addEventListener("error", () => {
    img.src =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='40' fill='%23666'/%3E%3C/svg%3E";
  });

  const name = document.createElement("h3");
  name.className = "modal__name";
  name.id = "modal-name"; // casa com aria-labelledby do <div id="modal"> (acessibilidade)
  name.textContent = capitalize(p.name);

  // badges de tipo no cabeçalho
  const typesWrap = document.createElement("div");
  typesWrap.className = "card__types";
  p.types.forEach((t) => {
    const badge = document.createElement("span");
    badge.className = "type-badge";
    badge.style.setProperty("--c", colorOf(t.type.name));
    badge.textContent = typeLabel(t.type.name);
    typesWrap.appendChild(badge);
  });

  head.append(idEl, disc, img, name, typesWrap);

  /* ---- Seção FATOS: altura, peso, exp. base ---- */
  const factsSection = document.createElement("div");
  factsSection.className = "modal__section";

  const factsTitle = document.createElement("p");
  factsTitle.className = "modal__h";
  factsTitle.textContent = "Dados físicos";

  const facts = document.createElement("div");
  facts.className = "facts";
  facts.append(
    buildFact((p.height / 10).toFixed(1) + " m", "Altura"),
    buildFact((p.weight / 10).toFixed(1) + " kg", "Peso"),
    buildFact(String(p.base_experience ?? "—"), "Exp. base")
  );
  factsSection.append(factsTitle, facts);

  /* ---- Seção STATS: barras (HP/Attack/...) ---- */
  const statsSection = document.createElement("div");
  statsSection.className = "modal__section";

  const statsTitle = document.createElement("p");
  statsTitle.className = "modal__h";
  statsTitle.textContent = "Atributos base";
  statsSection.appendChild(statsTitle);

  p.stats.forEach((s, i) => {
    statsSection.appendChild(buildStat(s, accent, i));
  });

  /* ---- Seção HABILIDADES ---- */
  const abilitiesSection = document.createElement("div");
  abilitiesSection.className = "modal__section";

  const abTitle = document.createElement("p");
  abTitle.className = "modal__h";
  abTitle.textContent = "Habilidades";

  const abilities = document.createElement("div");
  abilities.className = "abilities";
  p.abilities.forEach((a) => {
    const tag = document.createElement("span");
    tag.className = "ability";
    tag.textContent = a.ability.name.replace(/-/g, " ");
    abilities.appendChild(tag);
  });
  abilitiesSection.append(abTitle, abilities);

  // monta o corpo do modal
  els.modalBody.append(head, factsSection, statsSection, abilitiesSection);

  // exibe e foca (acessibilidade)
  els.modal.hidden = false;
  document.body.style.overflow = "hidden"; // trava scroll do fundo
  els.modalClose.focus();
}

/** Helper: cria um "fato" (valor grande + rótulo). */
function buildFact(value, label) {
  const box = document.createElement("div");
  box.className = "fact";
  const b = document.createElement("b");
  b.textContent = value;
  const span = document.createElement("span");
  span.textContent = label;
  box.append(b, span);
  return box;
}

/** Helper: cria uma linha de stat com barra animada (largura via --val). */
function buildStat(s, accent, index) {
  const row = document.createElement("div");
  row.className = "stat";

  const label = document.createElement("span");
  label.className = "stat__label";
  label.textContent = STAT_LABELS[s.stat.name] || s.stat.name;

  const num = document.createElement("span");
  num.className = "stat__num";
  num.textContent = String(s.base_stat);

  const track = document.createElement("div");
  track.className = "stat__track";

  const fill = document.createElement("div");
  fill.className = "stat__fill";
  fill.style.setProperty("--c", accent);
  // largura proporcional (255 é o teto teórico de um base_stat)
  const pct = Math.min(100, Math.round((s.base_stat / 255) * 100));
  fill.style.width = pct + "%";
  fill.style.animationDelay = `calc(${index} * 70ms)`;

  track.appendChild(fill);
  row.append(label, num, track);
  return row;
}

/** Fecha o modal e devolve o scroll/foco. */
function closeModal() {
  els.modal.hidden = true;
  document.body.style.overflow = "";
  // devolve o foco ao card que abriu o modal (acessibilidade por teclado)
  if (state.lastFocused && typeof state.lastFocused.focus === "function") {
    state.lastFocused.focus();
  }
}

/* =========================================================================
   POPULAR FILTRO/CHIPS DE TIPO
   ========================================================================= */

/** Preenche o <select> e os chips com todos os tipos conhecidos. */
function buildTypeControls() {
  const types = Object.keys(TYPE_COLORS);

  // <option> do select
  const frag = document.createDocumentFragment();
  types.forEach((type) => {
    const opt = document.createElement("option");
    opt.value = type;
    opt.textContent = typeLabel(type);
    frag.appendChild(opt);
  });
  els.typeFilter.appendChild(frag);

  // chips clicáveis
  const chipFrag = document.createDocumentFragment();

  // chip "Todos"
  chipFrag.appendChild(makeChip("all", "Todos", "#555"));
  types.forEach((type) => {
    chipFrag.appendChild(makeChip(type, typeLabel(type), colorOf(type)));
  });
  els.chips.appendChild(chipFrag);

  syncChips();
}

/** Cria um chip de tipo. */
function makeChip(value, label, color) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "chip";
  chip.dataset.type = value;
  chip.style.setProperty("--c", color);
  chip.textContent = label;
  chip.setAttribute("aria-pressed", value === state.typeFilter ? "true" : "false");
  chip.addEventListener("click", () => {
    state.typeFilter = value;
    els.typeFilter.value = value; // mantém o select em sincronia
    syncChips();
    applyFilters();
  });
  return chip;
}

/** Marca visualmente o chip ativo (aria-pressed). */
function syncChips() {
  els.chips.querySelectorAll(".chip").forEach((c) => {
    c.setAttribute(
      "aria-pressed",
      c.dataset.type === state.typeFilter ? "true" : "false"
    );
  });
}

/* =========================================================================
   EVENTOS
   ========================================================================= */

/** Debounce simples p/ não filtrar a cada tecla instantaneamente. */
function debounce(fn, wait) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

function bindEvents() {
  // botão carregar mais (paginação)
  els.loadMore.addEventListener("click", loadMore);

  // botão "tentar novamente" do estado de erro
  els.retry.addEventListener("click", loadMore);

  // busca por nome/nº (com debounce)
  els.search.addEventListener(
    "input",
    debounce((e) => {
      state.search = e.target.value;
      applyFilters();
    }, 220)
  );

  // filtro por tipo (select)
  els.typeFilter.addEventListener("change", (e) => {
    state.typeFilter = e.target.value;
    syncChips();
    applyFilters();
  });

  // fechar modal: botão, backdrop e tecla ESC
  els.modalClose.addEventListener("click", closeModal);
  els.modal.addEventListener("click", (e) => {
    if (e.target.dataset.close === "true") closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.modal.hidden) closeModal();
  });
}

/* =========================================================================
   INICIALIZAÇÃO
   ========================================================================= */
function init() {
  buildTypeControls(); // popula select + chips
  bindEvents();        // liga listeners
  loadMore();          // primeira leva de pokémon (dispara o fetch inicial)
}

// roda quando o DOM estiver pronto (o script já usa defer, mas garantimos)
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
