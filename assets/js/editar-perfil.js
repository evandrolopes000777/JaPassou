/* ==========================================================
   editar-perfil.js
   Tela "Editar Perfil":
   - a foto de perfil é só a inicial do nome (atualiza ao digitar)
   - o e-mail NÃO pode ser alterado (campo somente leitura)
   - a instituição é só exibida (o back-end não permite trocá-la)
   - só o nome completo é salvo

   INTEGRAÇÃO COM O BACK-END (docs/API.md do back, seção "Perfil"):
   - GET /api/perfil -> 200 { id, nomeCompleto, email, perfil,
                              instituicaoEnsinoId, instituicaoEnsinoNome }
   - PUT /api/perfil { nomeCompleto } -> 200 com o perfil atualizado
   - Os dois exigem  Authorization: Bearer <token>  (o token do login fica
     em sessionStorage, chave "japassou:token"; ver login.js).
   - 400: validação (formato ErroRespostaDTO: mensagem + detalhes).
   - 401/403: token ausente ou expirado, SEM corpo padronizado (o front
     trata como "sessão expirada").
   - Regra do nome (PerfilRequestDTO): 3 a 150 caracteres.
   ========================================================== */

(function () {
  "use strict";

  // ---------- Configurações ----------
  const URL_BASE = "http://localhost:8080";
  const ROTA_PERFIL = "/api/perfil";
  const CHAVE_TOKEN = "japassou:token"; // mesma chave gravada por login.js
  const CHAVE_USUARIO = "japassou:usuario"; // dados da sessão gravados por login.js

  const MIN_NOME = 3;
  const MAX_NOME = 150;

  const NOTA_INSTITUICAO = "Por enquanto não é possível trocar de instituição.";

  // ---------- API ----------
  function criarErro(codigo, mensagem) {
    const e = new Error(codigo);
    e.codigo = codigo;
    e.mensagem = mensagem || "";
    return e;
  }

  function lerTokenSalvo() {
    try {
      return sessionStorage.getItem(CHAVE_TOKEN) || "";
    } catch (e) {
      return "";
    }
  }

  async function chamarApi(metodo, corpo) {
    const token = lerTokenSalvo();
    if (!token) throw criarErro("SESSAO");

    let resposta;
    try {
      resposta = await fetch(URL_BASE + ROTA_PERFIL, {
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
    const mensagem = erro && typeof erro.mensagem === "string" ? erro.mensagem : "";
    if (resposta.status === 400) throw criarErro("REGRA", mensagem);
    if (resposta.status === 401 || resposta.status === 403) throw criarErro("SESSAO", mensagem);
    throw criarErro("SERVIDOR", mensagem);
  }

  function carregarPerfil() {
    return chamarApi("GET");
  }

  async function salvarPerfil(dados) {
    const atualizado = await chamarApi("PUT", dados);
    atualizarNomeDaSessao(atualizado.nomeCompleto);
    return atualizado;
  }

  // Mantém o nome guardado no login em dia para as outras telas.
  function atualizarNomeDaSessao(nome) {
    try {
      const usuario = JSON.parse(sessionStorage.getItem(CHAVE_USUARIO));
      if (usuario) {
        usuario.nomeCompleto = nome;
        sessionStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
      }
    } catch (e) {
      /* sem storage: só não atualiza */
    }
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

    // Só exibição: o back-end devolve a instituição do estudante e não permite trocá-la.
    campoInstituicao.replaceChildren();
    const opcao = document.createElement("option");
    opcao.value = perfil.instituicaoEnsinoId == null ? "" : String(perfil.instituicaoEnsinoId);
    opcao.textContent = perfil.instituicaoEnsinoNome || "—";
    campoInstituicao.appendChild(opcao);
    campoInstituicao.disabled = true;
    notaInstituicao.textContent = NOTA_INSTITUICAO;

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
      mostrarMensagem(textoDoErro(erro, "salvar o perfil"), "erro");
    } finally {
      btnSalvar.disabled = false;
      btnSalvar.textContent = textoSalvar;
    }
  });

  // ---------- Início ----------
  btnSalvar.disabled = true;
  carregarPerfil()
    .then(function (dados) {
      perfil = dados;
      preencher();
      btnSalvar.disabled = false;
    })
    .catch(function (erro) {
      mostrarMensagem(textoDoErro(erro, "ver o perfil"), "erro");
    });
})();