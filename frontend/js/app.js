// Inicialização
document.addEventListener("DOMContentLoaded", () => {
  initializeTabs()
  initializeAnalyzeButton()
  initializeChat()
  restaurarPainel()
})

// Depois de um F5, volta o último canal analisado e a conversa em andamento.
// Os dados vêm do banco do servidor: não chama o Apify nem o Dify de novo.
async function restaurarPainel() {
  try {
    const resp = await fetch("/painel/estado", { credentials: "same-origin" })
    if (!resp.ok) return
    const estado = await resp.json()
    // Se o usuário já começou a analisar outro canal enquanto isto carregava, não sobrescreve
    if (canalAtual) return
    if (estado.channel) updateChannelData(estado.url, estado.channel, estado.videos || [])
    if (estado.conversa) {
      conversaAtualId = estado.conversa.id
      estado.conversa.mensagens.forEach((m) => {
        if (m.pergunta) adicionarMensagem("user", m.pergunta)
        if (m.resposta) adicionarMensagem("bot", m.resposta)
      })
    }
  } catch (e) {
    /* sem estado salvo ou sem conexão: o painel começa vazio, como antes */
  }
}

// Sistema de Tabs
function initializeTabs() {
  const tabTriggers = document.querySelectorAll(".tab-trigger")
  const tabContents = document.querySelectorAll(".tab-content")

  tabTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const targetTab = trigger.getAttribute("data-tab")

      // Remover classe ativa de todos os gatilhos e conteúdos
      tabTriggers.forEach((t) => t.classList.remove("active"))
      tabContents.forEach((c) => c.classList.remove("active"))

      // Adicionar classe ativa ao gatilho clicado e conteúdo correspondente
      trigger.classList.add("active")
      document.getElementById(targetTab).classList.add("active")
    })
  })
}

// ---------------------------------------------------------
// Estado e utilitários
// ---------------------------------------------------------
const ICONE_PLAY =
  '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="display:block"><path d="M8 5v14l11-7z"/></svg>'

let canalAtual = null // { url, titulo }
let conversaAtualId = null

// Chamada à API do backend (mesma origem, cookie de sessão vai junto)
async function api(url, body) {
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(body),
  })
  if (resp.status === 401) {
    window.location.href = "/homepage.html"
    throw new Error("Sessão expirada")
  }
  let data = null
  try {
    data = await resp.json()
  } catch (e) {
    /* resposta sem JSON */
  }
  if (!resp.ok || !data || data.ok === false) {
    throw new Error((data && data.erro) || "Erro de comunicação com o servidor")
  }
  return data
}

