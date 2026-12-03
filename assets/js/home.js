/* ==========================================================
   home.js
   Tela inicial com dados reais:
   - saudação e instituição: GET /api/perfil
   - rota de hoje: GET /api/rotina-semanal (dia da semana atual) e
     GET /api/rotas/{id} (status da rota)
   - mural de avisos: GET /api/notificacoes (3 mais recentes)

   "Não vou" fica só neste navegador (mesmo recurso de Minha Rotina).
   Sem token na sessão, volta para o login.
   ========================================================== */

(function () {
  "use strict";

  const API = window.JapassouApi;
  const URL_BASE = "http://localhost:8080";
  const CHAVE_TOKEN = "japassou:token";

  const IDS_DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];
  const DIA_ATUAL = IDS_DIAS[new Date().getDay()];

  const TIPOS = {
    IMPORTANTE: { texto: "IMPORTANTE", classe: "importante" },
    SEGURANCA: { texto: "SEGURANÇA", classe: "segurança" },
    COMUNICACAO: { texto: "COMUNICAÇÃO", classe: "comunicação" },
  };

  const el = {
    saudacao: document.getElementById("home-saudacao"),
    instituicao: document.getElementById("home-instituicao"),
    status: document.getElementById("home-status"),
    rota: document.getElementById("home-rota"),
    horario: document.getElementById("home-horario"),
    ponto: document.getElementById("home-ponto"),
    aviso: document.getElementById("home-aviso"),
    erro: document.getElementById("home-erro"),
    mapa: document.getElementById("home-mapa"),
    alterar: document.getElementById("home-alterar"),
    vouHoje: document.getElementById("vou-hoje"),
    naoVou: document.getElementById("nao-vou"),
    mural: document.getElementById("mural-lista"),
  };
  if (!API || !el.rota) return;

  function lerToken() {
    try {
      return sessionStorage.getItem(CHAVE_TOKEN) || "";
    } catch (e) {
      return "";
    }
  }

  if (!lerToken()) {
    window.location.href = "login.html";
    return;
  }

  function mostrarErro(texto) {
    el.erro.textContent = texto;
    el.erro.hidden = !texto;
  }

  // ---------- Perfil ----------
  async function carregarPerfil() {
    const resposta = await fetch(URL_BASE + "/api/perfil", {
      headers: { Authorization: "Bearer " + lerToken() },
    });
    if (!resposta.ok) return;
    const perfil = await resposta.json();
    const primeiro = String(perfil.nomeCompleto || "").trim().split(/\s+/)[0];
    if (primeiro) el.saudacao.textContent = "Oi, " + primeiro + "!";
    if (perfil.instituicaoEnsinoNome) el.instituicao.textContent = perfil.instituicaoEnsinoNome;
  }

  // ---------- Rota de hoje ----------
  function semRotaHoje() {
    el.status.textContent = "Sem rota hoje";
    el.rota.textContent = "Nenhuma rota escolhida";
    el.horario.textContent = "--:--";
    el.ponto.textContent = "Escolha sua rota em Minha Rotina";
    el.aviso.textContent = "Monte sua rotina semanal para acompanhar o ônibus aqui.";
    el.mapa.disabled = true;
    el.alterar.textContent = "Montar Rotina";
    el.alterar.onclick = function () {
      window.location.href = "minhas-rotas.html";
    };
  }

  function mostrarRotaDeHoje(registro, rota) {
    const horario = API.formatarHorario(registro.horarioPrevisto);
    el.status.textContent = (rota && rota.status) || "Rota do dia";
    el.rota.textContent = registro.rotaNome;
    el.horario.textContent = horario || "--:--";
    el.ponto.textContent = registro.pontoNome;
    el.aviso.textContent = horario
      ? "Você pode mudar até a saída do ônibus (" + horario + ")."
      : "Você pode mudar sua rotina quando quiser.";

    el.mapa.disabled = false;
    el.mapa.onclick = function () {
      window.location.href = "tela-acompanhamento.html?rota=" + encodeURIComponent(registro.rotaId);
    };
    el.alterar.onclick = function () {
      window.location.href = "alterar-dia.html?dia=" + DIA_ATUAL;
    };
  }

  function marcarPresenca() {
    const naoVou = API.lerDiasSemOnibus().indexOf(DIA_ATUAL) !== -1;
    el.naoVou.checked = naoVou;
    el.vouHoje.checked = !naoVou;
    [el.vouHoje, el.naoVou].forEach(function (radio) {
      radio.addEventListener("change", function () {
        API.marcarSemOnibus([DIA_ATUAL], el.naoVou.checked);
        atualizarRotulos();
      });
    });
    atualizarRotulos();
  }

  // O protótipo destaca o rótulo ativo com a classe "ativa-amarela".
  function atualizarRotulos() {
    document.querySelectorAll(".seletor-presenca-custom .opcao-btn").forEach(function (rotulo) {
      const radio = document.getElementById(rotulo.getAttribute("for"));
      rotulo.classList.toggle("ativa-amarela", Boolean(radio && radio.checked));
    });
  }

  async function carregarRotinaDeHoje() {
    const rotina = await API.listarRotina();
    const registro = rotina.find(function (r) {
      return r.diaSemana === API.DIAS_API[DIA_ATUAL];
    });
    if (!registro) {
      semRotaHoje();
      return;
    }
    let rota = null;
    try {
      rota = await API.buscarRota(registro.rotaId);
    } catch (e) {
      /* o status é opcional: mostra o resto */
    }
    mostrarRotaDeHoje(registro, rota);
  }

  // ---------- Mural ----------
  function mostrarMural(lista) {
    el.mural.replaceChildren();
    if (!lista.length) {
      const vazio = document.createElement("p");
      vazio.className = "secundario coisas-comuns mural-vazio";
      vazio.textContent = "Nenhum aviso por enquanto.";
      el.mural.appendChild(vazio);
      return;
    }
    lista.slice(0, 3).forEach(function (n, i) {
      const tipo = TIPOS[n.tipo] || TIPOS.COMUNICACAO;
      const titulo = document.createElement("h2");
      titulo.className = tipo.classe + " coisas-comuns mural-item";
      titulo.textContent = tipo.texto;
      const corpo = document.createElement("div");
      corpo.className = "mural-item";
      const destaque = document.createElement("p");
      destaque.className = "destaque coisas-comuns";
      destaque.textContent = n.titulo;
      const secundario = document.createElement("p");
      secundario.className = "secundario coisas-comuns";
      secundario.textContent = n.mensagem;
      corpo.append(destaque, secundario);
      el.mural.append(titulo, corpo);
      if (i < Math.min(lista.length, 3) - 1) {
        const hr = document.createElement("hr");
        hr.className = "linha";
        el.mural.appendChild(hr);
      }
    });
  }

  async function carregarMural() {
    const resposta = await fetch(URL_BASE + "/api/notificacoes", {
      headers: { Authorization: "Bearer " + lerToken() },
    });
    if (!resposta.ok) throw new Error("status " + resposta.status);
    mostrarMural(await resposta.json());
  }

  // ---------- Início ----------
  marcarPresenca();

  carregarPerfil().catch(function () {
    /* a saudação padrão continua */
  });

  carregarRotinaDeHoje().catch(function (erro) {
    semRotaHoje();
    mostrarErro(API.textoDoErro(erro, "ver sua rota de hoje"));
  });

  carregarMural().catch(function () {
    el.mural.replaceChildren();
    const msg = document.createElement("p");
    msg.className = "secundario coisas-comuns mural-vazio";
    msg.textContent = "Não foi possível carregar os avisos agora.";
    el.mural.appendChild(msg);
  });
})();
