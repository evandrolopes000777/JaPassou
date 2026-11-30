/* Edição funcional da rota e do ponto de embarque de um dia da rotina. */
(function () {
  "use strict";

  const STORAGE_KEY = "japassou:minha-rotina";
  const DIAS = {
    seg: { curto: "Seg", titulo: "Segunda-Feira", texto: "segundas-feiras", util: true },
    ter: { curto: "Ter", titulo: "Terça-Feira", texto: "terças-feiras", util: true },
    qua: { curto: "Qua", titulo: "Quarta-Feira", texto: "quartas-feiras", util: true },
    qui: { curto: "Qui", titulo: "Quinta-Feira", texto: "quintas-feiras", util: true },
    sex: { curto: "Sex", titulo: "Sexta-Feira", texto: "sextas-feiras", util: true },
    sab: { curto: "Sáb", titulo: "Sábado", texto: "sábados", util: false },
    dom: { curto: "Dom", titulo: "Domingo", texto: "domingos", util: false },
  };

  const ROTAS = window.JAPASSOU_ROTAS_IFBA || {};
  const DIAS_UTEIS = ["seg", "ter", "qua", "qui", "sex"];

  const parametros = new URLSearchParams(window.location.search);
  const idDia = DIAS[parametros.get("dia")] ? parametros.get("dia") : "qui";
  const dia = DIAS[idDia];
  const titulo = document.getElementById("titulo-dia");
  const descricao = document.getElementById("descricao-dia");
  const selectRota = document.getElementById("rota");
  const selectPonto = document.getElementById("ponto");
  const detalhesRota = document.getElementById("detalhes-rota");
  const checkbox = document.getElementById("aplicar-dias-uteis");
  const formulario = document.getElementById("form-editar-dia");
  const status = document.getElementById("status-edicao");

  function lerRotina() {
    try {
      const salva = localStorage.getItem(STORAGE_KEY);
      return salva ? JSON.parse(salva) : {};
    } catch (_) {
      return {};
    }
  }

  function gravarRotina(rotina) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rotina));
      return true;
    } catch (_) {
      status.textContent = "Não foi possível salvar neste navegador.";
      return false;
    }
  }

  function preencherSelect(select, opcoes, valor, vazio) {
    select.replaceChildren();
    if (vazio) {
      const opcaoVazia = document.createElement("option");
      opcaoVazia.value = "";
      opcaoVazia.textContent = vazio;
      select.appendChild(opcaoVazia);
    }
    opcoes.forEach(function (opcao) {
      const elemento = document.createElement("option");
      elemento.value = opcao.valor;
      elemento.textContent = opcao.texto;
      select.appendChild(elemento);
    });
    select.value = valor || "";
  }

  function atualizarPontos(valor, pontoAtual) {
    const rota = ROTAS[valor];
    const pontos = rota ? rota.pontos.map(function (ponto) { return { valor: ponto, texto: ponto }; }) : [];
    preencherSelect(selectPonto, pontos, pontoAtual && pontos.some(function (p) { return p.valor === pontoAtual; }) ? pontoAtual : "", "Selecione o ponto");
    selectPonto.disabled = !rota;
    detalhesRota.textContent = rota
      ? "Motorista(s): " + rota.motorista + " · Saída " + rota.partida + " · Retorno " + rota.retorno
      : "";
  }

  function lerEscolhaAtual() {
    const rotina = lerRotina();
    const salvo = rotina[idDia];
    const rota = salvo?.semOnibus ? "none" : (salvo?.rota || "");
    return { rota: rota, ponto: salvo?.ponto || "" };
  }

  function salvar() {
    const rotina = lerRotina();
    const valor = selectRota.value;
    const escolha = valor === "none"
      ? { rota: null, ponto: null, semOnibus: true }
      : { rota: valor, ponto: selectPonto.value, semOnibus: false };
    rotina[idDia] = escolha;
    if (checkbox.checked && dia.util) {
      DIAS_UTEIS.forEach(function (outroDia) {
        if (outroDia !== idDia) rotina[outroDia] = { ...escolha };
      });
    }
    if (!gravarRotina(rotina)) return;
    window.location.href = "minhas-rotas.html";
  }

  titulo.textContent = dia.titulo;
  descricao.textContent = "A mudança vale para todas as " + dia.texto;
  const opcoesRota = Object.entries(ROTAS).map(function (entrada) {
    return { valor: entrada[0], texto: entrada[1].label };
  });
  opcoesRota.push({ valor: "none", texto: "Não pego ônibus" });
  preencherSelect(selectRota, opcoesRota, "", "Selecione uma rota");

  const atual = lerEscolhaAtual();
  selectRota.value = atual.rota;
  atualizarPontos(atual.rota, atual.ponto);
  selectRota.addEventListener("change", function () { atualizarPontos(selectRota.value, ""); });

  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    salvar();
  });

  document.getElementById("remover-rota").addEventListener("click", function () {
    const rotina = lerRotina();
    rotina[idDia] = { rota: null, ponto: null, semOnibus: false };
    if (!gravarRotina(rotina)) return;
    window.location.href = "minhas-rotas.html";
  });
})();
