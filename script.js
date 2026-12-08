// =============================================================
// Pokédex · lista e busca
//
// Os dados vêm da PokéAPI (https://pokeapi.co), uma API pública e gratuita.
// A lista é carregada de 24 em 24: primeiro pegamos os nomes, depois os
// detalhes de cada Pokémon em paralelo (Promise.all).
// =============================================================

const API = "https://pokeapi.co/api/v2";
const POR_PAGINA = 24;
const TOTAL_POKEDEX_NACIONAL = 1025; // depois disso a API lista formas alternativas

const elGrade = document.getElementById("grade");
const elStatus = document.getElementById("status");
const elMais = document.getElementById("carregar-mais");
const elBusca = document.getElementById("busca");
const elCampo = document.getElementById("campo-busca");
const elFiltroGeracao = document.getElementById("filtro-geracao");

// Usada pelo filtro da lista e pelo quiz
const GERACOES = [
  { numero: "I", regiao: "Kanto", de: 1, ate: 151 },
  { numero: "II", regiao: "Johto", de: 152, ate: 251 },
  { numero: "III", regiao: "Hoenn", de: 252, ate: 386 },
  { numero: "IV", regiao: "Sinnoh", de: 387, ate: 493 },
  { numero: "V", regiao: "Unova", de: 494, ate: 649 },
  { numero: "VI", regiao: "Kalos", de: 650, ate: 721 },
  { numero: "VII", regiao: "Alola", de: 722, ate: 809 },
  { numero: "VIII", regiao: "Galar", de: 810, ate: 905 },
  { numero: "IX", regiao: "Paldea", de: 906, ate: 1025 },
];

// Faixa de números escolhida num <select> de gerações ("todas" ou 1 a 9)
function faixaDe(select) {
  if (select.value === "todas") return { de: 1, ate: TOTAL_POKEDEX_NACIONAL };
  return GERACOES[Number(select.value) - 1];
}

let faixa = { de: 1, ate: TOTAL_POKEDEX_NACIONAL };
let proximoOffset = 0;
let carregando = false;
let versaoLista = 0; // muda quando a lista é trocada; respostas de uma lista antiga são ignoradas

// Guarda os Pokémon já baixados para não pedir de novo à API
const cache = new Map();

// Nomes e cores dos tipos em português
const TIPOS = {
  normal: ["Normal", "#9fa19f"], fire: ["Fogo", "#e62829"], water: ["Água", "#2980ef"],
  grass: ["Planta", "#3fa129"], electric: ["Elétrico", "#e5b80b"], ice: ["Gelo", "#3dcef3"],
  fighting: ["Lutador", "#ff8000"], poison: ["Venenoso", "#9141cb"], ground: ["Terra", "#915121"],
  flying: ["Voador", "#81b9ef"], psychic: ["Psíquico", "#ef4179"], bug: ["Inseto", "#91a119"],
  rock: ["Pedra", "#afa981"], ghost: ["Fantasma", "#704170"], dragon: ["Dragão", "#5060e1"],
  dark: ["Sombrio", "#624d4e"], steel: ["Aço", "#60a1b8"], fairy: ["Fada", "#ef70ef"],
};

// -------------------------------------------------------------
// Acesso à API
// -------------------------------------------------------------
class NaoEncontrado extends Error {}

async function buscarJson(url) {
  const resposta = await fetch(url);
  if (resposta.status === 404) throw new NaoEncontrado();
  if (!resposta.ok) throw new Error(`Erro ${resposta.status} ao acessar a PokéAPI`);
  return resposta.json();
}

// Converte a resposta enorme da API só no que a Pokédex usa
function simplificar(dados) {
  return {
    id: dados.id,
    nome: dados.name,
    tipos: dados.types.map((t) => t.type.name),
    imagem: dados.sprites.other["official-artwork"].front_default ?? dados.sprites.front_default,
    altura: dados.height / 10, // a API usa decímetros
    peso: dados.weight / 10,   // e hectogramas
    habilidades: dados.abilities.map((h) => h.ability.name),
    status: dados.stats.map((s) => ({ nome: s.stat.name, valor: s.base_stat })),
  };
}

async function buscarPokemon(nomeOuNumero) {
  const chave = String(nomeOuNumero).toLowerCase();
  if (cache.has(chave)) return cache.get(chave);

  const pokemon = simplificar(await buscarJson(`${API}/pokemon/${chave}`));
  cache.set(String(pokemon.id), pokemon);
  cache.set(pokemon.nome, pokemon);
  return pokemon;
}

// -------------------------------------------------------------
// Desenho dos cards
// -------------------------------------------------------------
function numero(id) {
  return `#${String(id).padStart(4, "0")}`;
}

