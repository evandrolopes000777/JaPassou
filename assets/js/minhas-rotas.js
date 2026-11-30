/* Rotina semanal do usuário; alterações ficam no navegador. */
(function () {
  "use strict";

  const STORAGE_KEY = "japassou:minha-rotina";
  const DIAS = [
    { id: "seg", nome: "Seg", nomeCompleto: "Segunda-Feira", rota: null, ponto: null },
    { id: "ter", nome: "Ter", nomeCompleto: "Terça-Feira", rota: null, ponto: null },
    { id: "qua", nome: "Qua", nomeCompleto: "Quarta-Feira", rota: null, ponto: null },
    { id: "qui", nome: "Qui", nomeCompleto: "Quinta-Feira", rota: null, ponto: null },
    { id: "sex", nome: "Sex", nomeCompleto: "Sexta-Feira", rota: null, ponto: null },
    { id: "sab", nome: "Sáb", nomeCompleto: "Sábado", rota: null, ponto: null },
    { id: "dom", nome: "Dom", nomeCompleto: "Domingo", rota: null, ponto: null },
  ];

  const DIA_ATUAL = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"][new Date().getDay()];
  const ROTAS = window.JAPASSOU_ROTAS_IFBA || {};

  const ICONE_EDITAR = "assets/icon/SVGs/editar.svg";
  const ICONE_ADICIONAR = "assets/icon/SVGs/figma-adicionar.svg";

  function lerRotina() {
    try {
      const salva = localStorage.getItem(STORAGE_KEY);
      return salva ? JSON.parse(salva) : {};
    } catch (_) {
      return {};
    }
  }

  function obterDia(dia, rotina) {
    const salvo = rotina[dia.id];
    if (!salvo) return dia;
    return { ...dia, ...salvo };
  }

  function criar(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
  }

  function abrirEdicao(dia) {
    const url = new URL("alterar-dia.html", window.location.href);
    url.searchParams.set("dia", dia.id);
    window.location.href = url.toString();
  }

  function criarLinha(dia, rotina) {
    const atual = obterDia(dia, rotina);
    const temRota = Boolean(atual.rota && ROTAS[atual.rota]);
    const item = criar("li", "rotina-dia");
    const nome = criar("p", "rotina-dia__nome", dia.nome);
    const informacao = criar("div", "rotina-dia__informacao");
    const rota = criar("p", "rotina-dia__rota", temRota ? ROTAS[atual.rota].cardLabel : "");
    const ponto = criar("p", "rotina-dia__ponto", temRota ? (atual.ponto || "Escolha o ponto de embarque") : (atual.semOnibus ? "Não pego ônibus" : "Escolha uma rota"));
    if (!temRota) ponto.classList.add("rotina-dia__ponto--livre");
    const ehHoje = dia.id === DIA_ATUAL;
    if (ehHoje) item.classList.add("rotina-dia--hoje");
    informacao.append(rota, ponto);

    const acao = criar("button", "rotina-dia__acao");
    acao.type = "button";
    acao.setAttribute("aria-label", (temRota ? "Alterar rota de " : "Adicionar rota para ") + dia.nomeCompleto);
    acao.addEventListener("click", function () { abrirEdicao(dia); });

    const icone = document.createElement("img");
    icone.className = "rotina-dia__icone";
    icone.alt = "";
    icone.src = temRota ? ICONE_EDITAR : ICONE_ADICIONAR;
    acao.appendChild(icone);

    item.append(nome, informacao, acao);
    if (ehHoje) item.appendChild(criar("span", "rotina-dia__hoje", "Hoje"));
    return item;
  }

  const lista = document.getElementById("lista-rotina");
  if (!lista) return;
  const rotina = lerRotina();
  DIAS.forEach(function (dia) { lista.appendChild(criarLinha(dia, rotina)); });
})();
