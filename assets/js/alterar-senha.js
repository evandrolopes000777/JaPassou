/* ==========================================================
   alterar-senha.js
   Tela "Alterar senha" (usuário JÁ logado, a partir de Editar Perfil).
   Reaproveita o visual de recuperar-senha.css e as mesmas regras de senha.
   É um arquivo independente: não mexe em recuperar-senha.js.

   INTEGRAÇÃO COM O BACK-END:
   - Ainda NÃO existe a rota. Proposta para o back-end:
       POST /auth/alterar-senha   (exige  Authorization: Bearer <token>)
       corpo: { "senhaAtual": "...", "novaSenha": "..." }
       200 -> { "mensagem": "..." }
       400 -> senha atual incorreta / nova senha igual à atual / validação
              (formato ErroRespostaDTO: mensagem + detalhes "campo: mensagem")
       401 -> token ausente ou expirado
     Pelo SecurityConfig, uma rota nova em /auth/** que não esteja na lista
     pública já cai em anyRequest().authenticated(): basta o token JWT válido.
     Sem token/token inválido o Spring responde 401/403 SEM corpo padronizado
     (o front trata isso como "sessão expirada").
     No service: passwordEncoder.matches(senhaAtual, pessoa.getSenha()) e,
     se ok, pessoa.alterarSenha(passwordEncoder.encode(novaSenha)).
     (Importante: usar 400 para "senha atual incorreta"; 401 faria o front
     achar que a sessão expirou.)
   - MODO_SIMULADO = true: simula essa rota no navegador. Senha atual de
     teste: admin123 (conta admin@japassou.ifba.edu.br). Colocar false
     para usar a API real.
   - TOKEN: o login (POST /auth/login) devolve o token; a chave onde a
     tela de login o guarda ainda não está definida (CHAVE_TOKEN abaixo).
   ========================================================== */

