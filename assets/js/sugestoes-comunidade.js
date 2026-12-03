/* Mural de sugestões: lista, ordena e vota pelo back-end (ver api-sugestoes.js). */
(function () {
  "use strict";

  const API = window.JapassouSugestoes;
  const lista = document.getElementById("lista");
  const msg = document.getElementById("msg-api");
  const abas = document.querySelectorAll(".aba");

  function mostrarMensagem(texto) {
    msg.textContent = texto;
    msg.hidden = !texto;
  }

  // Cria um card (textContent evita injeção de HTML)
  function criarCard(s) {
    const el = (tag, classe, texto) => {
      const e = document.createElement(tag);
      if (classe) e.className = classe;
      if (texto) e.textContent = texto;
      return e;
    };

    const status = API.STATUS[s.status] || API.STATUS.EM_ANALISE;
    const card = el("article", "sug-card");
    card.dataset.id = s.id;
    card.dataset.util = s.totalUteis;
    card.dataset.recente = Date.parse(s.dataCriacao) || 0;

    const topo = el("div", "sug-card__topo");
    topo.append(el("h2", "sug-card__titulo", s.titulo), el("span", "selo " + status.classe, status.texto));

    const acoes = el("div", "sug-card__acoes");
    [["util", "Útil", true], ["nao-util", "Não útil", false]].forEach(([voto, texto, valor]) => {
      const b = el("button", "btn-voto", texto);
      b.type = "button";
      b.dataset.voto = voto;
      b.setAttribute("aria-pressed", String(s.meuVoto === valor));
      acoes.appendChild(b);
    });

    card.append(topo, el("p", "sug-card__desc", s.descricao), acoes);
    return card;
  }

  // Ordena: "util" = mais votos úteis primeiro; "recente" = mais novo primeiro
  function ordenar(campo) {
    const desempate = campo === "util" ? "recente" : "util";
    [...lista.children]
      .filter((c) => c.dataset.id)
      .sort((a, b) => (b.dataset[campo] - a.dataset[campo]) || (b.dataset[desempate] - a.dataset[desempate]))
      .forEach((c) => lista.appendChild(c));
  }

  function ordemAtual() {
    const ativa = [...abas].find((a) => a.getAttribute("aria-pressed") === "true");
    return ativa && ativa.dataset.ordem === "recente" ? "recente" : "util";
  }

  function selecionarAba(aba) {
    abas.forEach((a) => a.setAttribute("aria-pressed", String(a === aba)));
    ordenar(aba.dataset.ordem === "util" ? "util" : "recente");
  }

  abas.forEach((aba) => aba.addEventListener("click", () => selecionarAba(aba)));

  // Se veio de "Nova sugestão" (?aba=recentes), abre direto em Recentes
  const abaInicial = new URLSearchParams(location.search).get("aba") === "recentes"
    ? document.querySelector('[data-ordem="recente"]')
    : document.querySelector('[data-ordem="util"]');
  abas.forEach((a) => a.setAttribute("aria-pressed", String(a === abaInicial)));

  function mostrarVazio() {
    const p = document.createElement("p");
    p.className = "lista-vazia";
    p.textContent = "Ainda não há sugestões. Seja o primeiro a enviar!";
    lista.appendChild(p);
  }

  // Carrega as sugestões do back-end e coloca no mural
  API.listar()
    .then((sugestoes) => {
      sugestoes.forEach((s) => lista.appendChild(criarCard(s)));
      if (sugestoes.length === 0) mostrarVazio();
      ordenar(ordemAtual());
    })
    .catch((erro) => mostrarMensagem(API.textoDoErro(erro, "ver as sugestões")));

  // Votar: só um voto por sugestão; clicar de novo remove o voto (a tela é redesenhada com a resposta do back)
  lista.addEventListener("click", async (e) => {
    const btn = e.target.closest(".btn-voto");
    if (!btn) return;
    const card = btn.closest(".sug-card");
    const botoes = card.querySelectorAll(".btn-voto");
    const jaMarcado = btn.getAttribute("aria-pressed") === "true";

    mostrarMensagem("");
    botoes.forEach((b) => (b.disabled = true));
    try {
      const atualizada = jaMarcado
        ? await API.removerVoto(card.dataset.id)
        : await API.votar(card.dataset.id, btn.dataset.voto === "util");
      card.replaceWith(criarCard(atualizada));
    } catch (erro) {
      mostrarMensagem(API.textoDoErro(erro, "votar"));
      botoes.forEach((b) => (b.disabled = false));
    }
  });
})();
