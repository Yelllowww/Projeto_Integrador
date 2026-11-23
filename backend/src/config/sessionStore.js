const session = require('express-session');

const UM_DIA_MS = 24 * 60 * 60 * 1000;
const UMA_HORA_MS = 60 * 60 * 1000;

// Guarda as sessões do site na tabela "sessoes" do próprio vidwise.db.
// Antes o express-session usava a memória do processo (MemoryStore): todo mundo era
// deslogado a cada reinício do servidor, e o próprio express-session avisa que isso
// não serve fora de desenvolvimento.
class SqliteSessionStore extends session.Store {
    constructor(pool) {
        super();
        this.pool = pool;
        // Limpa sessões vencidas de hora em hora. unref(): não impede o processo de encerrar.
        this.limpeza = setInterval(() => this.limparVencidas().catch(() => {}), UMA_HORA_MS);
        this.limpeza.unref();
    }

    expiracao(sess) {
        const expires = sess && sess.cookie && sess.cookie.expires;
        return expires ? new Date(expires).getTime() : Date.now() + UM_DIA_MS;
    }

    get(sid, cb) {
        this.pool
            .query('SELECT dados, expira FROM sessoes WHERE sid = $1', [sid])
            .then(({ rows }) => {
                const linha = rows[0];
                if (!linha || linha.expira < Date.now()) return cb(null, null);
                cb(null, JSON.parse(linha.dados));
            })
            .catch(cb);
    }

    set(sid, sess, cb = () => {}) {
        this.pool
            .query(
                `INSERT INTO sessoes (sid, dados, expira) VALUES ($1, $2, $3)
                 ON CONFLICT(sid) DO UPDATE SET dados = excluded.dados, expira = excluded.expira`,
                [sid, JSON.stringify(sess), this.expiracao(sess)]
            )
            .then(() => cb(null))
            .catch(cb);
    }

    touch(sid, sess, cb = () => {}) {
        this.pool
            .query('UPDATE sessoes SET expira = $1 WHERE sid = $2', [this.expiracao(sess), sid])
            .then(() => cb(null))
            .catch(cb);
    }

    destroy(sid, cb = () => {}) {
        this.pool
            .query('DELETE FROM sessoes WHERE sid = $1', [sid])
            .then(() => cb(null))
            .catch(cb);
    }

    limparVencidas() {
        return this.pool.query('DELETE FROM sessoes WHERE expira < $1', [Date.now()]);
    }
}

module.exports = SqliteSessionStore;
