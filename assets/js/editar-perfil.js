/* ==========================================================
   editar-perfil.js
   Tela "Editar Perfil":
   - a foto de perfil é só a inicial do nome (atualiza ao digitar)
   - o e-mail NÃO pode ser alterado (campo somente leitura)
   - a troca de instituição está desativada por enquanto
     (chave PERMITE_TROCAR_INSTITUICAO)
   - só o nome completo é salvo

   ESTADO DA INTEGRAÇÃO COM O BACK-END (Java):
   - Ainda NÃO existe endpoint para ver/editar o próprio perfil
     (docs/API.md só tem POST /api/estudantes, GET /api/estudantes
     [administrador] e POST /auth/login). Por isso os dados abaixo são
     SIMULADOS e o "salvar" grava só neste navegador (localStorage).
   - Quando o endpoint existir (ex.: GET/PUT do usuário logado), troque
     `carregarPerfil()` e `salvarPerfil()` por fetch (base:
     http://localhost:8080) com  Authorization: Bearer <token>  (token de
     POST /auth/login, que também devolve id, nomeCompleto e e-mail).
   - O que o front envia ao salvar: { nomeCompleto } (e instituicaoEnsinoId
     se PERMITE_TROCAR_INSTITUICAO = true). Nunca o e-mail.
   - Regra do nome (EstudanteRequestDTO): 3 a 150 caracteres.
   ========================================================== */

