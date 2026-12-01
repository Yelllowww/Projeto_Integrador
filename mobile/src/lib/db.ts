import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import type { CanalInfo, ConversaResumo, Video } from './tipos';

// Banco local do app (SQLite no próprio celular). Substitui o vidwise.db do backend:
// mesmas tabelas, e cada conta só existe no aparelho em que foi criada.

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function banco(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('vidwise.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS usuarios (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          senha_hash TEXT,
          senha_salt TEXT,
          google_id TEXT UNIQUE,
          foto TEXT,
          criacao TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS canais_youtube (
          id_canal INTEGER PRIMARY KEY AUTOINCREMENT,
          url_canal TEXT UNIQUE NOT NULL,
          titulo_canal TEXT NOT NULL,
          descricao_canal TEXT,
          foto_perfil TEXT,
          total_inscritos INTEGER DEFAULT 0,
          total_visualizacoes INTEGER DEFAULT 0,
          data_atualizacao TEXT
        );

        CREATE TABLE IF NOT EXISTS videos_youtube (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          id_canal INTEGER NOT NULL,
          titulo_video TEXT,
          visualizacoes INTEGER DEFAULT 0,
          duracao TEXT,
          data_publicacao TEXT,
          FOREIGN KEY (id_canal) REFERENCES canais_youtube(id_canal) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS conversas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          usuario_id INTEGER NOT NULL,
          titulo TEXT NOT NULL,
          link_canal TEXT,
          dify_conversation_id TEXT,
          criacao TEXT NOT NULL,
          FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS mensagens (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          conversa_id INTEGER NOT NULL,
          pergunta TEXT NOT NULL,
          resposta TEXT NOT NULL,
          criacao TEXT NOT NULL,
          FOREIGN KEY (conversa_id) REFERENCES conversas(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_conversas_usuario ON conversas(usuario_id);
        CREATE INDEX IF NOT EXISTS idx_mensagens_conversa ON mensagens(conversa_id);
        CREATE INDEX IF NOT EXISTS idx_videos_canal ON videos_youtube(id_canal);
      `);
      return db;
    })().catch((err) => {
      dbPromise = null; // permite tentar de novo
      throw err;
    });
  }
  return dbPromise;
}

const agora = () => new Date().toISOString();

// ---------------------------------------------------------------------
// Usuários
// ---------------------------------------------------------------------
export interface UsuarioLocal {
  id: number;
  nome: string;
  email: string;
  foto: string | null;
}

interface LinhaUsuario extends UsuarioLocal {
  senha_hash: string | null;
  senha_salt: string | null;
  google_id: string | null;
}

const publico = (u: LinhaUsuario): UsuarioLocal => ({ id: u.id, nome: u.nome, email: u.email, foto: u.foto });

// Hash da senha: SHA-256 com "sal" aleatório, repetido várias vezes para
// dificultar tentativas em massa caso alguém copie o banco do aparelho.
const ITERACOES = 1000;

async function gerarHash(senha: string, salt: string): Promise<string> {
  let h = salt + ':' + senha;
  for (let i = 0; i < ITERACOES; i++) {
    h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, salt + h);
  }
  return h;
}

function novoSalt(): string {
  return Array.from(Crypto.getRandomBytes(16), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function buscarUsuario(id: number): Promise<UsuarioLocal | null> {
  const db = await banco();
  const u = await db.getFirstAsync<LinhaUsuario>('SELECT * FROM usuarios WHERE id = ?', id);
  return u ? publico(u) : null;
}

export async function emailExiste(email: string): Promise<boolean> {
  const db = await banco();
  return !!(await db.getFirstAsync('SELECT id FROM usuarios WHERE email = ?', email.trim()));
}

export async function criarUsuario(nome: string, email: string, senha: string): Promise<UsuarioLocal> {
  const db = await banco();
  const salt = novoSalt();
  const hash = await gerarHash(senha, salt);
  const r = await db.runAsync(
    'INSERT INTO usuarios (nome, email, senha_hash, senha_salt, criacao) VALUES (?, ?, ?, ?, ?)',
    nome.trim(),
    email.trim().toLowerCase(),
    hash,
    salt,
    agora()
  );
  return { id: r.lastInsertRowId, nome: nome.trim(), email: email.trim().toLowerCase(), foto: null };
}

// Devolve o usuário se e-mail e senha conferem; null caso contrário
export async function autenticarUsuario(email: string, senha: string): Promise<UsuarioLocal | null> {
  const db = await banco();
  const u = await db.getFirstAsync<LinhaUsuario>('SELECT * FROM usuarios WHERE email = ?', email.trim());
  if (!u || !u.senha_hash || !u.senha_salt) return null; // conta criada só pelo Google não tem senha
  return (await gerarHash(senha, u.senha_salt)) === u.senha_hash ? publico(u) : null;
}

// Conta do Google: 1) já ligada a esse Google; 2) mesmo e-mail (liga); 3) cria uma nova
export async function entrarComPerfilGoogle(perfil: { id: string; email: string; nome: string; foto: string | null }) {
  const db = await banco();
  const ligado = await db.getFirstAsync<LinhaUsuario>('SELECT * FROM usuarios WHERE google_id = ?', perfil.id);
  if (ligado) {
    await db.runAsync('UPDATE usuarios SET foto = ? WHERE id = ?', perfil.foto, ligado.id);
    return publico({ ...ligado, foto: perfil.foto });
  }
  const porEmail = await db.getFirstAsync<LinhaUsuario>('SELECT * FROM usuarios WHERE email = ?', perfil.email);
  if (porEmail) {
    await db.runAsync('UPDATE usuarios SET google_id = ?, foto = ? WHERE id = ?', perfil.id, perfil.foto, porEmail.id);
    return publico({ ...porEmail, foto: perfil.foto });
  }
  const nome = perfil.nome.trim() || perfil.email.split('@')[0];
  const r = await db.runAsync(
    'INSERT INTO usuarios (nome, email, google_id, foto, criacao) VALUES (?, ?, ?, ?, ?)',
    nome,
    perfil.email.toLowerCase(),
    perfil.id,
    perfil.foto,
    agora()
  );
  return { id: r.lastInsertRowId, nome, email: perfil.email.toLowerCase(), foto: perfil.foto };
}

// ---------------------------------------------------------------------
// Canais analisados
// ---------------------------------------------------------------------
// Uma análise salva de cada vez: o withTransactionAsync do expo-sqlite faz BEGIN/COMMIT na
// mesma conexão, então duas ao mesmo tempo davam "cannot start a transaction within a
// transaction" — e o ROLLBACK da segunda desfazia a primeira.
let filaAnalises: Promise<unknown> = Promise.resolve();

export function salvarAnalise(url: string, canal: CanalInfo, videos: Video[]): Promise<void> {
  const tarefa = filaAnalises.then(() => gravarAnalise(url, canal, videos));
  filaAnalises = tarefa.catch(() => {});
  return tarefa;
}

async function gravarAnalise(url: string, canal: CanalInfo, videos: Video[]) {
  const db = await banco();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO canais_youtube (url_canal, titulo_canal, descricao_canal, foto_perfil, total_inscritos, total_visualizacoes, data_atualizacao)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(url_canal) DO UPDATE SET
         titulo_canal = excluded.titulo_canal, descricao_canal = excluded.descricao_canal, foto_perfil = excluded.foto_perfil,
         total_inscritos = excluded.total_inscritos, total_visualizacoes = excluded.total_visualizacoes,
         data_atualizacao = excluded.data_atualizacao`,
      url,
      canal.title,
      canal.description,
      canal.avatarUrl,
      Number(canal.subscribers) || 0,
      Number(canal.channelTotalViews) || 0,
      agora()
    );
    const linha = await db.getFirstAsync<{ id_canal: number }>('SELECT id_canal FROM canais_youtube WHERE url_canal = ?', url);
    if (!linha) return;
    await db.runAsync('DELETE FROM videos_youtube WHERE id_canal = ?', linha.id_canal);
    for (const v of videos) {
      await db.runAsync(
        'INSERT INTO videos_youtube (id_canal, titulo_video, visualizacoes, duracao, data_publicacao) VALUES (?, ?, ?, ?, ?)',
        linha.id_canal,
        v.title,
        Number(v.viewCount) || 0,
        String(v.duration ?? '-'),
        String(v.date ?? '-')
      );
    }
  });
}

// Análise já salva no aparelho (para reabrir o painel sem chamar o Apify de novo)
export async function carregarAnalise(url: string): Promise<{ channel: CanalInfo; videos: Video[] } | null> {
  const db = await banco();
  const c = await db.getFirstAsync<{
    id_canal: number;
    titulo_canal: string;
    descricao_canal: string | null;
    foto_perfil: string | null;
    total_inscritos: number | null;
    total_visualizacoes: number | null;
  }>('SELECT * FROM canais_youtube WHERE url_canal = ?', url);
  if (!c) return null;
  const vs = await db.getAllAsync<{ titulo_video: string | null; visualizacoes: number | null; duracao: string | null; data_publicacao: string | null }>(
    'SELECT titulo_video, visualizacoes, duracao, data_publicacao FROM videos_youtube WHERE id_canal = ? ORDER BY id ASC',
    c.id_canal
  );
  return {
    channel: {
      title: c.titulo_canal,
      description: c.descricao_canal || '',
      avatarUrl: c.foto_perfil || '',
      subscribers: c.total_inscritos || 0,
      channelTotalViews: c.total_visualizacoes || 0,
    },
    videos: vs.map((v) => ({ title: v.titulo_video || 'Sem título', viewCount: v.visualizacoes || 0, duration: v.duracao || '-', date: v.data_publicacao || '-' })),
  };
}

// Contexto que a IA recebe sobre o canal (mesma consulta do backend: até 15 linhas)
export async function dadosCanalParaIa(url: string): Promise<string> {
  const db = await banco();
  const linhas = await db.getAllAsync(
    `SELECT c.titulo_canal, c.total_inscritos, c.total_visualizacoes AS views_totais,
            v.titulo_video, v.visualizacoes AS views_video, v.duracao
     FROM canais_youtube c
     LEFT JOIN videos_youtube v ON c.id_canal = v.id_canal
     WHERE c.url_canal = ?
     LIMIT 15`,
    url
  );
  return linhas.length ? JSON.stringify(linhas) : 'Nenhum dado encontrado no banco.';
}

// ---------------------------------------------------------------------
// Conversas (histórico do assistente)
// ---------------------------------------------------------------------
export async function listarConversas(usuarioId: number): Promise<ConversaResumo[]> {
  const db = await banco();
  return db.getAllAsync<ConversaResumo>(
    `SELECT c.id, c.titulo, c.criacao, c.link_canal,
            (SELECT COUNT(*) FROM mensagens m WHERE m.conversa_id = c.id) AS total_mensagens
     FROM conversas c WHERE c.usuario_id = ?
     ORDER BY c.criacao DESC, c.id DESC`,
    usuarioId
  );
}

export async function criarConversa(usuarioId: number, titulo: string, link: string | null, difyId: string | null) {
  const db = await banco();
  const r = await db.runAsync(
    'INSERT INTO conversas (usuario_id, titulo, link_canal, dify_conversation_id, criacao) VALUES (?, ?, ?, ?, ?)',
    usuarioId,
    titulo.trim().slice(0, 100) || 'Conversa',
    link,
    difyId,
    agora()
  );
  return r.lastInsertRowId;
}

export async function obterConversa(id: number, usuarioId: number) {
  const db = await banco();
  const conversa = await db.getFirstAsync<{ id: number; titulo: string; link_canal: string | null; dify_conversation_id: string | null }>(
    'SELECT id, titulo, link_canal, dify_conversation_id FROM conversas WHERE id = ? AND usuario_id = ?',
    id,
    usuarioId
  );
  if (!conversa) return null;
  const mensagens = await db.getAllAsync<{ id: number; pergunta: string; resposta: string }>(
    'SELECT id, pergunta, resposta FROM mensagens WHERE conversa_id = ? ORDER BY id ASC',
    id
  );
  return { conversa, mensagens };
}

export async function difyIdDaConversa(id: number): Promise<string | null> {
  const db = await banco();
  const r = await db.getFirstAsync<{ dify_conversation_id: string | null }>('SELECT dify_conversation_id FROM conversas WHERE id = ?', id);
  return r?.dify_conversation_id ?? null;
}

export async function definirDifyId(id: number, difyId: string) {
  const db = await banco();
  await db.runAsync('UPDATE conversas SET dify_conversation_id = ? WHERE id = ?', difyId, id);
}

export async function salvarMensagem(conversaId: number, pergunta: string, resposta: string) {
  const db = await banco();
  await db.runAsync('INSERT INTO mensagens (conversa_id, pergunta, resposta, criacao) VALUES (?, ?, ?, ?)', conversaId, pergunta, resposta, agora());
}

export async function renomearConversa(id: number, usuarioId: number, titulo: string) {
  const db = await banco();
  await db.runAsync('UPDATE conversas SET titulo = ? WHERE id = ? AND usuario_id = ?', titulo.trim().slice(0, 100), id, usuarioId);
}

export async function apagarConversa(id: number, usuarioId: number) {
  const db = await banco();
  await db.runAsync('DELETE FROM conversas WHERE id = ? AND usuario_id = ?', id, usuarioId);
}
