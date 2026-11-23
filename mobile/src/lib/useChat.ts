import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { novoId, removerEmojis } from './formatacao';
import { perguntarIa } from './servicos';
import { criarConversa, dadosCanalParaIa, definirDifyId, difyIdDaConversa, salvarMensagem } from './db';
import type { MensagemChat } from './tipos';

// Lógica do chat com a IA — a mesma do site (frontend/js/app.js, initializeChat):
// 1. mostra a pergunta e "Pensando...";
// 2. pergunta ao Dify (com os dados do canal, se houver; a partir da 2ª pergunta,
//    na mesma conversa do Dify, para a IA lembrar do que já foi dito);
// 3. troca "Pensando..." pela resposta (sem emojis) ou pelo erro;
// 4. guarda a troca no histórico local (cria a conversa na primeira resposta).

interface OpcoesChat {
  usuarioId: number;
  setMensagens: Dispatch<SetStateAction<MensagemChat[]>>;
  conversaId: number | null;
  setConversaId: (id: number) => void;
  link: string | null;
  tituloNovaConversa: string;
}

export function useChat({ usuarioId, setMensagens, conversaId, setConversaId, link, tituloNovaConversa }: OpcoesChat) {
  const [ocupado, setOcupado] = useState(false);
  // ref: evita usar um conversaId antigo se duas perguntas saírem em sequência rápida
  const conversaRef = useRef<number | null>(conversaId);
  conversaRef.current = conversaId;

  const adicionar = useCallback(
    (tipo: MensagemChat['tipo'], texto: string) => {
      const msg: MensagemChat = { id: novoId(), tipo, texto };
      setMensagens((m) => [...m, msg]);
      return msg.id;
    },
    [setMensagens]
  );

  const atualizar = useCallback(
    (id: string, tipo: MensagemChat['tipo'], texto: string) => {
      setMensagens((m) => m.map((x) => (x.id === id ? { ...x, tipo, texto } : x)));
    },
    [setMensagens]
  );

  const enviar = useCallback(
    async (texto: string) => {
      const pergunta = texto.trim();
      if (!pergunta || ocupado) return;

      adicionar('user', pergunta);
      const aguardando = adicionar('bot', 'Pensando...');
      setOcupado(true);

      let resposta: string | null = null;
      let difyId: string | null = null;
      const difyAnterior = conversaRef.current ? await difyIdDaConversa(conversaRef.current).catch(() => null) : null;
      try {
        const r = await perguntarIa({
          pergunta,
          usuarioId,
          link,
          dadosCanal: link ? await dadosCanalParaIa(link) : undefined,
          conversationId: difyAnterior,
        });
        resposta = removerEmojis(r.texto);
        difyId = r.conversationId;
        atualizar(aguardando, 'bot', resposta || 'A IA não retornou nenhuma resposta. Tente reformular a pergunta.');
      } catch (err) {
        atualizar(aguardando, 'erro', err instanceof Error ? err.message : String(err));
      }

      if (resposta) {
        try {
          let id = conversaRef.current;
          if (!id) {
            id = await criarConversa(usuarioId, tituloNovaConversa, link, difyId);
            conversaRef.current = id;
            setConversaId(id);
          } else if (difyId && difyId !== difyAnterior) {
            await definirDifyId(id, difyId);
          }
          await salvarMensagem(id, pergunta, resposta);
        } catch {
          adicionar('aviso', 'Não foi possível salvar esta mensagem no histórico.');
        }
      }
      setOcupado(false);
    },
    [adicionar, atualizar, link, ocupado, setConversaId, tituloNovaConversa, usuarioId]
  );

  return { ocupado, enviar };
}
