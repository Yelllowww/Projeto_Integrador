import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePainel } from '@/context/PainelContext';
import { useAuth } from '@/context/AuthContext';
import { Chat } from '@/components/Chat';
import { Alerta, Botao } from '@/components/ui';
import { confirmar, ModalTexto } from '@/components/Dialogos';
import { apagarConversa, obterConversa, renomearConversa } from '@/lib/db';
import { novoId } from '@/lib/formatacao';
import { useChat } from '@/lib/useChat';
import { cores, espaco, fontes } from '@/lib/theme';
import type { MensagemChat } from '@/lib/tipos';

// Abre uma conversa do histórico (banco local) e permite continuá-la.
// Ao continuar, usa a mesma conversa do Dify (a IA lembra do que já foi dito).

export default function Conversa() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversaId = Number(id);
  const painel = usePainel();
  const { usuario } = useAuth();
  const usuarioId = usuario?.id ?? 0;

  const [titulo, setTitulo] = useState('Conversa');
  const [link, setLink] = useState<string | null>(null);
  const [mensagens, setMensagens] = useState<MensagemChat[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [renomeando, setRenomeando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const r = await obterConversa(conversaId, usuarioId);
      if (!r) throw new Error('Conversa não encontrada.');
      setTitulo(r.conversa.titulo);
      setLink(r.conversa.link_canal);
      const lista: MensagemChat[] = [];
      if (r.conversa.link_canal) {
        lista.push({
          id: novoId(),
          tipo: 'aviso',
          texto: 'Conversa sobre ' + r.conversa.link_canal.replace('https://www.youtube.com/', '') + '. As respostas usam os dados desse canal.',
        });
      }
      r.mensagens.forEach((m) => {
        lista.push({ id: novoId(), tipo: 'user', texto: m.pergunta });
        lista.push({ id: novoId(), tipo: 'bot', texto: m.resposta });
      });
      setMensagens(lista);
      setErro('');
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setCarregando(false);
    }
  }, [conversaId, usuarioId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const { ocupado, enviar } = useChat({
    usuarioId,
    setMensagens,
    conversaId,
    setConversaId: () => {},
    link,
    tituloNovaConversa: titulo,
  });

  async function apagar() {
    if (!(await confirmar('Apagar conversa', `Apagar "${titulo}" e todas as mensagens dela?`, 'Apagar'))) return;
    try {
      await apagarConversa(conversaId, usuarioId);
      if (painel.conversaAtualId === conversaId) painel.setConversaAtualId(null);
      router.back();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
  }

  async function salvarTitulo(novo: string) {
    try {
      await renomearConversa(conversaId, usuarioId, novo);
      setTitulo(novo);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setRenomeando(false);
    }
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: titulo,
          headerRight: () => (
            <View style={estilos.acoes}>
              <Pressable onPress={() => setRenomeando(true)} hitSlop={8} accessibilityRole="button">
                <Text style={estilos.acao}>Renomear</Text>
              </Pressable>
              <Pressable onPress={apagar} hitSlop={8} accessibilityRole="button">
                <Text style={[estilos.acao, { color: cores.danger }]}>Apagar</Text>
              </Pressable>
            </View>
          ),
        }}
      />
      {carregando ? (
        <View style={estilos.centro}>
          <ActivityIndicator size="large" color={cores.primary} />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={estilos.corpo}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
        >
          {erro ? (
            <View>
              <Alerta tipo="erro">{erro}</Alerta>
              {mensagens.length === 0 ? <Botao titulo="Tentar de novo" variante="secundario" onPress={carregar} /> : null}
            </View>
          ) : null}
          <Chat mensagens={mensagens} ocupado={ocupado} onEnviar={enviar} textoVazio="Esta conversa ainda não tem mensagens." />
        </KeyboardAvoidingView>
      )}
      <ModalTexto
        visivel={renomeando}
        titulo="Renomear conversa"
        valorInicial={titulo}
        onCancelar={() => setRenomeando(false)}
        onSalvar={salvarTitulo}
      />
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#fff' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  corpo: { flex: 1, padding: espaco.md },
  acoes: { flexDirection: 'row', gap: 16, paddingRight: 4 },
  acao: { fontFamily: fontes.bodyMedium, fontSize: 15, color: cores.primary },
});
