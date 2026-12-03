/* ==========================================================
   login.js
   Autentica em POST /auth/login e, se der certo, guarda o token
   JWT e os dados do usuário antes de abrir a home.

   A senha vai no CORPO da requisição (JSON), nunca na URL.

   Contrato (docs/API.md do back-end):
     POST /auth/login  { email, senha }
       200 -> { token, tipo, id, nomeCompleto, email, perfil }
       400 -> validação ({ mensagem, detalhes: ["campo: mensagem"] })
       401 -> credenciais inválidas ou conta inativa
   ========================================================== */

(function () {
  "use strict";

  const URL_BASE = "http://localhost:8080";
  const ROTA_LOGIN = "/auth/login";
  const PAGINA_HOME = "home.html";

  // Chaves usadas pelas outras telas para ler a sessão.
  // sessionStorage: a sessão some ao fechar a aba (o token vale 24 h no back-end).
  const CHAVE_TOKEN = "japassou:token";
  const CHAVE_USUARIO = "japassou:usuario";

  const form = document.getElementById("form-login");
  if (!form) return;

  // Chegar ao login (inclusive pelo botão "Sair" das outras telas) encerra a sessão.
  try {
    sessionStorage.removeItem(CHAVE_TOKEN);
    sessionStorage.removeItem(CHAVE_USUARIO);
  } catch (e) {
    /* sem sessionStorage */
  }

  const campoEmail = document.getElementById("email");
  const campoSenha = document.getElementById("senha");
  const msgForm = document.getElementById("msg-login");
  const btnEntrar = document.getElementById("btn-entrar");
  const textoBtn = btnEntrar.textContent;

  function mostrarMensagem(texto) {
    msgForm.textContent = texto;
    msgForm.hidden = !texto;
  }

  function marcarInvalido(input, invalido) {
    input.classList.toggle("is-invalid", invalido);
    if (invalido) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  function guardarSessao(dados) {
    try {
      sessionStorage.setItem(CHAVE_TOKEN, dados.token);
      sessionStorage.setItem(
        CHAVE_USUARIO,
        JSON.stringify({
          id: dados.id,
          nomeCompleto: dados.nomeCompleto,
          email: dados.email,
          perfil: dados.perfil,
        })
      );
      return true;
    } catch (e) {
      return false;
    }
  }

  [campoEmail, campoSenha].forEach(function (campo) {
    campo.addEventListener("input", function () {
      marcarInvalido(campo, false);
      mostrarMensagem("");
    });
  });

  form.addEventListener("submit", async function (evento) {
    evento.preventDefault();
    mostrarMensagem("");

    const email = campoEmail.value.trim();
    const senha = campoSenha.value;

    if (!email || !senha) {
      marcarInvalido(campoEmail, !email);
      marcarInvalido(campoSenha, !senha);
      mostrarMensagem("Informe e-mail e senha.");
      (email ? campoSenha : campoEmail).focus();
      return;
    }

    btnEntrar.disabled = true;
    btnEntrar.textContent = "Entrando…";

    let resposta;
    try {
      resposta = await fetch(URL_BASE + ROTA_LOGIN, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, senha: senha }),
      });
    } catch (e) {
      // sem conexão, API fora do ar ou CORS
      btnEntrar.disabled = false;
      btnEntrar.textContent = textoBtn;
      mostrarMensagem("Sem conexão com o servidor. Verifique se a API está rodando e tente novamente.");
      return;
    }

    if (resposta.ok) {
      const dados = await resposta.json();
      guardarSessao(dados);
      campoSenha.value = "";
      window.location.href = PAGINA_HOME;
      return;
    }

    btnEntrar.disabled = false;
    btnEntrar.textContent = textoBtn;

    let erro = null;
    try {
      erro = await resposta.json();
    } catch (e) {
      /* sem corpo padronizado */
    }

    if (resposta.status === 401) {
      marcarInvalido(campoEmail, true);
      marcarInvalido(campoSenha, true);
      mostrarMensagem("E-mail ou senha inválidos.");
      campoSenha.value = "";
      campoSenha.focus();
    } else if (resposta.status === 400 && erro && Array.isArray(erro.detalhes) && erro.detalhes.length) {
      // ex.: "email: Formato de e-mail inválido"
      const textos = erro.detalhes.map(function (d) {
        const i = String(d).indexOf(": ");
        if (i > 0) marcarInvalido(d.slice(0, i) === "senha" ? campoSenha : campoEmail, true);
        return i > 0 ? d.slice(i + 2) : d;
      });
      mostrarMensagem(textos.join(" "));
    } else {
      mostrarMensagem("Não foi possível entrar agora. Tente novamente em instantes.");
    }
  });
})();
