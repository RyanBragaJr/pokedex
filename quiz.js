// =============================================================
// Quiz "Quem é esse Pokémon?"
//
// Mostra a silhueta de um Pokémon sorteado. A cada palpite errado
// aparece uma dica: primeiro a geração, depois o tipo e por fim a
// letra inicial. Quando as tentativas acabam, o Pokémon é revelado.
//
// Usa as funções do script.js (buscarPokemon, criarTipos, numero,
// abrirDetalhes, GERACOES, faixaDe) e o mesmo cache, então nada é
// baixado duas vezes.
// =============================================================

const CHAVE_RECORDE = "pokedex:quiz-recorde";

// Fácil já começa com a dica da geração; Difícil não tem dicas
const NIVEIS = {
  facil: { tentativas: 6, dicaInicial: true },
  normal: { tentativas: 4 },
  dificil: { tentativas: 3, semDicas: true },
};

const elQuiz = document.getElementById("quiz");
const q = (id) => document.getElementById(id);
const elPalco = q("quiz-palco");
const elImagem = q("quiz-imagem");
const elForm = q("quiz-form");
const elPalpite = q("quiz-palpite");
const elChutar = elForm.querySelector("button[type='submit']");
const elMensagem = q("quiz-mensagem");
const elDicas = q("quiz-dicas");
const elTentativas = q("quiz-tentativas");
const elGeracao = q("quiz-geracao");
const elDificuldade = q("quiz-dificuldade");
const nivel = () => NIVEIS[elDificuldade.value];
const botao = (acao) => elQuiz.querySelector(`[data-acao='${acao}']`);

const estado = {
  nomes: [], // nome da espécie de cada número (posição 0 = #1)
  porNome: new Map(), // nome "normalizado" -> número
  atual: null, // { pokemon, nome } da rodada
  erros: 0,
  dicas: 0,
  revelado: false,
  acertos: 0,
  sequencia: 0,
  recorde: lerRecorde(),
  vistos: new Set(),
  proximo: null, // Promise do próximo Pokémon, já baixando em segundo plano
};

// -------------------------------------------------------------
// Nomes: "Mr. Mime", "mr mime" e "MR-MIME" contam como o mesmo palpite
// -------------------------------------------------------------
function normalizar(texto) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/♀/g, "f")
    .replace(/♂/g, "m")
    .replace(/[^a-z0-9]/g, "");
}

function nomeBonito(especie) {
  if (especie === "nidoran-f") return "Nidoran ♀";
  if (especie === "nidoran-m") return "Nidoran ♂";
  return especie
    .split("-")
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join(" ");
}

// A lista de espécies vem numa única chamada e alimenta o autocompletar
async function carregarNomes() {
  if (estado.nomes.length > 0) return;
  const dados = await buscarJson(`${API}/pokemon-species?limit=${TOTAL_POKEDEX_NACIONAL}`);
  estado.nomes = dados.results.map((r) => r.name);

  const opcoes = estado.nomes.map((especie, indice) => {
    estado.porNome.set(normalizar(especie), indice + 1);
    const opcao = document.createElement("option");
    opcao.value = nomeBonito(especie);
    return opcao;
  });
  q("quiz-nomes").replaceChildren(...opcoes);
}

// -------------------------------------------------------------
// Sorteio
// -------------------------------------------------------------
function geracaoDe(id) {
  const geracao = GERACOES.find((g) => id <= g.ate);
  // Os 7 últimos da geração VIII são de Hisui (Legends: Arceus)
  if (id >= 899 && id <= 905) return { ...geracao, regiao: "Hisui" };
  return geracao;
}

function sortearId() {
  const { de, ate } = faixaDe(elGeracao);
  const tamanho = ate - de + 1;
  // Evita repetir Pokémon; se já viu quase todos da faixa, recomeça
  if ([...estado.vistos].filter((id) => id >= de && id <= ate).length >= tamanho - 1) {
    estado.vistos.clear();
  }
  let id;
  do {
    id = de + Math.floor(Math.random() * tamanho);
  } while (estado.vistos.has(id) || id === estado.atual?.pokemon.id);
  return id;
}

// Baixa os dados e a imagem antes de mostrar, para a silhueta aparecer inteira de uma vez
async function prepararRodada(id) {
  const pokemon = await buscarPokemon(id);
  const imagem = new Image();
  imagem.src = pokemon.imagem;
  await imagem.decode().catch(() => {});
  return { pokemon, nome: estado.nomes[id - 1] ?? pokemon.nome };
}