// Cada card é um botão: dá para abrir os detalhes com o mouse, o toque ou o teclado
function criarCard(pokemon) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  card.dataset.id = pokemon.id;
  card.setAttribute("aria-label", `Ver detalhes de ${pokemon.nome.replace(/-/g, " ")}, ${numero(pokemon.id)}`);

  const imagem = document.createElement("img");
  imagem.src = pokemon.imagem;
  imagem.alt = pokemon.nome;
  imagem.loading = "lazy";
  imagem.width = 110;
  imagem.height = 110;

  const num = document.createElement("span");
  num.className = "card-numero";
  num.textContent = numero(pokemon.id);

  const nome = document.createElement("span");
  nome.className = "card-nome";
  nome.textContent = pokemon.nome.replace(/-/g, " ");

  card.append(imagem, num, nome, criarTipos(pokemon.tipos));
  return card;
}

function criarTipos(tipos) {
  const lista = document.createElement("span");
  lista.className = "tipos";
  tipos.forEach((tipo) => {
    const [nome, cor] = TIPOS[tipo] ?? [tipo, null];
    const etiqueta = document.createElement("span");
    etiqueta.className = "tipo";
    etiqueta.textContent = nome;
    if (cor) etiqueta.style.setProperty("--cor-tipo", cor);
    lista.append(etiqueta);
  });
  return lista;
}

function mostrarEsqueletos(quantidade) {
  return Array.from({ length: quantidade }, () => {
    const esqueleto = document.createElement("div");
    esqueleto.className = "card esqueleto";
    esqueleto.setAttribute("aria-hidden", "true");
    elGrade.append(esqueleto);
    return esqueleto;
  });
}

function avisar(mensagem, ehErro = false) {
  elStatus.textContent = mensagem;
  elStatus.classList.toggle("erro", ehErro);
}

// -------------------------------------------------------------
// Lista paginada ("Carregar mais")
// -------------------------------------------------------------
async function carregarPagina() {
  if (carregando || proximoOffset >= faixa.ate) return;
  const versao = versaoLista;
  carregando = true;
  elMais.disabled = true;
  avisar("Carregando Pokémon...");

  const quantidade = Math.min(POR_PAGINA, faixa.ate - proximoOffset);
  const esqueletos = mostrarEsqueletos(quantidade);

  try {
    const pagina = await buscarJson(`${API}/pokemon?limit=${quantidade}&offset=${proximoOffset}`);
    const pokemons = await Promise.all(pagina.results.map((item) => buscarPokemon(item.name)));
    if (versao !== versaoLista) return; // a lista foi trocada (filtro ou busca) enquanto baixava

    esqueletos.forEach((e) => e.remove());
    pokemons.forEach((p) => elGrade.append(criarCard(p)));
    proximoOffset += quantidade;
    avisar(`${proximoOffset - faixa.de + 1} de ${faixa.ate - faixa.de + 1} Pokémon`);
  } catch (erro) {
    if (versao !== versaoLista) return;
    esqueletos.forEach((e) => e.remove());
    avisar("Não foi possível carregar os Pokémon. Confira sua internet e tente de novo.", true);
    console.error(erro);
  } finally {
    if (versao === versaoLista) {
      carregando = false;
      elMais.disabled = false;
      elMais.hidden = proximoOffset >= faixa.ate;
    }
  }
}

