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

let proximoOffset = 0;
let carregando = false;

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

function criarCard(pokemon) {
  const card = document.createElement("article");
  card.className = "card";

  const imagem = document.createElement("img");
  imagem.src = pokemon.imagem;
  imagem.alt = pokemon.nome;
  imagem.loading = "lazy";
  imagem.width = 110;
  imagem.height = 110;

  const num = document.createElement("span");
  num.className = "card-numero";
  num.textContent = numero(pokemon.id);

  const nome = document.createElement("h2");
  nome.className = "card-nome";
  nome.textContent = pokemon.nome.replace(/-/g, " ");

  card.append(imagem, num, nome, criarTipos(pokemon.tipos));
  return card;
}

function criarTipos(tipos) {
  const lista = document.createElement("div");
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
  if (carregando || proximoOffset >= TOTAL_POKEDEX_NACIONAL) return;
  carregando = true;
  elMais.disabled = true;
  avisar("Carregando Pokémon...");

  const quantidade = Math.min(POR_PAGINA, TOTAL_POKEDEX_NACIONAL - proximoOffset);
  const esqueletos = mostrarEsqueletos(quantidade);

  try {
    const pagina = await buscarJson(`${API}/pokemon?limit=${quantidade}&offset=${proximoOffset}`);
    const pokemons = await Promise.all(pagina.results.map((item) => buscarPokemon(item.name)));

    esqueletos.forEach((e) => e.remove());
    pokemons.forEach((p) => elGrade.append(criarCard(p)));
    proximoOffset += quantidade;
    avisar(`${proximoOffset} de ${TOTAL_POKEDEX_NACIONAL} Pokémon`);
  } catch (erro) {
    esqueletos.forEach((e) => e.remove());
    avisar("Não foi possível carregar os Pokémon. Confira sua internet e tente de novo.", true);
    console.error(erro);
  } finally {
    carregando = false;
    elMais.disabled = false;
    elMais.hidden = proximoOffset >= TOTAL_POKEDEX_NACIONAL;
  }
}

// -------------------------------------------------------------
// Busca por nome ou número
// -------------------------------------------------------------
async function buscar(texto) {
  // Aceita "Pikachu", "pikachu", "25", "#025" ou "#0025"
  const termo = texto.trim().toLowerCase().replace(/^#/, "").replace(/^0+(?=\d)/, "").replace(/\s+/g, "-");

  if (!termo) return voltarParaLista();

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
  elGrade.replaceChildren();
  proximoOffset = 0;
  elMais.hidden = false;
  carregarPagina();
}

elBusca.addEventListener("submit", (evento) => {
  evento.preventDefault();
  buscar(elCampo.value);
});

// Quando o campo é esvaziado (inclusive pelo "x" do campo de busca), volta para a lista
elCampo.addEventListener("input", () => {
  if (elCampo.value === "" && elGrade.childElementCount <= 1) voltarParaLista();
});

elMais.addEventListener("click", carregarPagina);

carregarPagina();
