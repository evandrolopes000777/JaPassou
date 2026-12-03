/* ==========================================================
   api-rotina.js
   Acesso ao back-end usado pelas telas "Minha rotina" e "Alterar dia".
   Compartilhado por minhas-rotas.js e alterar-dia.js (window.JapassouApi).

   Endpoints (docs/API.md do back; todos exigem Authorization: Bearer <token>):
   - GET    /api/perfil                       -> instituicaoEnsinoId do estudante
   - GET    /api/rotas?instituicaoEnsinoId=   -> rotas ativas da instituição
   - GET    /api/rotina-semanal               -> rotina do estudante (um item por dia)
   - PUT    /api/rotina-semanal/{DIA}         { rotaId, pontoId, aplicarAosOutrosDiasUteis }
   - DELETE /api/rotina-semanal/{DIA}         204 (404 se o dia já estava vazio)
   {DIA} = SEGUNDA, TERCA, QUARTA, QUINTA, SEXTA, SABADO ou DOMINGO.

   Erros: 400 traz { mensagem } (regra de negócio); 401/403 = sessão
   expirada (sem corpo padronizado); outros = erro do servidor.

   "Não pego ônibus": o back-end só guarda dias COM rota. Esse estado fica
   no navegador, apenas para exibição (um dia sem rota vira "Não pego ônibus").
   ========================================================== */