// -------------------------------------------------------------
// Busca por nome ou número
// -------------------------------------------------------------
async function buscar(texto) {
  // Aceita "Pikachu", "pikachu", "25", "#025" ou "#0025"
  const termo = texto.trim().toLowerCase().replace(/^#/, "").replace(/^0+(?=\d)/, "").replace(/\s+/g, "-");

  if (!termo) return voltarParaLista();

  versaoLista += 1;
  carregando = false;
  elGrade.replaceChildren();
  elMais.hidden = true;
  avisar("Buscando...");
  const esqueletos = mostrarEsqueletos(1);

  try {
    const pokemon = await buscarPokemon(termo);
    esqueletos.forEach((e) => e.remove());
    elGrade.append(criarCard(pokemon));
    avisar(`Resultado para "${texto.trim()}". Apague a busca para voltar à lista.`);
  } catch (erro) {
    esqueletos.forEach((e) => e.remove());
    if (erro instanceof NaoEncontrado) avisar(`Nenhum Pokémon encontrado para "${texto.trim()}".`, true);
    else avisar("Não foi possível buscar agora. Tente de novo.", true);
  }
}

// Recarrega a lista do começo (usando o cache, então é rápido)
function voltarParaLista() {
  versaoLista += 1;
  carregando = false;
  elGrade.replaceChildren();
  proximoOffset = faixa.de - 1;
  elMais.hidden = false;
  carregarPagina();
}

for (const [indice, g] of GERACOES.entries()) {
  elFiltroGeracao.add(new Option(`${g.numero} · ${g.regiao}`, indice + 1));
}

elFiltroGeracao.addEventListener("change", () => {
  faixa = faixaDe(elFiltroGeracao);
  elCampo.value = "";
  voltarParaLista();
});

elBusca.addEventListener("submit", (evento) => {
  evento.preventDefault();
  buscar(elCampo.value);
});

// Quando o campo é esvaziado (inclusive pelo "x" do campo de busca), volta para a lista
elCampo.addEventListener("input", () => {
  if (elCampo.value === "" && elGrade.childElementCount <= 1) voltarParaLista();
});

elMais.addEventListener("click", carregarPagina);

// -------------------------------------------------------------
// Detalhes de um Pokémon (janela <dialog>)
// -------------------------------------------------------------
const elDetalhes = document.getElementById("detalhes");
const NOMES_STATUS = {
  hp: "HP", attack: "Ataque", defense: "Defesa",
  "special-attack": "Atq. especial", "special-defense": "Def. especial", speed: "Velocidade",
};
const MAIOR_STATUS = 255; // o maior valor possível de um status base

let idAtual = null;
let cardQueAbriu = null;

async function abrirDetalhes(id) {
  try {
    preencherDetalhes(await buscarPokemon(id));
    if (!elDetalhes.open) elDetalhes.showModal();
  } catch (erro) {
    avisar("Não foi possível abrir os detalhes agora. Tente de novo.", true);
    console.error(erro);
  }
}

function preencherDetalhes(pokemon) {
  idAtual = pokemon.id;
  const $ = (id) => document.getElementById(id);

  // A cor de fundo da faixa de cima é a do primeiro tipo
  const [, cor] = TIPOS[pokemon.tipos[0]] ?? [];
  elDetalhes.style.setProperty("--cor-tipo", cor ?? "var(--verde-agua)");

  $("detalhes-imagem").src = pokemon.imagem;
  $("detalhes-imagem").alt = pokemon.nome;
  $("detalhes-numero").textContent = numero(pokemon.id);
  $("detalhes-nome").textContent = pokemon.nome.replace(/-/g, " ");
  $("detalhes-tipos").replaceChildren(...criarTipos(pokemon.tipos).children);
  $("detalhes-altura").textContent = `${pokemon.altura.toLocaleString("pt-BR")} m`;
  $("detalhes-peso").textContent = `${pokemon.peso.toLocaleString("pt-BR")} kg`;
  $("detalhes-habilidades").textContent = pokemon.habilidades.map((h) => h.replace(/-/g, " ")).join(", ");

  // Barras de status, proporcionais ao maior valor possível
  const linhas = pokemon.status.map(({ nome, valor }) => criarLinhaStatus(NOMES_STATUS[nome] ?? nome, valor, valor / MAIOR_STATUS));
  const total = pokemon.status.reduce((soma, s) => soma + s.valor, 0);
  const linhaTotal = document.createElement("li");
  linhaTotal.className = "total";
  linhaTotal.innerHTML = "<span>Total</span>";
  const valorTotal = document.createElement("span");
  valorTotal.className = "valor";
  valorTotal.textContent = total;
  linhaTotal.append(valorTotal);
  $("detalhes-status").replaceChildren(...linhas, linhaTotal);

  // Anterior e Próximo só existem dentro da Pokédex Nacional (1 a 1025)
  const dentroDaPokedex = pokemon.id <= TOTAL_POKEDEX_NACIONAL;
  elDetalhes.querySelector("[data-acao='anterior']").disabled = !dentroDaPokedex || pokemon.id <= 1;
  elDetalhes.querySelector("[data-acao='proximo']").disabled = !dentroDaPokedex || pokemon.id >= TOTAL_POKEDEX_NACIONAL;
}

function criarLinhaStatus(rotulo, valor, proporcao) {
  const linha = document.createElement("li");

  const nome = document.createElement("span");
  nome.textContent = rotulo;
  const numeroStatus = document.createElement("span");
  numeroStatus.className = "valor";
  numeroStatus.textContent = valor;

  const barra = document.createElement("div");
  barra.className = "barra";
  barra.setAttribute("role", "img");
  barra.setAttribute("aria-label", `${rotulo}: ${valor} de ${MAIOR_STATUS}`);
  const preenchimento = document.createElement("span");
  preenchimento.style.setProperty("--largura", `${Math.round(proporcao * 100)}%`);
  barra.append(preenchimento);

  linha.append(nome, numeroStatus, barra);
  return linha;
}

function fecharDetalhes() {
  elDetalhes.close();
}

// Clicar num card abre os detalhes
elGrade.addEventListener("click", (evento) => {
  const card = evento.target.closest(".card[data-id]");
  if (!card) return;
  cardQueAbriu = card;
  abrirDetalhes(card.dataset.id);
});

elDetalhes.addEventListener("click", (evento) => {
  // Clicar fora da janela (no fundo escuro) também fecha
  if (evento.target === elDetalhes) return fecharDetalhes();

  const acao = evento.target.closest("[data-acao]")?.dataset.acao;
  if (acao === "fechar") fecharDetalhes();
  if (acao === "anterior") abrirDetalhes(idAtual - 1);
  if (acao === "proximo") abrirDetalhes(idAtual + 1);
});

// Setas do teclado navegam entre os Pokémon com a janela aberta
elDetalhes.addEventListener("keydown", (evento) => {
  if (evento.key === "ArrowLeft") elDetalhes.querySelector("[data-acao='anterior']:not(:disabled)")?.click();
  if (evento.key === "ArrowRight") elDetalhes.querySelector("[data-acao='proximo']:not(:disabled)")?.click();
});

// Ao fechar, o foco volta para o card que abriu a janela
elDetalhes.addEventListener("close", () => cardQueAbriu?.focus());

carregarPagina();