(function () {
  "use strict";

  // ---------- Configurações ----------
  const MODO_SIMULADO = true;

  const URL_BASE = "http://localhost:8080";
  const ROTA_ALTERAR = "/auth/alterar-senha"; // PROVISÓRIO: combinar com o back-end
  const CHAVE_TOKEN = "token"; // PROVISÓRIO: combinar com quem fez o login
  const PAGINA_LOGIN = "login.html";
  const PAGINA_VOLTAR = "editar-perfil.html";

  const MIN_SENHA = 8;
  const CHAVE_SENHA_SIMULADA = "japassou:senha-simulada";
  const SENHA_DE_TESTE = "admin123";

  // ---------- Erros e API (mesmo padrão de recuperar-senha.js) ----------
  function criarErro(codigo, mensagem, campos) {
    const e = new Error(codigo);
    e.codigo = codigo;
    e.mensagem = mensagem || "";
    e.campos = campos || {};
    return e;
  }

  function extrairCampos(detalhes) {
    const campos = {};
    detalhes.forEach(function (item) {
      const i = String(item).indexOf(": ");
      if (i > 0) {
        const campo = item.slice(0, i);
        if (!(campo in campos)) campos[campo] = item.slice(i + 2);
      }
    });
    return campos;
  }

  function lerTokenSalvo() {
    try {
      return sessionStorage.getItem(CHAVE_TOKEN) || localStorage.getItem(CHAVE_TOKEN) || "";
    } catch (e) {
      return "";
    }
  }

  async function chamarApi(corpo) {
    let resposta;
    try {
      resposta = MODO_SIMULADO
        ? await simularResposta(corpo)
        : await fetch(URL_BASE + ROTA_ALTERAR, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + lerTokenSalvo(),
            },
            body: JSON.stringify(corpo),
          });
    } catch (e) {
      throw criarErro("REDE");
    }

    if (resposta.ok) return;

    let erro = null;
    try {
      erro = await resposta.json();
    } catch (e) {
      /* sem corpo padronizado */
    }
    const mensagem = erro && typeof erro.mensagem === "string" ? erro.mensagem : "";
    const detalhes = erro && Array.isArray(erro.detalhes) ? erro.detalhes : [];

    if (resposta.status === 400 && detalhes.length > 0) {
      throw criarErro("VALIDACAO", mensagem, extrairCampos(detalhes));
    }
    if (resposta.status === 400) throw criarErro("REGRA", mensagem);
    if (resposta.status === 401 || resposta.status === 403) throw criarErro("SESSAO", mensagem);
    throw criarErro("SERVIDOR", mensagem);
  }

  // ---------- Simulação da rota (só com MODO_SIMULADO = true) ----------
  function simResposta(status, corpo) {
    return {
      ok: status >= 200 && status < 300,
      status: status,
      json: async function () {
        return corpo;
      },
    };
  }

  function simErro(status, mensagem, detalhes) {
    return simResposta(status, {
      timestamp: new Date().toISOString(),
      status: status,
      mensagem: mensagem,
      detalhes: detalhes || [],
    });
  }

  async function simularResposta(corpo) {
    await new Promise(function (resolve) {
      setTimeout(resolve, 500);
    });
    let atual = SENHA_DE_TESTE;
    try {
      atual = localStorage.getItem(CHAVE_SENHA_SIMULADA) || SENHA_DE_TESTE;
    } catch (e) {
      /* usa a padrão */
    }
    if (corpo.senhaAtual !== atual) return simErro(400, "Senha atual incorreta.");
    if (corpo.novaSenha === atual) return simErro(400, "A nova senha deve ser diferente da senha atual.");
    try {
      localStorage.setItem(CHAVE_SENHA_SIMULADA, corpo.novaSenha);
    } catch (e) {
      /* só em memória */
    }
    return simResposta(200, { mensagem: "Senha alterada com sucesso." });
  }

  function criarAvisoSimulacao() {
    if (!MODO_SIMULADO) return;
    const aviso = document.createElement("div");
    aviso.className = "aviso-simulacao";
    aviso.innerHTML =
      "<strong>MODO SIMULAÇÃO</strong> (sem back-end). Senha atual de teste: <code>" +
      SENHA_DE_TESTE +
      "</code>Depois de alterar, vale a nova senha (neste navegador).";
    document.getElementById("area-aviso").appendChild(aviso);
  }

  // ---------- Utilitários ----------
  function mostrarErro(input, erroEl, mensagem) {
    erroEl.textContent = mensagem;
    input.setAttribute("aria-invalid", "true");
  }

  function limparErro(input, erroEl) {
    erroEl.textContent = "";
    input.removeAttribute("aria-invalid");
  }

  function mostrarMensagem(el, texto, tipo) {
    el.textContent = texto;
    el.className = "mensagem" + (tipo ? " mensagem--" + tipo : "");
    el.hidden = !texto;
  }

  function textoDoErro(erro) {
    if (erro && erro.codigo === "REDE") {
      return "Sem conexão com o servidor. Verifique sua internet e tente novamente.";
    }
    if (erro && erro.codigo === "SESSAO") {
      return "Sua sessão expirou. Entre novamente para alterar a senha.";
    }
    if (erro && erro.mensagem && ["VALIDACAO", "REGRA"].indexOf(erro.codigo) !== -1) {
      return erro.mensagem;
    }
    return "Não foi possível concluir agora. Tente novamente em instantes.";
  }

  function ativarOlhos() {
    document.querySelectorAll("[data-alternar-senha]").forEach(function (botao) {
      const input = document.getElementById(botao.getAttribute("data-alternar-senha"));
      if (!input) return;
      botao.addEventListener("click", function () {
        const mostrar = input.type === "password";
        input.type = mostrar ? "text" : "password";
        botao.setAttribute("data-visivel", String(mostrar));
        botao.setAttribute("aria-label", mostrar ? "Ocultar senha" : "Mostrar senha");
      });
    });
  }

  // Regras da nova senha (iguais às de recuperar-senha.js; se mudarem lá, mudar aqui)
  const REGRAS_SENHA = {
    tamanho: function (s) {
      return s.length >= MIN_SENHA;
    },
    maiuscula: function (s) {
      return /\p{Lu}/u.test(s);
    },
    numero: function (s) {
      return /\d/.test(s);
    },
    especial: function (s) {
      return /[^\p{L}\p{N}\s]/u.test(s);
    },
  };

  function senhaAtendeRegras(senha) {
    return Object.keys(REGRAS_SENHA).every(function (nome) {
      return REGRAS_SENHA[nome](senha);
    });
  }

  // ---------- Tela ----------
  const form = document.getElementById("form-alterar");
  const campoAtual = document.getElementById("senha-atual");
  const campoSenha = document.getElementById("senha");
  const campoConfirmar = document.getElementById("confirmar-senha");
  const erroAtual = document.getElementById("erro-atual");
  const erroSenha = document.getElementById("erro-senha");
  const erroConfirmar = document.getElementById("erro-confirmar");
  const listaRequisitos = document.getElementById("requisitos-senha");
  const msgForm = document.getElementById("msg-form");
  const btnSalvar = document.getElementById("btn-salvar");
  const textoSalvar = btnSalvar.textContent;

  function atualizarRequisitos() {
    listaRequisitos.querySelectorAll("[data-regra]").forEach(function (item) {
      const regra = REGRAS_SENHA[item.getAttribute("data-regra")];
      item.classList.toggle("requisito--ok", Boolean(regra && regra(campoSenha.value)));
    });
  }

  function validarAtual() {
    if (!campoAtual.value) {
      mostrarErro(campoAtual, erroAtual, "Informe sua senha atual.");
      return false;
    }
    limparErro(campoAtual, erroAtual);
    return true;
  }

  function validarSenha() {
    if (!senhaAtendeRegras(campoSenha.value)) {
      mostrarErro(campoSenha, erroSenha, "A senha ainda não atende a todos os requisitos.");
      return false;
    }
    if (campoAtual.value && campoSenha.value === campoAtual.value) {
      mostrarErro(campoSenha, erroSenha, "A nova senha deve ser diferente da senha atual.");
      return false;
    }
    limparErro(campoSenha, erroSenha);
    return true;
  }

  function validarConfirmacao() {
    if (!campoConfirmar.value) {
      mostrarErro(campoConfirmar, erroConfirmar, "Repita a nova senha.");
      return false;
    }
    if (campoConfirmar.value !== campoSenha.value) {
      mostrarErro(campoConfirmar, erroConfirmar, "As senhas não são iguais.");
      return false;
    }
    limparErro(campoConfirmar, erroConfirmar);
    return true;
  }

  campoAtual.addEventListener("input", function () {
    if (campoAtual.hasAttribute("aria-invalid")) validarAtual();
    if (campoSenha.hasAttribute("aria-invalid")) validarSenha();
  });
  campoSenha.addEventListener("input", function () {
    atualizarRequisitos();
    if (campoSenha.hasAttribute("aria-invalid")) validarSenha();
    if (campoConfirmar.value) validarConfirmacao();
  });
  campoConfirmar.addEventListener("input", function () {
    if (campoConfirmar.value) validarConfirmacao();
    else limparErro(campoConfirmar, erroConfirmar);
  });

  form.addEventListener("submit", async function (evento) {
    evento.preventDefault();
    mostrarMensagem(msgForm, "");

    const okAtual = validarAtual();
    const okSenha = validarSenha();
    const okConfirmar = validarConfirmacao();

    if (!okAtual) return campoAtual.focus();
    if (!okSenha) return campoSenha.focus();
    if (!okConfirmar) return campoConfirmar.focus();

    btnSalvar.disabled = true;
    btnSalvar.textContent = "Salvando…";

    try {
      await chamarApi({ senhaAtual: campoAtual.value, novaSenha: campoSenha.value });
      mostrarMensagem(msgForm, "Senha alterada com sucesso! Voltando para o perfil…", "sucesso");
      setTimeout(function () {
        window.location.href = PAGINA_VOLTAR;
      }, 1800);
    } catch (erro) {
      btnSalvar.disabled = false;
      btnSalvar.textContent = textoSalvar;

      const campos = erro.campos || {};
      if (campos.senhaAtual) {
        mostrarErro(campoAtual, erroAtual, campos.senhaAtual);
        return campoAtual.focus();
      }
      if (campos.novaSenha) {
        mostrarErro(campoSenha, erroSenha, campos.novaSenha);
        return campoSenha.focus();
      }
      if (erro.codigo === "REGRA") {
        // senha atual incorreta, nova igual à atual etc.
        const msg = erro.mensagem || "Não foi possível alterar a senha.";
        const alvo = /nova|diferente/i.test(msg) ? [campoSenha, erroSenha] : [campoAtual, erroAtual];
        mostrarErro(alvo[0], alvo[1], msg);
        return alvo[0].focus();
      }
      mostrarMensagem(msgForm, textoDoErro(erro), "erro");
    }
  });

  ativarOlhos();
  atualizarRequisitos();
  criarAvisoSimulacao();
})();