(function () {
  "use strict";

  const URL_BASE = "http://localhost:8080";
  const CHAVE_TOKEN = "japassou:token"; // mesma chave gravada por login.js
  const CHAVE_USUARIO = "japassou:usuario";
  const CHAVE_SEM_ONIBUS = "japassou:sem-onibus:";

  const DIAS_API = {
    seg: "SEGUNDA",
    ter: "TERCA",
    qua: "QUARTA",
    qui: "QUINTA",
    sex: "SEXTA",
    sab: "SABADO",
    dom: "DOMINGO",
  };
  const DIAS_UTEIS = ["seg", "ter", "qua", "qui", "sex"];

  function criarErro(codigo, mensagem) {
    const e = new Error(codigo);
    e.codigo = codigo;
    e.mensagem = mensagem || "";
    return e;
  }

  function lerToken() {
    try {
      return sessionStorage.getItem(CHAVE_TOKEN) || "";
    } catch (e) {
      return "";
    }
  }

  async function chamar(metodo, caminho, corpo) {
    const token = lerToken();
    if (!token) throw criarErro("SESSAO");

    let resposta;
    try {
      resposta = await fetch(URL_BASE + caminho, {
        method: metodo,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: corpo ? JSON.stringify(corpo) : undefined,
      });
    } catch (e) {
      throw criarErro("REDE");
    }

    if (resposta.ok) return resposta.status === 204 ? null : resposta.json();

    let erro = null;
    try {
      erro = await resposta.json();
    } catch (e) {
      /* sem corpo padronizado */
    }
    const mensagem = erro && typeof erro.mensagem === "string" ? erro.mensagem : "";
    if (resposta.status === 400) throw criarErro("REGRA", mensagem);
    if (resposta.status === 404) throw criarErro("NAO_ENCONTRADO", mensagem);
    if (resposta.status === 401 || resposta.status === 403) throw criarErro("SESSAO", mensagem);
    throw criarErro("SERVIDOR", mensagem);
  }

  function textoDoErro(erro, acao) {
    if (erro && erro.codigo === "REDE") {
      return "Sem conexão com o servidor. Verifique sua internet e tente novamente.";
    }
    if (erro && erro.codigo === "SESSAO") {
      return "Sua sessão expirou. Entre novamente para " + acao + ".";
    }
    if (erro && erro.codigo === "REGRA" && erro.mensagem) {
      return erro.mensagem;
    }
    return "Não foi possível concluir agora. Tente novamente em instantes.";
  }

  // "06:30:00" -> "06:30"
  function formatarHorario(horario) {
    return typeof horario === "string" ? horario.slice(0, 5) : "";
  }

  // ---------- Rotina ----------
  function listarRotina() {
    return chamar("GET", "/api/rotina-semanal");
  }

  function salvarDia(idDia, rotaId, pontoId, aplicarAosDiasUteis) {
    return chamar("PUT", "/api/rotina-semanal/" + DIAS_API[idDia], {
      rotaId: rotaId,
      pontoId: pontoId,
      aplicarAosOutrosDiasUteis: Boolean(aplicarAosDiasUteis),
    });
  }

  // Dia que já estava vazio não é erro (o back responde 404).
  async function removerDia(idDia) {
    try {
      await chamar("DELETE", "/api/rotina-semanal/" + DIAS_API[idDia]);
    } catch (erro) {
      if (!erro || erro.codigo !== "NAO_ENCONTRADO") throw erro;
    }
  }

  // ---------- Rotas da instituição do estudante ----------
  async function listarRotasDoEstudante() {
    const perfil = await chamar("GET", "/api/perfil");
    if (perfil.instituicaoEnsinoId == null) {
      throw criarErro("REGRA", "Seu perfil não tem instituição de ensino vinculada.");
    }
    const rotas = await chamar(
      "GET",
      "/api/rotas?instituicaoEnsinoId=" + encodeURIComponent(perfil.instituicaoEnsinoId)
    );
    return rotas.map(function (rota) {
      const pontos = (rota.pontos || []).slice().sort(function (a, b) {
        return a.ordem - b.ordem;
      });
      return Object.assign({}, rota, { pontos: pontos });
    });
  }

  // Uma rota pelo id, com as paradas em ordem (usada pelo mapa e pelo acompanhamento).
  async function buscarRota(id) {
    const rota = await chamar("GET", "/api/rotas/" + encodeURIComponent(id));
    const pontos = (rota.pontos || []).slice().sort(function (a, b) {
      return a.ordem - b.ordem;
    });
    return Object.assign({}, rota, { pontos: pontos });
  }

  // Primeiro horário previsto da rota (saída), já formatado.
  function saidaDaRota(rota) {
    const primeiro = rota.pontos.find(function (p) {
      return p.horarioPrevisto;
    });
    return primeiro ? formatarHorario(primeiro.horarioPrevisto) : "";
  }

  // ---------- "Não pego ônibus" (só neste navegador) ----------
  function chaveSemOnibus() {
    try {
      const usuario = JSON.parse(sessionStorage.getItem(CHAVE_USUARIO));
      return CHAVE_SEM_ONIBUS + (usuario && usuario.id != null ? usuario.id : "");
    } catch (e) {
      return CHAVE_SEM_ONIBUS;
    }
  }

  function lerDiasSemOnibus() {
    try {
      const lista = JSON.parse(localStorage.getItem(chaveSemOnibus()));
      return Array.isArray(lista) ? lista : [];
    } catch (e) {
      return [];
    }
  }

  function marcarSemOnibus(idsDias, valor) {
    try {
      const atuais = lerDiasSemOnibus().filter(function (id) {
        return idsDias.indexOf(id) === -1;
      });
      localStorage.setItem(chaveSemOnibus(), JSON.stringify(valor ? atuais.concat(idsDias) : atuais));
    } catch (e) {
      /* sem storage: só perde o rótulo "Não pego ônibus" */
    }
  }

  window.JapassouApi = {
    DIAS_API: DIAS_API,
    DIAS_UTEIS: DIAS_UTEIS,
    textoDoErro: textoDoErro,
    formatarHorario: formatarHorario,
    listarRotina: listarRotina,
    salvarDia: salvarDia,
    removerDia: removerDia,
    listarRotasDoEstudante: listarRotasDoEstudante,
    buscarRota: buscarRota,
    saidaDaRota: saidaDaRota,
    lerDiasSemOnibus: lerDiasSemOnibus,
    marcarSemOnibus: marcarSemOnibus,
  };
})();
