/* Rotina semanal do estudante, lida do back-end (GET /api/rotina-semanal). */
(function () {
  "use strict";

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
  const API = window.JapassouApi;
  const msg = document.getElementById("msg-rotina");

  const ICONE_EDITAR = "assets/icon/SVGs/editar.svg";
  const ICONE_ADICIONAR = "assets/icon/SVGs/figma-adicionar.svg";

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

  // registro = item de GET /api/rotina-semanal para o dia (ou undefined)
  // "Ônibus 03 · 06:30" (nome da rota + horário previsto no ponto escolhido)
  function rotuloDaRota(registro) {
    return [registro.rotaNome, API.formatarHorario(registro.horarioPrevisto)].filter(Boolean).join(" · ");
  }

  function mostrarMensagem(texto) {
    if (!msg) return;
    msg.textContent = texto;
    msg.hidden = !texto;
  }

  function criarLinha(dia, registro, semOnibus) {
    const temRota = Boolean(registro);
    const item = criar("li", "rotina-dia");
    const nome = criar("p", "rotina-dia__nome", dia.nome);
    const informacao = criar("div", "rotina-dia__informacao");
    const rota = criar("p", "rotina-dia__rota", temRota ? rotuloDaRota(registro) : "");
    const ponto = criar("p", "rotina-dia__ponto", temRota ? registro.pontoNome : (semOnibus ? "Não pego ônibus" : "Escolha uma rota"));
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
  if (!lista || !API) return;

  function desenhar(registros) {
    const porDia = {};
    registros.forEach(function (item) {
      porDia[item.diaSemana] = item;
    });
    const semOnibus = API.lerDiasSemOnibus();
    lista.replaceChildren();
    DIAS.forEach(function (dia) {
      const registro = porDia[API.DIAS_API[dia.id]];
      lista.appendChild(criarLinha(dia, registro, semOnibus.indexOf(dia.id) !== -1));
    });
  }

  // Mostra a lista vazia (todos os dias "livres") enquanto carrega ou se der erro.
  desenhar([]);
  API.listarRotina()
    .then(desenhar)
    .catch(function (erro) {
      mostrarMensagem(API.textoDoErro(erro, "ver sua rotina"));
    });
})();
