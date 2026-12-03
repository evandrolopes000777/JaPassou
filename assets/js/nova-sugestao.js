/* Tela "Nova sugestão": envia para POST /api/sugestoes (ver api-sugestoes.js). */
(function () {
  "use strict";

  const API = window.JapassouSugestoes;
  const form = document.querySelector(".form");
  const msg = document.getElementById("msg-api");
  const botao = form.querySelector(".btn-enviar");
  const textoBotao = botao.textContent;

  function mostrarMensagem(texto) {
    msg.textContent = texto;
    msg.hidden = !texto;
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    mostrarMensagem("");

    const dados = {
      tipo: form.elements.tipo.value, // MELHORIA, PROBLEMA, NOVA_FUNCIONALIDADE ou OUTRO
      titulo: form.elements.titulo.value.trim(),
      descricao: form.elements.descricao.value.trim(),
    };

    botao.disabled = true;
    botao.textContent = "Enviando…";
    try {
      await API.criar(dados);
      // volta pro mural já na aba "Recentes"
      window.location.href = "sugestoes-comunidade.html?aba=recentes";
    } catch (erro) {
      mostrarMensagem(API.textoDoErro(erro, "enviar a sugestão"));
      botao.disabled = false;
      botao.textContent = textoBotao;
    }
  });
})();
