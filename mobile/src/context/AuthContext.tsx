import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { autenticarUsuario, buscarUsuario, criarUsuario, emailExiste, entrarComPerfilGoogle } from '@/lib/db';
import { apagarSessao, lerSessao, salvarSessao } from '@/lib/storage';
import { entrarNoGoogle, sairDoGoogle } from '@/lib/google';
import type { Usuario } from '@/lib/tipos';

// Login 100% local: as contas ficam no banco SQLite do aparelho.
// Mesmas regras de validação do backend (usuariosService.js).

export class ErroLogin extends Error {}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AuthValor {
  usuario: Usuario | null;
  logado: boolean;
  carregando: boolean;
  entrar: (email: string, senha: string) => Promise<void>;
  cadastrar: (nome: string, email: string, senha: string) => Promise<void>;
  entrarComGoogle: () => Promise<void>;
  sair: () => Promise<void>;
}

const AuthContext = createContext<AuthValor | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  // Ao abrir o app: recupera quem estava logado neste aparelho
  useEffect(() => {
    (async () => {
      try {
        const id = await lerSessao();
        if (id) {
          const u = await buscarUsuario(id);
          if (u) setUsuario(u);
          else await apagarSessao();
        }
      } finally {
        setCarregando(false);
      }
    })();
  }, []);

  const iniciar = useCallback(async (u: Usuario) => {
    await salvarSessao(u.id);
    setUsuario(u);
  }, []);

  const entrar = useCallback(
    async (email: string, senha: string) => {
      const u = await autenticarUsuario(email, senha);
      if (!u) throw new ErroLogin('E-mail ou senha incorretos.');
      await iniciar(u);
    },
    [iniciar]
  );

  const cadastrar = useCallback(
    async (nome: string, email: string, senha: string) => {
      if (!nome.trim() || nome.trim().length > 100) throw new ErroLogin('Informe seu nome (até 100 caracteres).');
      if (!EMAIL_REGEX.test(email.trim())) throw new ErroLogin('Informe um e-mail válido.');
      if (senha.length < 6 || senha.length > 72) throw new ErroLogin('A senha precisa ter entre 6 e 72 caracteres.');
      if (await emailExiste(email)) throw new ErroLogin('Este e-mail já está cadastrado neste aparelho. Faça login.');
      await iniciar(await criarUsuario(nome, email, senha));
    },
    [iniciar]
  );

  const entrarComGoogle = useCallback(async () => {
    const perfil = await entrarNoGoogle();
    await iniciar(await entrarComPerfilGoogle(perfil));
  }, [iniciar]);

  const sair = useCallback(async () => {
    await sairDoGoogle();
    await apagarSessao();
    setUsuario(null);
  }, []);

  const valor = useMemo<AuthValor>(
    () => ({ usuario, logado: !!usuario, carregando, entrar, cadastrar, entrarComGoogle, sair }),
    [usuario, carregando, entrar, cadastrar, entrarComGoogle, sair]
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValor {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}
