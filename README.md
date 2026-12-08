<div align="center">

# Pokédex

**Uma Pokédex simples e rápida, feita com HTML, CSS e JavaScript puro, consumindo a PokéAPI.**

[**▶ Abrir a Pokédex**](https://ryanbragajr.github.io/pokedex/)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![PokéAPI](https://img.shields.io/badge/API-Pok%C3%A9API-2a9d8f?style=flat-square)

</div>

---

## ✨ O que ela faz

- **Lista os 1025 Pokémon** da Pokédex Nacional, de 24 em 24, com o botão "Carregar mais", e **filtro por geração** (de Kanto a Paldea).
- **Busca por nome ou número**, em vários formatos: `Pikachu`, `25`, `#0025` e até `mr mime`.
- **Cards** com a arte oficial, o número, o nome e os tipos traduzidos (Fogo, Água, Planta…), cada um com a sua cor.
- **Detalhes ao clicar**: altura, peso, habilidades e os 6 status base em barras, com o total.
- **Navegação** entre Pokémon pela janela de detalhes, com os botões ou as setas ← → do teclado.
- **Quiz "Quem é esse Pokémon?"**: adivinhe pela silhueta. A cada erro aparece uma dica (geração e região, depois o tipo e por fim a letra inicial). Tem **3 níveis**: Fácil (6 tentativas, já começa com a dica da geração), Normal (4 tentativas) e Difícil (3 tentativas, sem dicas). Tem placar, sequência, recorde por nível salvo no navegador, autocompletar com os 1025 nomes e filtro por geração.
- **Estados de carregamento e de erro**: cards "fantasma" enquanto os dados chegam e mensagens claras se a internet cair ou o Pokémon não existir.
- **Acessível**: cards são botões, a janela usa `<dialog>` (Esc fecha e o foco volta ao card) e as animações respeitam o "reduzir movimento" do sistema.
- **Responsiva**: funciona do celular ao monitor grande.

## 🧠 Como funciona por dentro

- **Consumo de API com `fetch` e `async/await`**: primeiro a lista de nomes (`/pokemon?limit=24&offset=...`), depois os detalhes de cada Pokémon **em paralelo** com `Promise.all`.
- **Cache em memória** (`Map`): um Pokémon já baixado não é pedido de novo. Por isso voltar da busca para a lista é instantâneo.
- **Dados simplificados**: a resposta da API é enorme; a função `simplificar()` guarda só o que a Pokédex usa e já converte as unidades (a API usa decímetros e hectogramas).
- **Segurança**: os textos vindos da API são inseridos com `textContent`, nunca como HTML.
- **Quiz sem espera**: enquanto você pensa, o próximo Pokémon (dados e imagem) já está sendo baixado. A silhueta é a própria arte oficial com `filter: brightness(0)`, e a revelação é uma transição desse filtro.
- **Palpites tolerantes**: `Mr. Mime`, `mr mime` e `MR-MIME` contam como o mesmo nome; um nome que não existe não gasta tentativa.

## 📁 Estrutura

```
pokedex/
├── index.html   # estrutura da página, a janela de detalhes e a do quiz
├── style.css    # visual (mesmas cores do meu perfil)
├── script.js    # API, cache, lista, busca e detalhes
├── quiz.js      # quiz "Quem é esse Pokémon?"
└── favicon.svg  # a bola do logo, desenhada em SVG
```

## ▶️ Como rodar

Não precisa instalar nada. Clone o repositório e abra o `index.html` no navegador:

```bash
git clone https://github.com/RyanBragajr/pokedex.git
```

## 📌 Créditos

- Dados e imagens: [PokéAPI](https://pokeapi.co), uma API pública e gratuita.
- Pokémon e seus nomes são marcas da Nintendo, Creatures Inc. e GAME FREAK. Este é um projeto de estudo, sem fins comerciais.

## 👤 Autor

**Ryan Amorim de Castro Santana**, Ciência da Computação · FIAP Paulista

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=flat-square)](https://www.linkedin.com/in/ryan-amorim-braga/) [![GitHub](https://img.shields.io/badge/GitHub-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/RyanBragajr)