// A IA às vezes responde com emojis. Aqui eles são removidos antes de mostrar e de salvar.
function removerEmojis(texto) {
  return String(texto || "")
    .replace(/(?:(?:[\p{Extended_Pictographic}\p{Regional_Indicator}]|[0-9#*]\uFE0F?\u20E3)[\uFE0F\u200D\u20E3\u{1F3FB}-\u{1F3FF}]*[ \t]*)+/gu, (m) => (/^[©®™]\s*$/.test(m) ? m : ""))
    .trim()
}

function formatarNumero(n) {
  n = Number(n) || 0
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M"
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K"
  return String(n)
}

// ---------------------------------------------------------
// Botão de análise (agora chama /youtube de verdade)
// ---------------------------------------------------------
function initializeAnalyzeButton() {
  const analyzeBtn = document.getElementById("analyzeBtn")
  const searchInput = document.getElementById("searchInput")
  const btnText = analyzeBtn.querySelector(".btn-text")
  const spinner = analyzeBtn.querySelector(".spinner")

  analyzeBtn.addEventListener("click", async () => {
    const url = searchInput.value.trim()
    if (!url) return

    btnText.classList.add("hidden")
    spinner.classList.remove("hidden")
    analyzeBtn.disabled = true
    mostrarErroAnalise("")

    try {
      // A raspagem pelo Apify pode levar de alguns segundos a alguns minutos
      const data = await api("/youtube", { url })
      updateChannelData(data.url || url, data.channel, data.videos)
    } catch (err) {
      mostrarErroAnalise("Não foi possível analisar o canal: " + err.message)
    } finally {
      btnText.classList.remove("hidden")
      spinner.classList.add("hidden")
      analyzeBtn.disabled = !searchInput.value.trim()
    }
  })

  searchInput.addEventListener("input", () => {
    analyzeBtn.disabled = !searchInput.value.trim()
  })
}

function mostrarErroAnalise(msg) {
  let el = document.getElementById("analyzeErro")
  if (!el) {
    el = document.createElement("p")
    el.id = "analyzeErro"
    el.className = "analyze-erro"
    document.querySelector(".search-section").appendChild(el)
  }
  el.textContent = msg
}

// Preenche cabeçalho, cartões e lista de vídeos com os dados reais do canal.
// (Os gráficos de crescimento, horários, faixa etária, demografia e geografia foram
// removidos: eram dados de exemplo, porque o scraper não fornece essas informações.)
function updateChannelData(url, channel, videos) {
  canalAtual = { url, titulo: channel.title }
  conversaAtualId = null
  document.querySelector(".status-badge").classList.remove("hidden")

  document.querySelector(".channel-name").textContent = channel.title
  document.querySelector(".channel-description").textContent = channel.description || "Sem descrição"
  mostrarFotoCanal(channel.avatarUrl)

  const stats = document.querySelectorAll(".channel-stats .stat span:last-child")
  stats[0].textContent = formatarNumero(channel.subscribers) + " inscritos"
  stats[1].textContent = formatarNumero(channel.channelTotalViews) + " visualizações"
  stats[2].textContent = videos.length + " vídeos analisados"

  const totalViewsVideos = videos.reduce((soma, v) => soma + (Number(v.viewCount) || 0), 0)
  const media = videos.length ? Math.round(totalViewsVideos / videos.length) : 0
  const cartoes = [
    ["Inscritos", formatarNumero(channel.subscribers)],
    ["Visualizações totais", formatarNumero(channel.channelTotalViews)],
    ["Vídeos analisados", String(videos.length)],
    ["Média de views por vídeo", formatarNumero(media)],
  ]
  document.querySelectorAll(".metric-card").forEach((card, i) => {
    card.querySelector(".metric-title").textContent = cartoes[i][0]
    card.querySelector(".metric-value").textContent = cartoes[i][1]
    card.querySelector(".metric-change").textContent = ""
  })

  renderizarTopVideos(videos)
  habilitarChat(channel.title)
}

// Foto do canal. Antes ela não aparecia: o servidor de imagens do YouTube responde
// 429 quando o navegador informa de qual site veio o pedido (cabeçalho Referer).
// O <img> agora tem referrerpolicy="no-referrer"; se mesmo assim falhar, volta o ícone padrão.
let fotoPadrao = null
function mostrarFotoCanal(url) {
  const avatar = document.querySelector(".avatar img")
  if (fotoPadrao === null) fotoPadrao = avatar.getAttribute("src")
  avatar.referrerPolicy = "no-referrer"
  avatar.onerror = () => {
    avatar.onerror = null
    avatar.src = fotoPadrao
  }
  avatar.src = url || fotoPadrao
}

function renderizarTopVideos(videos) {
  const lista = document.querySelector("#content .videos-list")
  document.querySelector("#content .card-header h3").textContent = "Vídeos com Melhor Performance"
  document.querySelector("#content .card-header p").textContent = "Top 4 vídeos por visualizações entre os analisados"
  lista.textContent = ""
  if (!videos.length) {
    const vazio = document.createElement("p")
    vazio.className = "lista-vazia"
    vazio.textContent = "Nenhum vídeo encontrado para este canal."
    lista.appendChild(vazio)
    return
  }

  const top = [...videos].sort((a, b) => (Number(b.viewCount) || 0) - (Number(a.viewCount) || 0)).slice(0, 4)
  top.forEach((v, i) => {
    const item = document.createElement("div")
    item.className = "video-item"

    const thumb = document.createElement("div")
    thumb.className = "video-thumbnail"
    thumb.innerHTML = ICONE_PLAY // SVG fixo do próprio código, não vem da internet

    const detalhes = document.createElement("div")
    detalhes.className = "video-details"
    const titulo = document.createElement("h4")
    titulo.textContent = v.title // textContent: título vem da internet, não vira HTML
    const st = document.createElement("div")
    st.className = "video-stats"
    const views = document.createElement("span")
    views.textContent = "Views: " + formatarNumero(v.viewCount)
    const dur = document.createElement("span")
    dur.textContent = "Duração: " + v.duration
    st.append(views, dur)
    detalhes.append(titulo, st)

    const rank = document.createElement("div")
    rank.className = "video-rank"
    rank.textContent = "#" + (i + 1)

    item.append(thumb, detalhes, rank)
    lista.appendChild(item)
  })
}

// ---------------------------------------------------------
// Chat com a IA (Dify) — usa /chat-com-link e salva em /conversas
// ---------------------------------------------------------
function initializeChat() {
  // Botão do topo: abre a aba do assistente e rola até ela
  document.getElementById("askAiBtn").addEventListener("click", () => {
    document.querySelector('.tab-trigger[data-tab="assistant"]').click()
    document.querySelector(".tabs-container").scrollIntoView({ behavior: "smooth" })
    const input = document.getElementById("chatInput")
    if (!input.disabled) input.focus()
  })

  document.getElementById("chatForm").addEventListener("submit", async (e) => {
    e.preventDefault()
    const input = document.getElementById("chatInput")
    const pergunta = input.value.trim()
    if (!pergunta) return

    input.value = ""
    adicionarMensagem("user", pergunta)
    const aguardando = adicionarMensagem("bot", "Pensando...")
    definirChatOcupado(true)

    let resposta = null
    let difyConversationId = null
    try {
      // Com canal analisado: IA responde com os dados dele. Sem canal: conversa livre (ideias, dicas).
      // conversa_id: a partir da 2ª pergunta, o servidor continua a mesma conversa no Dify
      // (a IA passa a lembrar do que já foi dito).
      const corpo = { pergunta }
      if (conversaAtualId) corpo.conversa_id = conversaAtualId
      const data = canalAtual
        ? await api("/chat-com-link", { ...corpo, link: canalAtual.url })
        : await api("/pergunta", corpo)
      // aceita o formato novo (texto) e o antigo (resposta.answer, direto do Dify)
      resposta = removerEmojis(data.texto || (data.resposta && data.resposta.answer) || "")
      difyConversationId = data.conversation_id || null
      aguardando.textContent = resposta || "A IA não retornou nenhuma resposta. Tente reformular a pergunta."
    } catch (err) {
      aguardando.className = "chat-msg erro"
      aguardando.textContent = err.message
    }

    if (resposta) await salvarNoHistorico(pergunta, resposta, difyConversationId)
    definirChatOcupado(false)
    input.focus()
  })
}

function habilitarChat(titulo) {
  adicionarMensagem("aviso", "Canal analisado: " + titulo + ". As próximas respostas usam os dados dele.")
}

function definirChatOcupado(ocupado) {
  document.getElementById("chatInput").disabled = ocupado
  document.getElementById("chatSend").disabled = ocupado
}

function adicionarMensagem(tipo, texto) {
  const box = document.getElementById("chatMessages")
  const vazio = box.querySelector(".chat-empty")
  if (vazio) vazio.remove()
  const div = document.createElement("div")
  div.className = "chat-msg " + tipo
  div.textContent = texto // textContent: resposta da IA nunca é interpretada como HTML
  box.appendChild(div)
  box.scrollTop = box.scrollHeight
  return div
}

// Guarda a troca no histórico. Se falhar, a resposta já exibida continua na tela.
async function salvarNoHistorico(pergunta, resposta, difyConversationId) {
  try {
    if (!conversaAtualId) {
      const titulo = canalAtual ? "Canal " + canalAtual.titulo : "Conversa geral"
      const nova = await api("/conversas/nova", {
        titulo,
        link: canalAtual ? canalAtual.url : undefined,
        dify_conversation_id: difyConversationId || undefined,
      })
      conversaAtualId = nova.conversa.id
    }
    await api("/conversa/" + conversaAtualId + "/mensagem", { pergunta, resposta })
  } catch (err) {
    adicionarMensagem("aviso", "Não foi possível salvar esta mensagem no histórico.")
  }
}