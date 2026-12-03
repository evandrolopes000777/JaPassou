/* ==========================================================
   api-sugestoes.js
   Acesso ao back-end usado pelas telas de sugestões ("Nova sugestão" e
   o mural "Sugestões"). Disponível em window.JapassouSugestoes.

   Endpoints (docs/API.md do back; todos exigem Authorization: Bearer <token>):
   - GET    /api/sugestoes                  -> lista (padrão: mais recentes primeiro)
   - POST   /api/sugestoes                  { titulo, descricao, tipo } -> 201 + sugestão
   - PUT    /api/sugestoes/{id}/voto        { util: true|false } -> 200 + sugestão
   - DELETE /api/sugestoes/{id}/voto        -> 200 + sugestão (desfaz o voto)
   Sugestão: { id, titulo, descricao, tipo, status, autorId, autorNome,
               dataCriacao, totalUteis, totalNaoUteis, meuVoto }
   meuVoto: true (útil), false (não útil) ou null (sem voto).
   tipo: MELHORIA | PROBLEMA | NOVA_FUNCIONALIDADE | OUTRO
   status: EM_ANALISE | ACEITA | IMPLEMENTADA (só o administrador altera)

   Erros: 400 { mensagem, detalhes: ["campo: mensagem"] } (validação);
   401/403 = sessão expirada (sem corpo padronizado).
   ========================================================== */

(function () {
  "use strict";

  const URL_BASE = "http://localhost:8080";
  const CHAVE_TOKEN = "japassou:token"; // mesma chave gravada por login.js

  // Texto e classe do selo de cada status (as classes estão em sugestoes-comunidade.css).
  const STATUS = {
    EM_ANALISE: { texto: "Em análise", classe: "selo--analise" },
    ACEITA: { texto: "Aceita", classe: "selo--aceita" },
    IMPLEMENTADA: { texto: "Implementada", classe: "selo--implementada" },
  };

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

  // "titulo: O título deve ter..." -> "O título deve ter..."
  function mensagensDosDetalhes(detalhes) {
    return detalhes
      .map(function (item) {
        const i = String(item).indexOf(": ");
        return i > 0 ? String(item).slice(i + 2) : String(item);
      })
      .join(" ");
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

    if (resposta.ok) return resposta.json();

    let erro = null;
    try {
      erro = await resposta.json();
    } catch (e) {
      /* sem corpo padronizado */
    }
    const detalhes = erro && Array.isArray(erro.detalhes) ? erro.detalhes : [];
    const mensagem =
      detalhes.length > 0
        ? mensagensDosDetalhes(detalhes)
        : erro && typeof erro.mensagem === "string"
          ? erro.mensagem
          : "";
    if (resposta.status === 400) throw criarErro("REGRA", mensagem);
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

  window.JapassouSugestoes = {
    STATUS: STATUS,
    textoDoErro: textoDoErro,
    listar: function () {
      return chamar("GET", "/api/sugestoes");
    },
    criar: function (dados) {
      return chamar("POST", "/api/sugestoes", dados);
    },
    votar: function (id, util) {
      return chamar("PUT", "/api/sugestoes/" + encodeURIComponent(id) + "/voto", { util: util });
    },
    removerVoto: function (id) {
      return chamar("DELETE", "/api/sugestoes/" + encodeURIComponent(id) + "/voto");
    },
  };
})();