// -------------------------------------------------------------
// Rodadas
// -------------------------------------------------------------
async function novaRodada() {
  Object.assign(estado, { erros: 0, dicas: 0, revelado: false });
  elPalco.classList.add("carregando");
  elImagem.classList.add("silhueta");
  elImagem.classList.remove("revelado");
  elImagem.alt = "Silhueta do Pokémon misterioso";
  q("quiz-resposta").hidden = true;
  elDicas.replaceChildren();
  mensagem("");
  mostrarBotoesDeJogo(true);
  elPalpite.value = "";
  elPalpite.disabled = true;
  elChutar.disabled = true;
  desenharTentativas();

  try {
    await carregarNomes();
    const rodada = (await estado.proximo) ?? (await prepararRodada(sortearId()));
    estado.proximo = null;
    estado.atual = rodada;
    estado.vistos.add(rodada.pokemon.id);

    elImagem.src = rodada.pokemon.imagem;
    elPalco.classList.remove("carregando");
    if (nivel().dicaInicial) mostrarDica();
    elPalpite.disabled = false;
    elChutar.disabled = false;
    elPalpite.focus();

    // Já deixa o próximo baixando enquanto a pessoa pensa
    estado.proximo = prepararRodada(sortearId()).catch(() => null);
  } catch (erro) {
    estado.proximo = null;
    elPalco.classList.remove("carregando");
    mensagem("Não foi possível sortear um Pokémon. Confira sua internet e clique em Próximo.", "erro");
    mostrarBotoesDeJogo(false);
    botao("ver").hidden = true;
    console.error(erro);
  }
}

function chutar(texto) {
  if (estado.revelado || !estado.atual) return;
  const palpite = normalizar(texto);
  if (!palpite) return;

  const idDoPalpite = estado.porNome.get(palpite);
  // Nome que não existe não conta como erro: provavelmente foi só a escrita
  if (!idDoPalpite) {
    mensagem(`Não achei "${texto.trim()}" na Pokédex. Confira a escrita (o autocompletar ajuda).`, "erro");
    return;
  }

  if (idDoPalpite === estado.atual.pokemon.id) {
    revelar(true);
    return;
  }

  estado.erros += 1;
  desenharTentativas();
  tremer();
  elPalpite.value = "";

  const { tentativas, dicaInicial, semDicas } = nivel();
  if (estado.erros >= tentativas) {
    revelar(false);
    return;
  }
  // Cada erro libera uma dica nova (se a pessoa ainda não pediu)
  if (!semDicas && estado.dicas < estado.erros + (dicaInicial ? 1 : 0)) mostrarDica();
  mensagem(`Não é ${nomeBonito(estado.nomes[idDoPalpite - 1])}.${semDicas ? "" : " Olha a dica!"}`, "erro");
}

function mostrarDica() {
  if (estado.dicas >= 3 || !estado.atual) return;
  estado.dicas += 1;
  const { pokemon, nome } = estado.atual;
  const item = document.createElement("li");

  if (estado.dicas === 1) {
    const geracao = geracaoDe(pokemon.id);
    item.append("Geração ", forte(geracao.numero), ` · ${geracao.regiao}`);
  } else if (estado.dicas === 2) {
    item.append(pokemon.tipos.length > 1 ? "Tipos " : "Tipo ", ...criarTipos(pokemon.tipos).children);
  } else {
    const nomeVisivel = nomeBonito(nome);
    const letras = nomeVisivel.replace(/[^A-Za-z]/g, "").length;
    item.append("Começa com ", forte(nomeVisivel.charAt(0)), ` · ${letras} letras`);
  }

  elDicas.append(item);
  botao("dica").disabled = estado.dicas >= 3;
}

function forte(texto) {
  const elemento = document.createElement("strong");
  elemento.textContent = texto;
  return elemento;
}

