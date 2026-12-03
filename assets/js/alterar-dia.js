/* Edição da rota e do ponto de embarque de um dia da rotina (back-end: /api/rotina-semanal). */
(function () {
  "use strict";

  const DIAS = {
    seg: { curto: "Seg", titulo: "Segunda-Feira", texto: "segundas-feiras", util: true },
    ter: { curto: "Ter", titulo: "Terça-Feira", texto: "terças-feiras", util: true },
    qua: { curto: "Qua", titulo: "Quarta-Feira", texto: "quartas-feiras", util: true },
    qui: { curto: "Qui", titulo: "Quinta-Feira", texto: "quintas-feiras", util: true },
    sex: { curto: "Sex", titulo: "Sexta-Feira", texto: "sextas-feiras", util: true },
    sab: { curto: "Sáb", titulo: "Sábado", texto: "sábados", util: false },
    dom: { curto: "Dom", titulo: "Domingo", texto: "domingos", util: false },
  };

  const API = window.JapassouApi;
  if (!API) return;
  const DIAS_UTEIS = API.DIAS_UTEIS;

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
  const msg = document.getElementById("msg-rotina");
  const botaoSalvar = formulario.querySelector(".editar-dia__salvar");
  const botaoRemover = document.getElementById("remover-rota");

  let rotas = []; // rotas ativas da instituição do estudante (GET /api/rotas)

  function mostrarMensagem(texto) {
    status.textContent = texto;
    if (!msg) return;
    msg.textContent = texto;
    msg.hidden = !texto;
  }

  function ocupado(valor) {
    botaoSalvar.disabled = valor;
    botaoRemover.disabled = valor;
  }

  function rotaPorId(id) {
    return rotas.find(function (rota) { return String(rota.id) === String(id); });
  }

  // "Manhã · 06:30 · Ônibus 03" (turno, saída e nome da rota)
  function rotuloDaRota(rota) {
    return [rota.turno, API.saidaDaRota(rota), rota.nome].filter(Boolean).join(" · ");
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
    const rota = rotaPorId(valor);
    const pontos = rota ? rota.pontos.map(function (ponto) { return { valor: String(ponto.pontoId), texto: ponto.pontoNome }; }) : [];
    preencherSelect(selectPonto, pontos, pontoAtual && pontos.some(function (p) { return p.valor === String(pontoAtual); }) ? String(pontoAtual) : "", "Selecione o ponto");
    selectPonto.disabled = !rota;
    detalhesRota.textContent = rota
      ? "Turno: " + rota.turno + (API.saidaDaRota(rota) ? " · Saída " + API.saidaDaRota(rota) : "")
      : "";
  }

  // registro = item de GET /api/rotina-semanal para este dia (ou undefined)
  function lerEscolhaAtual(registro) {
    if (registro && rotaPorId(registro.rotaId)) {
      return { rota: String(registro.rotaId), ponto: String(registro.pontoId) };
    }
    if (!registro && API.lerDiasSemOnibus().indexOf(idDia) !== -1) return { rota: "none", ponto: "" };
    return { rota: "", ponto: "" };
  }

  // Dias que a ação atinge: o próprio dia e, se marcado, os outros dias úteis.
  function diasAfetados() {
    return checkbox.checked && dia.util ? DIAS_UTEIS : [idDia];
  }

  async function salvar() {
    const valor = selectRota.value;
    mostrarMensagem("");
    ocupado(true);
    try {
      if (valor === "none") {
        const dias = diasAfetados();
        await Promise.all(dias.map(API.removerDia));
        API.marcarSemOnibus(dias, true);
      } else {
        await API.salvarDia(idDia, Number(valor), Number(selectPonto.value), checkbox.checked && dia.util);
        API.marcarSemOnibus(diasAfetados(), false);
      }
      window.location.href = "minhas-rotas.html";
    } catch (erro) {
      mostrarMensagem(API.textoDoErro(erro, "salvar a rotina"));
      ocupado(false);
    }
  }

  async function remover() {
    mostrarMensagem("");
    ocupado(true);
    try {
      await API.removerDia(idDia);
      API.marcarSemOnibus([idDia], false);
      window.location.href = "minhas-rotas.html";
    } catch (erro) {
      mostrarMensagem(API.textoDoErro(erro, "remover a rota"));
      ocupado(false);
    }
  }

  titulo.textContent = dia.titulo;
  descricao.textContent = "A mudança vale para todas as " + dia.texto;

  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    salvar();
  });
  botaoRemover.addEventListener("click", remover);
  selectRota.addEventListener("change", function () { atualizarPontos(selectRota.value, ""); });

  // Carrega as rotas da instituição e a escolha atual deste dia.
  ocupado(true);
  preencherSelect(selectRota, [], "", "Carregando rotas…");
  Promise.all([API.listarRotasDoEstudante(), API.listarRotina()])
    .then(function (resultado) {
      rotas = resultado[0];
      const registro = resultado[1].find(function (item) { return item.diaSemana === API.DIAS_API[idDia]; });

      const opcoesRota = rotas.map(function (rota) {
        return { valor: String(rota.id), texto: rotuloDaRota(rota) };
      });
      opcoesRota.push({ valor: "none", texto: "Não pego ônibus" });
      preencherSelect(selectRota, opcoesRota, "", "Selecione uma rota");

      const atual = lerEscolhaAtual(registro);
      selectRota.value = atual.rota;
      atualizarPontos(atual.rota, atual.ponto);
      ocupado(false);
    })
    .catch(function (erro) {
      preencherSelect(selectRota, [], "", "Não foi possível carregar");
      mostrarMensagem(API.textoDoErro(erro, "editar a rotina"));
    });
})();
