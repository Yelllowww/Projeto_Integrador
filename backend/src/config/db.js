const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

// Em testes dá para apontar para outro arquivo (ou ':memory:') com a variável DB_FILE.
const DB_FILE = process.env.DB_FILE || path.resolve(__dirname, '../../vidwise.db');

// Guarda a *promessa* de abertura (e não só a instância): assim, se várias
// requisições chegarem juntas logo que o servidor sobe, o banco é aberto uma vez só.
let dbPromise = null;

// Colunas adicionadas depois da primeira versão do banco.
// Bancos antigos recebem a coluna automaticamente (ALTER TABLE), sem perder dados.
const COLUNAS_NOVAS = [
    ['usuarios', 'google_id', 'TEXT'],                 // login com Google
    ['conversas', 'link_canal', 'TEXT'],               // canal usado na conversa (para continuar depois)
    ['conversas', 'dify_conversation_id', 'TEXT'],     // memória da conversa no Dify
];

async function colunaExiste(db, tabela, coluna) {
    const colunas = await db.all(`PRAGMA table_info(${tabela})`);
    return colunas.some((c) => c.name === coluna);
}

/**
 * Conecta ao arquivo de banco local vidwise.db (criado na raiz da pasta backend)
 * e garante que as tabelas essenciais existam automaticamente.
 */
async function abrirBanco() {
    const db = await open({
        filename: DB_FILE,
        driver: sqlite3.Database
    });

    // Habilita suporte a Chaves Estrangeiras (Foreign Keys)
    await db.exec('PRAGMA foreign_keys = ON;');

    // Cria a estrutura automaticamente no SQLite caso o banco esteja limpo
    await db.exec(`
        CREATE TABLE IF NOT EXISTS usuarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            senha TEXT NOT NULL,
            criacao DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS canais_youtube (
            id_canal INTEGER PRIMARY KEY AUTOINCREMENT,
            url_canal TEXT UNIQUE NOT NULL,
            titulo_canal TEXT NOT NULL,
            descricao_canal TEXT,
            foto_perfil TEXT,
            total_inscritos INTEGER DEFAULT 0,
            total_visualizacoes INTEGER DEFAULT 0,
            data_atualizacao DATETIME
        );

        CREATE TABLE IF NOT EXISTS videos_youtube (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            id_canal INTEGER NOT NULL,
            titulo_video TEXT,
            visualizacoes INTEGER DEFAULT 0,
            duracao TEXT,
            data_publicacao TEXT,
            data_criacao DATETIME,
            FOREIGN KEY (id_canal) REFERENCES canais_youtube(id_canal) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS conversas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            usuario_id INTEGER,
            titulo TEXT NOT NULL,
            criacao DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS mensagens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversa_id INTEGER,
            dados_conversa TEXT NOT NULL,
            tokens INTEGER,
            criacao DATETIME,
            FOREIGN KEY (conversa_id) REFERENCES conversas(id) ON DELETE CASCADE
        );

        -- Sessões do site: antes ficavam na memória e todo mundo era deslogado a cada reinício do servidor.
        CREATE TABLE IF NOT EXISTS sessoes (
            sid TEXT PRIMARY KEY,
            dados TEXT NOT NULL,
            expira INTEGER NOT NULL
        );

        -- Tokens de acesso do aplicativo mobile. Guarda só o hash (SHA-256), nunca o token em si.
        CREATE TABLE IF NOT EXISTS tokens_api (
            token_hash TEXT PRIMARY KEY,
            usuario_id INTEGER NOT NULL,
            criacao DATETIME DEFAULT CURRENT_TIMESTAMP,
            expira INTEGER NOT NULL,
            FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
        );
    `);

    for (const [tabela, coluna, tipo] of COLUNAS_NOVAS) {
        if (!(await colunaExiste(db, tabela, coluna))) {
            await db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${coluna} ${tipo}`);
        }
    }

    await db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_google_id ON usuarios(google_id) WHERE google_id IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_conversas_usuario ON conversas(usuario_id);
        CREATE INDEX IF NOT EXISTS idx_mensagens_conversa ON mensagens(conversa_id);
        CREATE INDEX IF NOT EXISTS idx_tokens_usuario ON tokens_api(usuario_id);
    `);

    return db;
}

function getDB() {
    if (!dbPromise) {
        dbPromise = abrirBanco().catch((err) => {
            dbPromise = null; // permite tentar de novo na próxima requisição
            throw err;
        });
    }
    return dbPromise;
}

/**
 * Emulador do pool do PostgreSQL (pg) para manter compatibilidade
 * com as chamadas pool.query() nas rotas existentes (auth.routes, etc.).
 *
 * Traduz do jeito PostgreSQL para o SQLite:
 *  - $1, $2... viram ? (na ordem em que aparecem, mesmo se repetidos ou fora de ordem)
 *  - NOW() vira CURRENT_TIMESTAMP (o SQLite não tem NOW())
 *  - INSERT/UPDATE/DELETE ... RETURNING devolvem as linhas em "rows", como no PostgreSQL
 */
const pool = {
    async query(sql, params = []) {
        const db = await getDB();

        const ordem = [];
        const formattedSql = sql
            .replace(/\$(\d+)/g, (_, n) => {
                ordem.push(params[Number(n) - 1]);
                return '?';
            })
            .replace(/\bNOW\(\)/gi, 'CURRENT_TIMESTAMP');

        const trimmedSql = formattedSql.trim().toUpperCase();
        const devolveLinhas = trimmedSql.startsWith('SELECT') || /\bRETURNING\b/.test(trimmedSql);

        if (devolveLinhas) {
            const rows = await db.all(formattedSql, ordem);
            return { rows, rowCount: rows.length };
        }

        const result = await db.run(formattedSql, ordem);
        return {
            rows: [],
            rowCount: result.changes,
            insertId: result.lastID
        };
    }
};

module.exports = pool;
