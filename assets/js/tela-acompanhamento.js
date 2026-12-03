/* ==========================================================
   tela-acompanhamento.js
   Lê o parâmetro ?rota=<id> da URL e mostra a rota com dados reais:
   - GET /api/rotas/{id}: nome, status e paradas ordenadas (com
     latitude, longitude e horário previsto)
   - GET /api/rotina-semanal: marca "seu ponto" quando a rota está
     na rotina do estudante

   Mapa (versão inicial): Leaflet + OpenStreetMap, com marcadores
   numerados nas paradas e a linha do trajeto. A posição do ônibus em
   tempo real depende do módulo do motorista (ainda não existe), então
   motorista e ônibus aparecem como "em breve".
   ========================================================== */

(function () {
  "use strict";

  const API = window.JapassouApi;
  const CHAVE_TOKEN = "japassou:token";
  const OSRM_URL = "https://router.project-osrm.org/route/v1/driving/";

  function lerToken() {
    try {
      return sessionStorage.getItem(CHAVE_TOKEN) || "";
    } catch (e) {
      return "";
    }
  }

  if (!API) return;
  if (!lerToken()) {
    window.location.href = "login.html";
    return;
  }

  function texto(id, valor) {
    document.getElementById(id).textContent = valor;
  }

  function temCoordenadas(p) {
    return typeof p.latitude === "number" && typeof p.longitude === "number";
  }

  // ---------- Lista de paradas ----------
  function preencherParadas(rota, pontoDoUsuario) {
    const lista = document.getElementById("lista-paradas");
    lista.replaceChildren();

    rota.pontos.forEach(function (p, i) {
      const li = document.createElement("li");
      li.className = "parada";
      if (p.pontoId === pontoDoUsuario) li.classList.add("parada--seu-ponto");
      else if (i === rota.pontos.length - 1) li.classList.add("parada--destino");

      const nome = document.createElement("span");
      nome.textContent = p.pontoNome;
      const horario = API.formatarHorario(p.horarioPrevisto);
      if (horario) {
        const h = document.createElement("span");
        h.className = "parada__horario";
        h.textContent = " · " + horario;
        nome.appendChild(h);
      }

      const ponto = document.createElement("span");
      ponto.className = "parada__ponto";
      ponto.setAttribute("aria-hidden", "true");

      li.append(nome, ponto);
      lista.appendChild(li);
    });
  }

  // ---------- Mapa ----------
  function avisoDoMapa(mensagem) {
    const aviso = document.getElementById("mapa-aviso");
    if (!aviso) return;
    aviso.textContent = mensagem;
    aviso.hidden = !mensagem;
  }

  function desenharMapa(rota, pontoDoUsuario) {
    if (typeof L === "undefined") {
      avisoDoMapa("Não foi possível carregar o mapa. Verifique sua conexão.");
      return;
    }
    const comCoordenadas = rota.pontos.filter(temCoordenadas);
    if (comCoordenadas.length === 0) {
      avisoDoMapa("Esta rota ainda não tem coordenadas cadastradas.");
      return;
    }
    avisoDoMapa("");

    const mapa = L.map("mapa", { scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>",
    }).addTo(mapa);

    const trajeto = comCoordenadas.map(function (p) {
      return [p.latitude, p.longitude];
    });
    // Linha reta entre as paradas até o traçado pelas ruas chegar (ou se o serviço falhar).
    const linha = L.polyline(trajeto, { color: "#1f6fde", weight: 4, opacity: 0.8, dashArray: "6 8" }).addTo(mapa);

    comCoordenadas.forEach(function (p, i) {
      let classe = "marcador";
      if (p.pontoId === pontoDoUsuario) classe += " marcador--seu-ponto";
      else if (i === comCoordenadas.length - 1) classe += " marcador--destino";

      const icone = L.divIcon({
        className: "",
        html: "<span class=\"" + classe + "\">" + (i + 1) + "</span>",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
      });

      const conteudo = document.createElement("div");
      const titulo = document.createElement("strong");
      titulo.textContent = p.pontoNome;
      conteudo.appendChild(titulo);
      const horario = API.formatarHorario(p.horarioPrevisto);
      if (horario) conteudo.appendChild(document.createTextNode(" · " + horario));

      L.marker([p.latitude, p.longitude], { icon: icone, title: p.pontoNome })
        .bindPopup(conteudo)
        .addTo(mapa);
    });

    mapa.fitBounds(trajeto, { padding: [30, 30], maxZoom: 16 });
    seguirAsRuas(comCoordenadas, linha, mapa);
  }

  // Pede ao OSRM (roteamento gratuito sobre o OpenStreetMap) o caminho de carro
  // passando pelas paradas, na ordem, e troca a linha reta pelo traçado das ruas.
  // Se o serviço não responder, a linha reta tracejada continua no mapa.
  async function seguirAsRuas(paradas, linha, mapa) {
    if (paradas.length < 2) return;
    const coordenadas = paradas
      .map(function (p) {
        return p.longitude + "," + p.latitude;
      })
      .join(";");
    const url = OSRM_URL + coordenadas + "?overview=full&geometries=geojson";

    const controle = new AbortController();
    const limite = setTimeout(function () {
      controle.abort();
    }, 10000);
    try {
      const resposta = await fetch(url, { signal: controle.signal });
      if (!resposta.ok) return;
      const dados = await resposta.json();
      const rota = dados && dados.routes && dados.routes[0];
      if (!rota || !rota.geometry || !rota.geometry.coordinates.length) return;
      linha.setLatLngs(
        rota.geometry.coordinates.map(function (c) {
          return [c[1], c[0]]; // GeoJSON vem como [longitude, latitude]
        })
      );
      linha.setStyle({ dashArray: null });
      mapa.fitBounds(linha.getBounds(), { padding: [30, 30], maxZoom: 16 });
    } catch (e) {
      /* sem rede ou serviço fora do ar: mantém a linha reta */
    } finally {
      clearTimeout(limite);
    }
  }

  // ---------- Tela ----------
  function preencher(rota, pontoDoUsuario) {
    texto("titulo-rota", rota.nome);
    document.title = rota.nome + " | JáPassou?";
    const saida = API.saidaDaRota(rota);
    const nomeDoPonto = (rota.pontos.find(function (p) {
      return p.pontoId === pontoDoUsuario;
    }) || {}).pontoNome;

    texto("dado-motorista", "Em breve");
    texto("dado-onibus", "Em breve");
    texto("dado-saida", saida || "—");
    texto("resumo-saida", (rota.status ? rota.status + " · " : "") + (saida ? "saída prevista " + saida : ""));
    texto("resumo-atualizacao", "Posição do ônibus em tempo real em breve");
    texto("resumo-ponto", nomeDoPonto ? "seu ponto • " + nomeDoPonto : "");

    preencherParadas(rota, pontoDoUsuario);
    desenharMapa(rota, pontoDoUsuario);
  }

  function mostrarErro(mensagem) {
    texto("titulo-rota", "Rota não disponível");
    texto("dado-motorista", "—");
    texto("dado-onibus", "—");
    texto("dado-saida", "—");
    texto("resumo-saida", mensagem);
    avisoDoMapa(mensagem);
  }

  // Ponto que o estudante usa nesta rota (se a rota estiver na rotina dele).
  async function pontoDaRotina(rotaId) {
    try {
      const rotina = await API.listarRotina();
      const registro = rotina.find(function (r) {
        return r.rotaId === rotaId;
      });
      return registro ? registro.pontoId : null;
    } catch (e) {
      return null;
    }
  }

  const id = new URLSearchParams(window.location.search).get("rota");
  if (!id) {
    mostrarErro("Rota não informada.");
    return;
  }

  API.buscarRota(id)
    .then(async function (rota) {
      const pontoDoUsuario = await pontoDaRotina(rota.id);
      preencher(rota, pontoDoUsuario);
    })
    .catch(function (erro) {
      if (erro && erro.codigo === "NAO_ENCONTRADO") {
        mostrarErro("Rota não encontrada.");
      } else {
        mostrarErro(API.textoDoErro(erro, "ver a rota"));
      }
    });
})();
