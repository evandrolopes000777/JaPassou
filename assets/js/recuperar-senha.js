/* ==========================================================
   recuperar-senha.js
   Usado pelas duas telas:
   - recuperar-senha.html        (passo 1: e-mail)
   - recuperar-senha-codigo.html (passo 2: código + nova senha)
   O script descobre em qual tela está pelo formulário presente.

   A integração com o back-end está no bloco "COMUNICAÇÃO COM O BACK-END"
   logo abaixo: é o único trecho que precisa mudar quando as rotas
   (feitas por outra pessoa da equipe) estiverem prontas.
   ========================================================== */

(function () {
  "use strict";

  // ==========================================================
  // COMUNICAÇÃO COM O BACK-END
  //
  // Rotas do back-end (RecuperacaoSenhaController):
  //   POST /auth/esqueci-senha    { email }              -> 200 { mensagem }
  //   POST /auth/redefinir-senha  { token, novaSenha }   -> 200 { mensagem }
  //
  // >>> MODO TEMPORÁRIO DE TESTE <<<
  // Por enquanto o back-end gera um TOKEN (UUID de 36 caracteres) e o
  // guarda na tabela tokens_recuperacao_senha, porque o envio de e-mail
  // ainda não está configurado. O token é copiado do banco (ou do log)
  // e colado no campo da tela.
  // Quando o back-end passar a enviar o CÓDIGO DE 6 DÍGITOS por e-mail,
  // mude USAR_TOKEN_UUID para false: o campo volta a aceitar só 6
  // dígitos, como no Figma. (Nesse caso, confirmar o corpo da rota
  // redefinir-senha: a linha marcada PROVISÓRIO em redefinirSenha.)
  //
  // Convenções já documentadas em docs/API.md:
  //   - base em desenvolvimento: http://localhost:8080 (JSON, UTF-8)
  //   - erro padrão: { status, mensagem, detalhes: ["campo: mensagem"] }
  //       400 + detalhes  -> validação de campo (ex.: "token: O token é obrigatório")
  //       400 sem detalhes -> regra de negócio (token inválido/expirado/usado...)
  //   - o back-end ainda precisa liberar CORS para o navegador aceitar
  //     chamadas vindas de outra porta (ex.: Live Server)
  // ==========================================================
  const USAR_TOKEN_UUID = true;

  // >>> MODO SIMULAÇÃO: permite testar as duas telas SEM o back-end
  // (veja o bloco "MODO SIMULAÇÃO" mais abaixo). Mude para false quando
  // for conectar ao back-end de verdade.
  const MODO_SIMULADO = true;

  const URL_BASE = "http://localhost:8080";
  const ROTA_ENVIAR_CODIGO = "/auth/esqueci-senha";
  const ROTA_REDEFINIR = "/auth/redefinir-senha";

  // Todo erro vira um Error com:
  //   .codigo   "REDE" | "VALIDACAO" | "REGRA" | "NAO_ENCONTRADO" | "SERVIDOR"
  //   .mensagem texto do back-end (campo `mensagem`), quando houver
  //   .campos   { campo: mensagem } extraído de `detalhes`
  function criarErro(codigo, mensagem, campos) {
    const e = new Error(codigo);
    e.codigo = codigo;
    e.mensagem = mensagem || "";
    e.campos = campos || {};
    return e;
  }

  // "email: Formato de e-mail inválido" -> { email: "Formato de e-mail inválido" }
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

  async function chamarApi(caminho, corpo) {
    let resposta;
    try {
      resposta = MODO_SIMULADO
        ? await simularResposta(caminho, corpo)
        : await fetch(URL_BASE + caminho, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(corpo),
          });
    } catch (e) {
      throw criarErro("REDE"); // sem conexão, servidor fora do ar ou CORS
    }

    if (resposta.ok) return;

    let erro = null;
    try {
      erro = await resposta.json();
    } catch (e) {
      /* sem corpo padronizado (ex.: resposta do Spring Security) */
    }
    const mensagem = erro && typeof erro.mensagem === "string" ? erro.mensagem : "";
    const detalhes = erro && Array.isArray(erro.detalhes) ? erro.detalhes : [];

    if (resposta.status === 400 && detalhes.length > 0) {
      throw criarErro("VALIDACAO", mensagem, extrairCampos(detalhes));
    }
    // 429 = pedidos demais (ex.: reenvio antes dos 45 s): tratado como regra de negócio
    if (resposta.status === 400 || resposta.status === 429) throw criarErro("REGRA", mensagem);
    if (resposta.status === 404) throw criarErro("NAO_ENCONTRADO", mensagem);
    throw criarErro("SERVIDOR", mensagem);
  }

  // Pede o envio do código por e-mail (também usado no "Reenviar código")
  function enviarCodigo(email) {
    return chamarApi(ROTA_ENVIAR_CODIGO, { email: email });
  }

  // Valida o código/token e salva a nova senha
  function redefinirSenha(dados) {
    if (USAR_TOKEN_UUID) {
      // contrato atual do back-end (RedefinirSenhaRequestDTO)
      return chamarApi(ROTA_REDEFINIR, { token: dados.codigo, novaSenha: dados.novaSenha });
    }
    // código de 6 dígitos: PROVISÓRIO, combinar o corpo com o back-end
    // (o ideal é buscar por e-mail + código)
    return chamarApi(ROTA_REDEFINIR, {
      email: dados.email,
      codigo: dados.codigo,
      novaSenha: dados.novaSenha,
    });
  }

  // ==========================================================
  // MODO SIMULAÇÃO (só para testar a tela SEM o back-end)
  //
  // Com MODO_SIMULADO = true nenhuma requisição sai do navegador. As
  // respostas abaixo imitam o back-end real (RecuperacaoSenhaService):
  //   - a conta de teste que o back-end cria sozinho é
  //     admin@japassou.ifba.edu.br
  //   - esqueci-senha responde SEMPRE 200 (não revela se o e-mail existe),
  //     mas só gera token para a conta de teste; cada novo pedido invalida
  //     os tokens pendentes anteriores
  //   - o token vale 30 minutos e só pode ser usado uma vez
  //   - redefinir-senha devolve os mesmos erros do back-end: token
  //     inválido / já utilizado / expirado
  // Os tokens ficam no sessionStorage (no lugar da tabela
  // tokens_recuperacao_senha) e um aviso amarelo na tela mostra o token
  // gerado, já que não há e-mail. A senha de verdade NÃO é alterada.
  // Para testar "expirado": F12 > Application > Session Storage, e troque
  // o campo `expira` do token por um número menor que Date.now().
  //
  // >>> Ao conectar ao back-end: MODO_SIMULADO = false. <<<
  // ==========================================================
  const SIM_EMAIL_DE_TESTE = "admin@japassou.ifba.edu.br";
  const SIM_CHAVE_TOKENS = "japassou:simulacao-tokens";
  const SIM_MINUTOS_EXPIRACAO = 30; // igual ao back-end
  const SIM_ATRASO_MS = 600; // simula o tempo da requisição

  function simLerTokens() {
    try {
      return JSON.parse(sessionStorage.getItem(SIM_CHAVE_TOKENS)) || [];
    } catch (e) {
      return [];
    }
  }

  function simSalvarTokens(lista) {
    try {
      sessionStorage.setItem(SIM_CHAVE_TOKENS, JSON.stringify(lista));
    } catch (e) {
      /* ignora */
    }
  }

  function simGerarToken() {
    if (!USAR_TOKEN_UUID) {
      // código de 6 dígitos, com zeros à esquerda
      return String(Math.floor(Math.random() * 1000000)).padStart(6, "0");
    }
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  // token mais recente ainda utilizável de um e-mail (ou null)
  function simTokenAtivo(email) {
    const lista = simLerTokens().filter(function (t) {
      return t.email === email && !t.usado && Date.now() <= t.expira;
    });
    return lista.length ? lista[lista.length - 1] : null;
  }

  function simResposta(status, corpo) {
    return {
      ok: status >= 200 && status < 300,
      status: status,
      json: async function () {
        return corpo;
      },
    };
  }

  // mesmo formato do ErroRespostaDTO do back-end
  function simErro(status, mensagem, detalhes) {
    return simResposta(status, {
      timestamp: new Date().toISOString(),
      status: status,
      mensagem: mensagem,
      detalhes: detalhes || [],
    });
  }

  function simEsqueciSenha(corpo) {
    const email = typeof corpo.email === "string" ? corpo.email : "";
    const detalhes = [];
    if (!email.trim()) detalhes.push("email: O e-mail é obrigatório");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) detalhes.push("email: Formato de e-mail inválido");
    if (detalhes.length) return simErro(400, "Erro de validação nos dados enviados.", detalhes);

    // como no back-end: busca exata, e só gera token para conta existente
    if (email === SIM_EMAIL_DE_TESTE) {
      const lista = simLerTokens().map(function (t) {
        return t.email === email && !t.usado ? Object.assign({}, t, { usado: true }) : t;
      });
      const novo = {
        token: simGerarToken(),
        email: email,
        expira: Date.now() + SIM_MINUTOS_EXPIRACAO * 60 * 1000,
        usado: false,
      };
      lista.push(novo);
      simSalvarTokens(lista);
      console.info("[SIMULAÇÃO] Token gerado para " + email + ": " + novo.token);
    }

    return simResposta(200, {
      mensagem: "Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.",
    });
  }

  function simRedefinirSenha(corpo) {
    const token = String(corpo.token || corpo.codigo || "").trim();
    const novaSenha = typeof corpo.novaSenha === "string" ? corpo.novaSenha : "";

    const detalhes = [];
    if (!token) detalhes.push("token: O token é obrigatório");
    if (!novaSenha.trim()) detalhes.push("novaSenha: A nova senha é obrigatória");
    else if (novaSenha.length < 8) detalhes.push("novaSenha: A senha deve ter no mínimo 8 caracteres");
    if (detalhes.length) return simErro(400, "Erro de validação nos dados enviados.", detalhes);

    const lista = simLerTokens();
    const indice = lista.findIndex(function (t) {
      return t.token === token;
    });
    if (indice === -1) return simErro(400, "Token de recuperação inválido.");
    if (lista[indice].usado) return simErro(400, "Este token de recuperação já foi utilizado.");
    if (Date.now() > lista[indice].expira) return simErro(400, "Este token de recuperação está expirado.");

    lista[indice].usado = true;
    simSalvarTokens(lista);
    console.info("[SIMULAÇÃO] Senha redefinida para " + lista[indice].email + " (nada foi gravado de verdade)");
    return simResposta(200, { mensagem: "Senha redefinida com sucesso." });
  }

  async function simularResposta(caminho, corpo) {
    await new Promise(function (resolve) {
      setTimeout(resolve, SIM_ATRASO_MS);
    });
    if (caminho === ROTA_ENVIAR_CODIGO) return simEsqueciSenha(corpo);
    if (caminho === ROTA_REDEFINIR) return simRedefinirSenha(corpo);
    return simErro(404, "Rota não encontrada.");
  }

  // Aviso amarelo mostrado só no modo simulação. Devolve a função que o atualiza.
  function criarAvisoSimulacao(form, tela, email) {
    if (!MODO_SIMULADO) return function () {};
    console.warn("[SIMULAÇÃO] Recuperar senha em MODO_SIMULADO: nenhuma requisição é enviada ao back-end.");

    const aviso = document.createElement("p");
    aviso.className = "aviso-simulacao";
    aviso.setAttribute("role", "note");
    form.before(aviso);

    function atualizar() {
      aviso.replaceChildren();
      const titulo = document.createElement("strong");
      titulo.textContent = "MODO SIMULAÇÃO (sem back-end). ";
      aviso.append(titulo);

      if (tela === "passo1") {
        aviso.append(
          "Use o e-mail de teste " +
            SIM_EMAIL_DE_TESTE +
            ". Qualquer outro e-mail também avança para o passo 2, como no back-end real, mas nenhum token é gerado."
        );
        return;
      }

      const ativo = simTokenAtivo(email);
      if (ativo) {
        aviso.append("Token gerado para " + email + ":");
        const codigo = document.createElement("code");
        codigo.textContent = ativo.token;
        aviso.append(codigo, "Clique no token para selecioná-lo e copie. Vale " + SIM_MINUTOS_EXPIRACAO + " minutos e só pode ser usado uma vez.");
      } else if (email === SIM_EMAIL_DE_TESTE) {
        aviso.append("Nenhum token ativo (usado ou expirado). Use “Reenviar código” ou volte ao passo 1.");
      } else {
        aviso.append(
          "O e-mail " +
            email +
            " não existe na base de teste, então nenhum token foi gerado (o back-end real também não envia nada). Volte ao passo 1 e use " +
            SIM_EMAIL_DE_TESTE +
            "."
        );
      }
    }

    atualizar();
    return atualizar;
  }

  // ---------- Configurações ----------
  const SEGUNDOS_REENVIO = 45;
  const TAMANHO_CODIGO = 6;
  const TAMANHO_TOKEN = 36; // UUID, ex.: 123e4567-e89b-12d3-a456-426614174000
  const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const MIN_SENHA = 8;

  const PAGINA_PASSO_2 = "recuperar-senha-codigo.html";
  const PAGINA_PASSO_1 = "recuperar-senha.html";
  const PAGINA_LOGIN = "login.html";

  const CHAVE_EMAIL = "japassou:recuperar-email";
  const CHAVE_REENVIO = "japassou:recuperar-reenvio-ate";

  // ---------- Utilitários ----------
  function guardar(chave, valor) {
    try {
      sessionStorage.setItem(chave, valor);
    } catch (e) {
      /* sem storage: segue só em memória/URL */
    }
  }

  function ler(chave) {
    try {
      return sessionStorage.getItem(chave);
    } catch (e) {
      return null;
    }
  }

  function remover(chave) {
    try {
      sessionStorage.removeItem(chave);
    } catch (e) {
      /* ignora */
    }
  }

  function emailValido(email) {
    // formato simples: algo@dominio.ext, sem espaços
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  }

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

  // Texto para o usuário a partir de um erro da API.
  // Usa a `mensagem` do back-end (já em português) quando é erro de
  // validação/regra de negócio; em falhas de rede ou do servidor, um texto padrão.
  function textoDoErro(erro) {
    if (erro && erro.codigo === "REDE") {
      return "Sem conexão com o servidor. Verifique sua internet e tente novamente.";
    }
    const usaMensagemDoBackend =
      erro && ["VALIDACAO", "REGRA", "NAO_ENCONTRADO"].indexOf(erro.codigo) !== -1;
    if (usaMensagemDoBackend && erro.mensagem) return erro.mensagem;
    return "Não foi possível concluir agora. Tente novamente em instantes.";
  }

  // Botão "olho": mostra/oculta a senha digitada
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

  // ==========================================================
  // PASSO 1: e-mail
  // ==========================================================
  function iniciarPasso1(form) {
    const campoEmail = document.getElementById("email");
    const erroEmail = document.getElementById("erro-email");
    const msgForm = document.getElementById("msg-form");
    const btn = document.getElementById("btn-enviar");
    const textoBtn = btn.textContent;

    criarAvisoSimulacao(form, "passo1", null);

    function validar() {
      const valor = campoEmail.value.trim();
      if (!valor) {
        mostrarErro(campoEmail, erroEmail, "Informe seu e-mail.");
        return false;
      }
      if (!emailValido(valor)) {
        mostrarErro(campoEmail, erroEmail, "Digite um e-mail válido, como nome@email.com.");
        return false;
      }
      limparErro(campoEmail, erroEmail);
      return true;
    }

    // some o erro assim que o usuário corrige
    campoEmail.addEventListener("input", function () {
      if (campoEmail.hasAttribute("aria-invalid")) validar();
      mostrarMensagem(msgForm, "");
    });
    campoEmail.addEventListener("blur", function () {
      if (campoEmail.value.trim()) validar();
    });

    form.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      if (!validar()) {
        campoEmail.focus();
        return;
      }

      // enviado exatamente como digitado (sem trocar maiúsculas): o back-end
      // compara o e-mail do mesmo jeito que no login e no cadastro
      const email = campoEmail.value.trim();
      btn.disabled = true;
      btn.textContent = "Enviando…";
      mostrarMensagem(msgForm, "");

      try {
        await enviarCodigo(email);
        guardar(CHAVE_EMAIL, email);
        guardar(CHAVE_REENVIO, String(Date.now() + SEGUNDOS_REENVIO * 1000));
        window.location.href = PAGINA_PASSO_2;
      } catch (erro) {
        btn.disabled = false;
        btn.textContent = textoBtn;

        const mensagemDoEmail =
          (erro.campos && erro.campos.email) ||
          (["REGRA", "NAO_ENCONTRADO"].indexOf(erro.codigo) !== -1 && erro.mensagem);

        if (mensagemDoEmail) {
          mostrarErro(campoEmail, erroEmail, mensagemDoEmail);
          campoEmail.focus();
        } else {
          mostrarMensagem(msgForm, textoDoErro(erro), "erro");
        }
      }
    });
  }

  // ==========================================================
  // PASSO 2: código + nova senha + reenvio
  // ==========================================================
  function mascararEmail(email) {
    // al***@email.com
    const partes = email.split("@");
    if (partes.length !== 2) return email;
    return partes[0].slice(0, 2) + "***@" + partes[1];
  }

  // Regras da nova senha (para mudar uma regra, mexa só aqui e no HTML da lista)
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

  function iniciarPasso2(form) {
    const email = ler(CHAVE_EMAIL);
    if (!email) {
      // chegou aqui sem passar pelo passo 1
      window.location.replace(PAGINA_PASSO_1);
      return;
    }

    const campoCodigo = document.getElementById("codigo");
    const campoSenha = document.getElementById("senha");
    const campoConfirmar = document.getElementById("confirmar-senha");
    const erroCodigo = document.getElementById("erro-codigo");
    const erroSenha = document.getElementById("erro-senha");
    const erroConfirmar = document.getElementById("erro-confirmar");
    const listaRequisitos = document.getElementById("requisitos-senha");
    const msgForm = document.getElementById("msg-form");
    const btnSalvar = document.getElementById("btn-salvar");
    const textoSalvar = btnSalvar.textContent;
    const btnReenviar = document.getElementById("btn-reenviar");

    document.getElementById("email-mascarado").textContent = mascararEmail(email);
    const atualizarAvisoSimulacao = criarAvisoSimulacao(form, "passo2", email);

    // ----- Código (6 dígitos) ou token (UUID), conforme USAR_TOKEN_UUID -----
    const nomeDoCodigo = USAR_TOKEN_UUID ? "Token" : "Código";

    function somenteDigitos(texto) {
      return texto.replace(/\D/g, "").slice(0, TAMANHO_CODIGO);
    }

    function somenteTokenSemEspacos(texto) {
      // ao colar do e-mail/banco costuma vir espaço ou quebra de linha junto
      return texto.replace(/\s/g, "").slice(0, TAMANHO_TOKEN);
    }

    const limparCodigo = USAR_TOKEN_UUID ? somenteTokenSemEspacos : somenteDigitos;

    if (USAR_TOKEN_UUID) {
      // o Figma foi feito para 6 dígitos; o campo é adaptado só por JS
      // (desligar USAR_TOKEN_UUID volta ao HTML original)
      const rotuloCodigo = document.querySelector('label[for="codigo"]');
      if (rotuloCodigo) rotuloCodigo.textContent = "Token de recuperação";
      campoCodigo.placeholder = "Cole aqui o token recebido";
      campoCodigo.maxLength = TAMANHO_TOKEN;
      campoCodigo.removeAttribute("pattern");
      campoCodigo.setAttribute("inputmode", "text");
      campoCodigo.setAttribute("autocapitalize", "off");
      campoCodigo.setAttribute("autocorrect", "off");
      campoCodigo.spellcheck = false;
    }

    campoCodigo.addEventListener("input", function () {
      const limpo = limparCodigo(campoCodigo.value);
      if (campoCodigo.value !== limpo) campoCodigo.value = limpo;
      if (campoCodigo.hasAttribute("aria-invalid")) validarCodigo();
    });

    if (!USAR_TOKEN_UUID) {
      // letras e símbolos nem chegam a aparecer no campo
      campoCodigo.addEventListener("beforeinput", function (e) {
        if (e.data && /\D/.test(e.data) && e.inputType === "insertText") {
          e.preventDefault();
        }
      });
    }

    // colar "123 456" (ou o token com espaços/quebra de linha) funciona
    campoCodigo.addEventListener("paste", function (e) {
      const colado = (e.clipboardData || window.clipboardData).getData("text");
      e.preventDefault();
      const inicio = campoCodigo.selectionStart;
      const fim = campoCodigo.selectionEnd;
      const novo = campoCodigo.value.slice(0, inicio) + colado + campoCodigo.value.slice(fim);
      campoCodigo.value = limparCodigo(novo);
      campoCodigo.dispatchEvent(new Event("input"));
    });

    function validarCodigo() {
      const valor = campoCodigo.value;
      const valido = USAR_TOKEN_UUID ? REGEX_UUID.test(valor) : valor.length === TAMANHO_CODIGO;
      if (!valido) {
        mostrarErro(
          campoCodigo,
          erroCodigo,
          USAR_TOKEN_UUID
            ? "Informe o token completo (" + TAMANHO_TOKEN + " caracteres)."
            : "O código tem " + TAMANHO_CODIGO + " dígitos."
        );
        return false;
      }
      limparErro(campoCodigo, erroCodigo);
      return true;
    }

    // ----- Senhas -----
    // marca na lista quais requisitos já foram atendidos
    function atualizarRequisitos() {
      listaRequisitos.querySelectorAll("[data-regra]").forEach(function (item) {
        const regra = REGRAS_SENHA[item.getAttribute("data-regra")];
        item.classList.toggle("requisito--ok", Boolean(regra && regra(campoSenha.value)));
      });
    }

    function validarSenha() {
      if (!senhaAtendeRegras(campoSenha.value)) {
        mostrarErro(campoSenha, erroSenha, "A senha ainda não atende a todos os requisitos.");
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

    campoSenha.addEventListener("input", function () {
      atualizarRequisitos();
      if (campoSenha.hasAttribute("aria-invalid")) validarSenha();
      // se já estava mostrando erro de confirmação, reavalia
      if (campoConfirmar.value) validarConfirmacao();
    });
    campoConfirmar.addEventListener("input", function () {
      if (campoConfirmar.value) {
        validarConfirmacao();
      } else {
        limparErro(campoConfirmar, erroConfirmar);
      }
    });
    atualizarRequisitos();

    form.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      mostrarMensagem(msgForm, "");

      // roda todas para mostrar todos os erros de uma vez
      const okCodigo = validarCodigo();
      const okSenha = validarSenha();
      const okConfirmar = validarConfirmacao();

      if (!okCodigo) return campoCodigo.focus();
      if (!okSenha) return campoSenha.focus();
      if (!okConfirmar) return campoConfirmar.focus();

      btnSalvar.disabled = true;
      btnSalvar.textContent = "Salvando…";

      try {
        await redefinirSenha({
          email: email,
          codigo: campoCodigo.value,
          novaSenha: campoSenha.value,
        });

        remover(CHAVE_EMAIL);
        remover(CHAVE_REENVIO);
        mostrarMensagem(msgForm, "Senha alterada com sucesso! Redirecionando para o login…", "sucesso");
        setTimeout(function () {
          window.location.href = PAGINA_LOGIN;
        }, 1800);
      } catch (erro) {
        btnSalvar.disabled = false;
        btnSalvar.textContent = textoSalvar;

        // erros por campo (validação do back-end: "token: ...", "novaSenha: ...";
        // no modo 6 dígitos o campo pode se chamar "codigo")
        const campos = erro.campos || {};
        const erroDoCodigo = campos.token || campos.codigo;
        let tratado = false;
        if (erroDoCodigo) {
          mostrarErro(campoCodigo, erroCodigo, erroDoCodigo);
          tratado = true;
        }
        if (campos.novaSenha) {
          mostrarErro(campoSenha, erroSenha, campos.novaSenha);
          tratado = true;
        }

        if (!tratado && erro.codigo === "REGRA") {
          // regra de negócio (ex.: token inválido, expirado, já usado, conta desativada)
          mostrarErro(campoCodigo, erroCodigo, erro.mensagem || nomeDoCodigo + " inválido ou expirado.");
          tratado = true;
        }

        if (tratado) {
          (erroDoCodigo || !campos.novaSenha ? campoCodigo : campoSenha).focus();
        } else {
          mostrarMensagem(msgForm, textoDoErro(erro), "erro");
        }
      }
    });

    // ----- Contador de reenvio (45 s) -----
    // Guarda o horário final em vez de contar "1 por segundo":
    // não atrasa com aba em segundo plano e sobrevive a recarregar a página.
    let fimReenvio = parseInt(ler(CHAVE_REENVIO), 10);
    if (!fimReenvio) {
      fimReenvio = Date.now() + SEGUNDOS_REENVIO * 1000;
      guardar(CHAVE_REENVIO, String(fimReenvio));
    }
    let intervalo = null;

    function formatar(segundos) {
      const m = Math.floor(segundos / 60);
      const s = String(segundos % 60).padStart(2, "0");
      return m + ":" + s;
    }

    function atualizarContador() {
      const restante = Math.max(0, Math.ceil((fimReenvio - Date.now()) / 1000));
      if (restante > 0) {
        btnReenviar.disabled = true;
        btnReenviar.textContent = "Reenviar código (" + formatar(restante) + ")";
      } else {
        clearInterval(intervalo);
        intervalo = null;
        btnReenviar.disabled = false;
        btnReenviar.textContent = "Reenviar código";
      }
    }

    function iniciarContador() {
      clearInterval(intervalo);
      atualizarContador();
      intervalo = setInterval(atualizarContador, 250);
    }

    btnReenviar.addEventListener("click", async function () {
      btnReenviar.disabled = true;
      btnReenviar.textContent = "Enviando…";
      mostrarMensagem(msgForm, "");

      try {
        await enviarCodigo(email);

        fimReenvio = Date.now() + SEGUNDOS_REENVIO * 1000;
        guardar(CHAVE_REENVIO, String(fimReenvio));
        campoCodigo.value = "";
        limparErro(campoCodigo, erroCodigo);
        campoCodigo.focus();
        iniciarContador();
        atualizarAvisoSimulacao();
        mostrarMensagem(msgForm, "Enviamos um novo código para o seu e-mail.", "sucesso");
      } catch (erro) {
        btnReenviar.disabled = false;
        btnReenviar.textContent = "Reenviar código";
        mostrarMensagem(msgForm, textoDoErro(erro), "erro");
      }
    });

    iniciarContador();
  }

  // ---------- Início ----------
  ativarOlhos();

  const formEmail = document.getElementById("form-email");
  const formRedefinir = document.getElementById("form-redefinir");

  if (formEmail) iniciarPasso1(formEmail);
  if (formRedefinir) iniciarPasso2(formRedefinir);
})();