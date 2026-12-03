/* ==========================================================
   notificacoes.js
   Painel de notificações: lista os avisos gerais da administração.

   Contrato (docs/API.md do back-end):
     GET /api/notificacoes -> 200 [{ id, titulo, mensagem, tipo, dataCriacao }]
       tipo: IMPORTANTE | SEGURANCA | COMUNICACAO
       dataCriacao: "2026-12-02T10:00:00" (da mais recente para a mais antiga)
     401/403 sem corpo padronizado = token ausente ou expirado.

   Sem token na sessão, volta para o login.
   ========================================================== */

(function () {
  "use strict";

  const URL_BASE = "http://localhost:8080";
  const CHAVE_TOKEN = "japassou:token";

  const TIPOS = {
    IMPORTANTE: { texto: "IMPORTANTE", classe: "notificacao--importante" },
    SEGURANCA: { texto: "SEGURANÇA", classe: "notificacao--seguranca" },
    COMUNICACAO: { texto: "COMUNICAÇÃO", classe: "notificacao--comunicacao" },
  };

  const lista = document.getElementById("notificacoes-lista");
  const msg = document.getElementById("notificacoes-msg");
  if (!lista) return;

  function lerToken() {
    try {
      return sessionStorage.getItem(CHAVE_TOKEN) || "";
    } catch (e) {
      return "";
    }
  }

  function mostrarMensagem(texto) {
    msg.textContent = texto;
    msg.hidden = !texto;
  }

  // "2026-12-02T10:00:00" -> "02/12/2026 10:00"
  function formatarData(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso || ""));
    return m ? m[3] + "/" + m[2] + "/" + m[1] + " " + m[4] + ":" + m[5] : "";
  }

  function criar(tag, classe, conteudo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (conteudo !== undefined) e.textContent = conteudo;
    return e;
  }

  function desenhar(notificacoes) {
    lista.replaceChildren();
    if (!notificacoes.length) {
      mostrarMensagem("Nenhuma notificação por enquanto.");
      return;
    }
    mostrarMensagem("");
    notificacoes.forEach(function (n) {
      const tipo = TIPOS[n.tipo] || TIPOS.COMUNICACAO;
      const item = criar("li", "notificacao " + tipo.classe);
      const topo = criar("div", "notificacao__topo");
      topo.append(criar("span", "notificacao__tipo", tipo.texto), criar("span", "notificacao__data", formatarData(n.dataCriacao)));
      item.append(topo, criar("h2", "notificacao__titulo", n.titulo), criar("p", "notificacao__mensagem", n.mensagem));
      lista.appendChild(item);
    });
  }

  async function carregar() {
    const token = lerToken();
    if (!token) {
      window.location.href = "login.html";
      return;
    }

    let resposta;
    try {
      resposta = await fetch(URL_BASE + "/api/notificacoes", {
        headers: { Authorization: "Bearer " + token },
      });
    } catch (e) {
      mostrarMensagem("Sem conexão com o servidor. Verifique se a API está rodando e tente novamente.");
      return;
    }

    if (resposta.status === 401 || resposta.status === 403) {
      mostrarMensagem("Sua sessão expirou. Entre novamente para ver as notificações.");
      return;
    }
    if (!resposta.ok) {
      mostrarMensagem("Não foi possível carregar as notificações agora.");
      return;
    }
    desenhar(await resposta.json());
  }

  carregar();
})();