(function () {
  "use strict";

  // ---------- Configurações ----------
  // false: o campo fica desativado e a nota explica o motivo.
  // true: o campo funciona e o valor vai junto no salvar (o back-end precisa aceitar).
  const PERMITE_TROCAR_INSTITUICAO = false;

  const MIN_NOME = 3;
  const MAX_NOME = 150;
  const CHAVE_PERFIL_SIMULADO = "japassou:perfil-simulado";

  const NOTA_TROCA_ATIVA =
    "Ao trocar de instituição, suas rotas favoritas e sua rotina serão revisadas.";
  const NOTA_TROCA_INATIVA = "Por enquanto não é possível trocar de instituição.";

  // ---------- Dados simulados (substituir pela API) ----------
  const PERFIL_PADRAO = {
    nomeCompleto: "Aluno",
    email: "aluno@email.com",
    instituicaoEnsinoId: 1,
  };

  // value = id da InstituicaoEnsino; quando houver API, preencher via GET /instituicoes-ensino
  const INSTITUICOES = [{ id: 1, rotulo: "IFBA - CAMPUS IRECÊ" }];

  function esperar(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  async function carregarPerfil() {
    // TODO: trocar por fetch na API quando existir o endpoint do perfil.
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_PERFIL_SIMULADO));
      if (salvo && typeof salvo.nomeCompleto === "string") {
        return Object.assign({}, PERFIL_PADRAO, salvo);
      }
    } catch (e) {
      /* sem storage: usa o padrão */
    }
    return Object.assign({}, PERFIL_PADRAO);
  }

  async function salvarPerfil(dados) {
    // TODO: trocar por fetch (PUT/PATCH com Bearer token) quando o endpoint existir.
    await esperar(400);
    const novo = Object.assign({}, await carregarPerfil(), dados);
    try {
      localStorage.setItem(CHAVE_PERFIL_SIMULADO, JSON.stringify(novo));
    } catch (e) {
      /* sem storage: só em memória */
    }
    return novo;
  }

  // ---------- Elementos ----------
  const form = document.getElementById("form-perfil");
  const avatar = document.getElementById("avatar");
  const campoNome = document.getElementById("nome");
  const campoEmail = document.getElementById("email");
  const campoInstituicao = document.getElementById("instituicao");
  const notaInstituicao = document.getElementById("nota-instituicao");
  const erroNome = document.getElementById("erro-nome");
  const msgForm = document.getElementById("msg-form");
  const btnSalvar = document.getElementById("btn-salvar");
  const textoSalvar = btnSalvar.textContent;

  let perfil = null; // valores já salvos (para saber se algo mudou)

  // ---------- Utilitários ----------
  // Primeira letra do nome, em maiúscula ("?" se o campo estiver vazio)
  function inicialDe(nome) {
    const primeira = Array.from(nome.trim())[0];
    return primeira ? primeira.toLocaleUpperCase("pt-BR") : "?";
  }

  function atualizarAvatar() {
    avatar.textContent = inicialDe(campoNome.value);
  }

  function mostrarMensagem(texto, tipo) {
    msgForm.textContent = texto;
    msgForm.className = "perfil-msg" + (tipo ? " perfil-msg--" + tipo : "");
    msgForm.hidden = !texto;
  }

  function mostrarErroNome(texto) {
    erroNome.textContent = texto;
    campoNome.setAttribute("aria-invalid", "true");
  }

  function limparErroNome() {
    erroNome.textContent = "";
    campoNome.removeAttribute("aria-invalid");
  }

  function validarNome() {
    const nome = campoNome.value.trim();
    if (!nome) {
      mostrarErroNome("Informe seu nome completo.");
      return false;
    }
    if (nome.length < MIN_NOME || nome.length > MAX_NOME) {
      mostrarErroNome("O nome deve ter entre " + MIN_NOME + " e " + MAX_NOME + " caracteres.");
      return false;
    }
    limparErroNome();
    return true;
  }

  // ---------- Preenchimento ----------
  function preencher() {
    campoNome.value = perfil.nomeCompleto;
    campoEmail.value = perfil.email;

    campoInstituicao.replaceChildren();
    INSTITUICOES.forEach(function (inst) {
      const opcao = document.createElement("option");
      opcao.value = String(inst.id);
      opcao.textContent = inst.rotulo;
      campoInstituicao.appendChild(opcao);
    });
    campoInstituicao.value = String(perfil.instituicaoEnsinoId);
    campoInstituicao.disabled = !PERMITE_TROCAR_INSTITUICAO;
    notaInstituicao.textContent = PERMITE_TROCAR_INSTITUICAO ? NOTA_TROCA_ATIVA : NOTA_TROCA_INATIVA;

    atualizarAvatar();
  }

  // ---------- Eventos ----------
  campoNome.addEventListener("input", function () {
    atualizarAvatar();
    if (campoNome.hasAttribute("aria-invalid")) validarNome();
    mostrarMensagem("");
  });

  campoInstituicao.addEventListener("change", function () {
    mostrarMensagem("");
  });

  form.addEventListener("submit", async function (evento) {
    evento.preventDefault();
    mostrarMensagem("");

    if (!validarNome()) {
      campoNome.focus();
      return;
    }

    const nome = campoNome.value.trim().replace(/\s+/g, " ");
    campoNome.value = nome;
    atualizarAvatar();

    const dados = { nomeCompleto: nome };
    if (PERMITE_TROCAR_INSTITUICAO) {
      dados.instituicaoEnsinoId = Number(campoInstituicao.value);
    }

    const mudou = Object.keys(dados).some(function (campo) {
      return dados[campo] !== perfil[campo];
    });
    if (!mudou) {
      mostrarMensagem("Nenhuma alteração para salvar.", "info");
      return;
    }

    btnSalvar.disabled = true;
    btnSalvar.textContent = "Salvando…";

    try {
      perfil = await salvarPerfil(dados);
      mostrarMensagem("Alterações salvas!", "sucesso");
    } catch (erro) {
      mostrarMensagem("Não foi possível salvar agora. Tente novamente.", "erro");
    } finally {
      btnSalvar.disabled = false;
      btnSalvar.textContent = textoSalvar;
    }
  });

  // ---------- Início ----------
  carregarPerfil().then(function (dados) {
    perfil = dados;
    preencher();
  });
})();