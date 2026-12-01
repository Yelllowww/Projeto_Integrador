const path = require('path');
const crypto = require('crypto');
const os = require('os');
require('dotenv').config({ quiet: true });

const express = require('express');
const cors = require('cors');
const session = require('express-session');

const pool = require('./config/db');
const SqliteSessionStore = require('./config/sessionStore');
const authRoutes = require('./routes/auth.routes');
const youtubeRoutes = require('./routes/youtube.routes');
const aiRoutes = require('./routes/ai.routes');
const conversasRoutes = require('./routes/conversas.routes');

// ---------------------------------------------------------
// 0. CONFERÊNCIA DO .env
// Mostra no terminal só se cada variável existe (nunca o valor).
// ---------------------------------------------------------
[
    ['APIFY_TOKEN', 'análise de canais (Apify)'],
    ['DIFY_API_KEY', 'assistente de IA (Dify)'],
    ['SESSION_SECRET', 'segurança do login'],
    ['GOOGLE_CLIENT_ID', 'login com Google (opcional)'],
].forEach(([nome, uso]) => {
    const ok = !!(process.env[nome] && process.env[nome].trim());
    console.log(`.env ${nome} (${uso}): ${ok ? 'definido' : 'FALTANDO ou vazio'}`);
});

// Antes, sem SESSION_SECRET, o login usava o texto fixo 'troque_isso_no_env' (qualquer um
// que lesse o código conseguiria forjar sessões). Agora usa um segredo aleatório; o único
// efeito colateral é que as sessões do site não sobrevivem a um reinício.
let sessionSecret = (process.env.SESSION_SECRET || '').trim();
if (!sessionSecret) {
    sessionSecret = crypto.randomBytes(32).toString('hex');
    console.warn('AVISO: SESSION_SECRET ausente no .env. Usando um segredo temporário (logins do site caem ao reiniciar).');
}

const app = express();
const PORT = process.env.PORT || 3001;

// Pasta do frontend estático.
// Estrutura real: PROJETO/backend/src/server.js
//              e  PROJETO/frontend/
// Por isso sobe 2 níveis (backend/src -> backend -> raiz) e entra em frontend/.
const FRONTEND_DIR = path.join(__dirname, '..', '..', 'frontend');

// ---------------------------------------------------------
// 1. CONFIGURAÇÕES BÁSICAS
// ---------------------------------------------------------
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// No Express 5, req.body fica undefined quando a requisição não tem corpo.
// Antes isso derrubava a rota /youtube com uma mensagem errada.
app.use((req, res, next) => {
    if (req.body === undefined || req.body === null) req.body = {};
    next();
});
app.use(cors());

// ---------------------------------------------------------
// 2. SESSÃO (site). O app mobile usa token (Authorization: Bearer).
// ---------------------------------------------------------
app.use(session({
    secret: sessionSecret,
    store: new SqliteSessionStore(pool),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
    },
}));

// ---------------------------------------------------------
// 3. ROTA RAIZ + CATRACA DE SEGURANÇA
// ---------------------------------------------------------
app.get('/', (req, res) => {
    if (req.session.logado) {
        res.redirect('/index.html');
    } else {
        res.redirect('/homepage.html');
    }
});

app.use((req, res, next) => {
    if (req.path === '/index.html' && !req.session.logado) {
        return res.redirect('/homepage.html');
    }
    next();
});

// ---------------------------------------------------------
// 4. ROTAS
// ---------------------------------------------------------
app.use(authRoutes);
app.use(youtubeRoutes);
app.use(aiRoutes);
app.use(conversasRoutes);

// ---------------------------------------------------------
// 5. ARQUIVOS ESTÁTICOS (frontend)
// Sempre depois das rotas de API, para não furar a "catraca"
// ---------------------------------------------------------
app.use(express.static(FRONTEND_DIR));

// ---------------------------------------------------------
// 6. ERROS NÃO TRATADOS
// Ex.: JSON malformado no corpo. Antes voltava uma página HTML com o stack trace.
// ---------------------------------------------------------
app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error('Erro não tratado:', err.message);
    if (res.headersSent) return next(err);
    res.status(status).json({
        ok: false,
        erro: status === 400 ? 'Requisição inválida.'
            : status === 413 ? 'O conteúdo enviado é grande demais.'
            : 'Erro no servidor. Tente novamente em instantes.',
    });
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
    // Endereços da rede local: é um destes que o app mobile usa para falar com o servidor
    Object.values(os.networkInterfaces()).flat()
        .filter((i) => i && i.family === 'IPv4' && !i.internal)
        .forEach((i) => console.log(`   na rede local: http://${i.address}:${PORT}`));
});