function revelar(acertou) {
  estado.revelado = true;
  const { pokemon, nome } = estado.atual;

  elImagem.classList.remove("silhueta");
  elImagem.classList.add("revelado");
  elImagem.alt = nomeBonito(nome);

  q("quiz-numero").textContent = numero(pokemon.id);
  q("quiz-nome").textContent = nomeBonito(nome);
  q("quiz-tipos").replaceChildren(...criarTipos(pokemon.tipos).children);
  q("quiz-resposta").hidden = false;

  if (acertou) {
    estado.acertos += 1;
    estado.sequencia += 1;
    if (estado.sequencia > estado.recorde) {
      estado.recorde = estado.sequencia;
      salvarRecorde(estado.recorde);
    }
    const elogio = estado.dicas === 0 ? "Sem nenhuma dica!" : `Com ${estado.dicas} ${estado.dicas === 1 ? "dica" : "dicas"}.`;
    mensagem(`Acertou! ${elogio}`, "acerto");
  } else {
    estado.sequencia = 0;
    mensagem("Não foi dessa vez. Bora pro próximo!", "erro");
  }

  atualizarPlacar();
  elPalpite.disabled = true;
  elChutar.disabled = true;
  mostrarBotoesDeJogo(false);
  botao("proximo").focus();
}

// -------------------------------------------------------------
// Tela
// -------------------------------------------------------------
function mensagem(texto, tipo = "") {
  elMensagem.textContent = texto;
  elMensagem.className = `quiz-mensagem ${tipo}`;
}

function mostrarBotoesDeJogo(jogando) {
  botao("dica").hidden = !jogando || nivel().semDicas === true;
  botao("dica").disabled = false;
  botao("desistir").hidden = !jogando;
  botao("ver").hidden = jogando;
  botao("proximo").hidden = jogando;
}

function desenharTentativas() {
  const total = nivel().tentativas;
  const restantes = total - estado.erros;
  elTentativas.setAttribute("aria-label", `${restantes} de ${total} tentativas restantes`);
  elTentativas.replaceChildren(
    ...Array.from({ length: total }, (_, i) => {
      const bolinha = document.createElement("span");
      if (i >= restantes) bolinha.className = "usada";
      return bolinha;
    }),
  );
}

function atualizarPlacar() {
  q("quiz-acertos").textContent = estado.acertos;
  q("quiz-sequencia").textContent = estado.sequencia;
  q("quiz-recorde").textContent = estado.recorde;
}

function tremer() {
  elForm.classList.remove("tremer");
  void elForm.offsetWidth; // reinicia a animação
  elForm.classList.add("tremer");
}

// Um recorde por nível; o Normal mantém a chave antiga para não perder o recorde de antes dos níveis
function chaveRecorde() {
  return elDificuldade.value === "normal" ? CHAVE_RECORDE : `${CHAVE_RECORDE}:${elDificuldade.value}`;
}

// O recorde fica salvo no navegador; se o armazenamento estiver bloqueado, o jogo segue sem ele
function lerRecorde() {
  try {
    return Number(localStorage.getItem(chaveRecorde())) || 0;
  } catch {
    return 0;
  }
}

function salvarRecorde(valor) {
  try {
    localStorage.setItem(chaveRecorde(), String(valor));
  } catch {
    /* sem armazenamento: o recorde vale só nesta visita */
  }
}

// -------------------------------------------------------------
// Eventos
// -------------------------------------------------------------
document.getElementById("abrir-quiz").addEventListener("click", () => {
  elQuiz.showModal();
  atualizarPlacar();
  if (!estado.atual || estado.revelado) novaRodada();
  else elPalpite.focus();
});

elForm.addEventListener("submit", (evento) => {
  evento.preventDefault();
  chutar(elPalpite.value);
});

elQuiz.addEventListener("click", (evento) => {
  if (evento.target === elQuiz) return elQuiz.close(); // clique no fundo escuro

  const acao = evento.target.closest("[data-acao]")?.dataset.acao;
  if (acao === "fechar") elQuiz.close();
  if (acao === "dica") {
    mostrarDica();
    elPalpite.focus();
  }
  if (acao === "desistir") revelar(false);
  if (acao === "proximo") novaRodada();
  if (acao === "ver") {
    const id = estado.atual.pokemon.id;
    elQuiz.close();
    abrirDetalhes(id);
  }
});

// Trocar a geração começa uma rodada nova, sem contar como erro
elGeracao.addEventListener("change", () => {
  estado.proximo = null;
  estado.vistos.clear();
  if (!estado.revelado) estado.atual = null;
  novaRodada();
});

// Trocar o nível zera a sequência e mostra o recorde daquele nível
elDificuldade.addEventListener("change", () => {
  Object.assign(estado, { sequencia: 0, recorde: lerRecorde() });
  atualizarPlacar();
  novaRodada();
});
