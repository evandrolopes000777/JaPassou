/* ==========================================================
   cadastro.js
   Cadastra o estudante em POST /api/estudantes e, se der certo,
   leva para o login. A senha vai no CORPO (JSON), nunca na URL.

   Contrato (docs/API.md do back-end):
     GET  /instituicoes-ensino  (público) -> [{ id, nome, sigla, ... }]
     POST /api/estudantes (público)
       { nomeCompleto, email, senha, instituicaoDeEnsino,
         dataDeNascimento (yyyy-MM-dd), instituicaoEnsinoId }
       201 -> estudante criado
       400 -> validação ({ mensagem, detalhes: ["campo: mensagem"] })
              ou regra de negócio (ex.: e-mail já cadastrado)
   ========================================================== */

(function () {
  "use strict";

  const URL_BASE = "http://localhost:8080";
  const PAGINA_LOGIN = "login.html";

  const form = document.getElementById("form-cadastro");
  if (!form) return;

  const campoNome = document.getElementById("nome");
  const campoNascimento = document.getElementById("nascimento");
  const campoEmail = document.getElementById("email");
  const campoSenha = document.getElementById("senha");
  const campoConfirmar = document.getElementById("confirmar-senha");
  const campoInstituicao = document.getElementById("instituicao");
  const msgForm = document.getElementById("msg-cadastro");
  const btn = document.getElementById("btn-cadastrar");
  const textoBtn = btn.textContent;

  let instituicoes = [];

  function mostrarMensagem(texto, sucesso) {
    msgForm.textContent = texto;
    msgForm.hidden = !texto;
    msgForm.classList.toggle("text-danger", !sucesso);
    msgForm.classList.toggle("text-success", !!sucesso);
  }

  function marcarInvalido(input, invalido) {
    input.classList.toggle("is-invalid", invalido);
    if (invalido) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  [campoNome, campoNascimento, campoEmail, campoSenha, campoConfirmar, campoInstituicao].forEach(
    function (campo) {
      campo.addEventListener("input", function () {
        marcarInvalido(campo, false);
        mostrarMensagem("");
      });
    }
  );

  async function carregarInstituicoes() {
    try {
      const resposta = await fetch(URL_BASE + "/instituicoes-ensino");
      if (!resposta.ok) throw new Error("status " + resposta.status);
      instituicoes = await resposta.json();
    } catch (e) {
      mostrarMensagem("Não foi possível carregar as instituições. Verifique se a API está rodando.");
      return;
    }

    campoInstituicao.innerHTML = "";
    if (!instituicoes.length) {
      mostrarMensagem("Nenhuma instituição cadastrada ainda. Fale com a administração.");
      return;
    }
    instituicoes.forEach(function (inst) {
      const opcao = document.createElement("option");
      opcao.value = String(inst.id);
      opcao.textContent = inst.nome;
      campoInstituicao.appendChild(opcao);
    });
  }

  function campoDoErro(nomeCampo) {
    return (
      {
        nomeCompleto: campoNome,
        email: campoEmail,
        senha: campoSenha,
        dataDeNascimento: campoNascimento,
        instituicaoEnsinoId: campoInstituicao,
        instituicaoDeEnsino: campoInstituicao,
      }[nomeCampo] || null
    );
  }

  form.addEventListener("submit", async function (evento) {
    evento.preventDefault();
    mostrarMensagem("");

    if (campoSenha.value !== campoConfirmar.value) {
      marcarInvalido(campoConfirmar, true);
      mostrarMensagem("As senhas não coincidem.");
      campoConfirmar.focus();
      return;
    }

    const instituicao = instituicoes.find(function (i) {
      return String(i.id) === campoInstituicao.value;
    });
    if (!instituicao) {
      marcarInvalido(campoInstituicao, true);
      mostrarMensagem("Selecione uma instituição de ensino.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Criando…";

    let resposta;
    try {
      resposta = await fetch(URL_BASE + "/api/estudantes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomeCompleto: campoNome.value.trim(),
          email: campoEmail.value.trim(),
          senha: campoSenha.value,
          instituicaoDeEnsino: instituicao.nome,
          dataDeNascimento: campoNascimento.value,
          instituicaoEnsinoId: instituicao.id,
        }),
      });
    } catch (e) {
      btn.disabled = false;
      btn.textContent = textoBtn;
      mostrarMensagem("Sem conexão com o servidor. Verifique se a API está rodando e tente novamente.");
      return;
    }

    if (resposta.ok) {
      mostrarMensagem("Conta criada! Redirecionando para o login…", true);
      setTimeout(function () {
        window.location.href = PAGINA_LOGIN;
      }, 1200);
      return;
    }

    btn.disabled = false;
    btn.textContent = textoBtn;

    let erro = null;
    try {
      erro = await resposta.json();
    } catch (e) {
      /* sem corpo padronizado */
    }

    if (resposta.status === 400 && erro) {
      if (Array.isArray(erro.detalhes) && erro.detalhes.length) {
        // ex.: "senha: A senha deve ter ..."
        const textos = erro.detalhes.map(function (d) {
          const i = String(d).indexOf(": ");
          if (i > 0) {
            const campo = campoDoErro(d.slice(0, i));
            if (campo) marcarInvalido(campo, true);
          }
          return i > 0 ? d.slice(i + 2) : d;
        });
        mostrarMensagem(textos.join(" "));
      } else {
        // regra de negócio, ex.: e-mail já cadastrado
        marcarInvalido(campoEmail, true);
        mostrarMensagem(erro.mensagem || "Não foi possível criar a conta.");
      }
    } else {
      mostrarMensagem("Não foi possível criar a conta agora. Tente novamente em instantes.");
    }
  });

  carregarInstituicoes();
})();
