/* ==========================================================
   tela-perfil.js
   Mostra o perfil do usuário logado (nome, e-mail e instituição)
   com os dados reais da API.

   Contrato (docs/API.md do back-end):
     GET /api/perfil -> 200 { id, nomeCompleto, email, perfil,
                              instituicaoEnsinoId, instituicaoEnsinoNome }
     401/403 sem corpo padronizado = token ausente ou expirado.

   Sem token na sessão, volta para o login. O botão "Sair" leva ao
   login.html, que apaga a sessão (ver login.js).
   ========================================================== */

(function () {
  "use strict";

  const URL_BASE = "http://localhost:8080";
  const CHAVE_TOKEN = "japassou:token";
  const CHAVE_USUARIO = "japassou:usuario";
  const PAGINA_LOGIN = "login.html";

  const elAvatar = document.getElementById("perfil-avatar");
  const elNome = document.getElementById("perfil-nome");
  const elEmail = document.getElementById("perfil-email");
  const elInstituicao = document.getElementById("perfil-instituicao");
  const elAviso = document.getElementById("perfil-aviso");
  if (!elNome) return;

  function lerToken() {
    try {
      return sessionStorage.getItem(CHAVE_TOKEN) || "";
    } catch (e) {
      return "";
    }
  }

  function mostrarAviso(texto) {
    elAviso.textContent = texto;
    elAviso.hidden = !texto;
  }

  function preencher(perfil) {
    const nome = (perfil.nomeCompleto || "").trim();
    elNome.textContent = nome || "Aluno";
    elEmail.textContent = perfil.email || "";
    elInstituicao.textContent = perfil.instituicaoEnsinoNome || "";
    elInstituicao.hidden = !perfil.instituicaoEnsinoNome;
    elAvatar.textContent = (nome.charAt(0) || "A").toUpperCase();
  }

  // Mostra o que já está na sessão enquanto a API responde.
  function preencherDaSessao() {
    try {
      const salvo = JSON.parse(sessionStorage.getItem(CHAVE_USUARIO) || "null");
      if (salvo) preencher({ nomeCompleto: salvo.nomeCompleto, email: salvo.email });
    } catch (e) {
      /* sem sessão legível */
    }
  }

  async function carregar() {
    const token = lerToken();
    if (!token) {
      window.location.href = PAGINA_LOGIN;
      return;
    }
    preencherDaSessao();

    let resposta;
    try {
      resposta = await fetch(URL_BASE + "/api/perfil", {
        headers: { Authorization: "Bearer " + token },
      });
    } catch (e) {
      mostrarAviso("Sem conexão com o servidor. Mostrando os dados da sessão.");
      return;
    }

    if (resposta.status === 401 || resposta.status === 403) {
      mostrarAviso("Sua sessão expirou. Entre novamente.");
      return;
    }
    if (!resposta.ok) {
      mostrarAviso("Não foi possível carregar o perfil agora.");
      return;
    }
    preencher(await resposta.json());
  }

  carregar();
})();
