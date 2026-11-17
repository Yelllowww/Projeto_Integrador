import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { usePainel } from '@/context/PainelContext';
import { useAuth } from '@/context/AuthContext';
import { Alerta } from '@/components/ui';
import { confirmar, ModalTexto } from '@/components/Dialogos';
import { apagarConversa, listarConversas, renomearConversa } from '@/lib/db';
import { formatarDataHora } from '@/lib/formatacao';
import { cores, espaco, fontes, raio } from '@/lib/theme';
import type { ConversaResumo } from '@/lib/tipos';

// Histórico de conversas (novo no app), guardado no banco local do aparelho

export default function Historico() {
  const painel = usePainel();
  const { usuario } = useAuth();
  const usuarioId = usuario?.id ?? 0;
  const [conversas, setConversas] = useState<ConversaResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState('');
  const [renomeando, setRenomeando] = useState<ConversaResumo | null>(null);

  const carregar = useCallback(async () => {
    try {
      setConversas(await listarConversas(usuarioId));
      setErro('');
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, [usuarioId]);

  // Recarrega sempre que a tela volta a aparecer (ex.: depois de abrir uma conversa)
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  async function apagar(c: ConversaResumo) {
    if (!(await confirmar('Apagar conversa', `Apagar "${c.titulo}" e todas as mensagens dela?`, 'Apagar'))) return;
    try {
      await apagarConversa(c.id, usuarioId);
      setConversas((lista) => lista.filter((x) => x.id !== c.id));
      if (painel.conversaAtualId === c.id) painel.setConversaAtualId(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
  }

  async function salvarTitulo(titulo: string) {
    if (!renomeando) return;
    try {
      await renomearConversa(renomeando.id, usuarioId, titulo);
      setConversas((lista) => lista.map((x) => (x.id === renomeando.id ? { ...x, titulo } : x)));
      setRenomeando(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
      setRenomeando(null);
    }
  }

  if (carregando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={cores.primary} />
      </View>
    );
  }

  return (
    <>
      <FlatList
        data={conversas}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={[estilos.lista, conversas.length === 0 && estilos.listaVazia]}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={() => {
              setAtualizando(true);
              carregar();
            }}
            tintColor={cores.primary}
          />
        }
        ListHeaderComponent={erro ? <Alerta tipo="erro">{erro}</Alerta> : undefined}
        ListEmptyComponent={
          <View style={estilos.vazio}>
            <Text style={estilos.vazioTitulo}>Nenhuma conversa ainda</Text>
            <Text style={estilos.vazioTexto}>As perguntas que você fizer ao Assistente IA aparecem aqui.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={estilos.item}>
            <Pressable
              onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: String(item.id) } })}
              style={({ pressed }) => [estilos.itemCorpo, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityHint="Abre a conversa"
            >
              <Text style={estilos.itemTitulo} numberOfLines={2}>
                {item.titulo}
              </Text>
              <Text style={estilos.itemInfo}>
                {item.total_mensagens} {item.total_mensagens === 1 ? 'mensagem' : 'mensagens'} · {formatarDataHora(item.criacao)}
              </Text>
              {item.link_canal ? (
                <Text style={estilos.itemCanal} numberOfLines={1}>
                  {item.link_canal.replace('https://www.youtube.com/', '')}
                </Text>
              ) : null}
            </Pressable>
            <View style={estilos.acoes}>
              <Pressable onPress={() => setRenomeando(item)} style={estilos.acao} accessibilityRole="button">
                <Text style={estilos.acaoTexto}>Renomear</Text>
              </Pressable>
              <Pressable onPress={() => apagar(item)} style={estilos.acao} accessibilityRole="button">
                <Text style={[estilos.acaoTexto, { color: cores.danger }]}>Apagar</Text>
              </Pressable>
            </View>
          </View>
        )}
      />
      <ModalTexto
        visivel={!!renomeando}
        titulo="Renomear conversa"
        valorInicial={renomeando?.titulo ?? ''}
        onCancelar={() => setRenomeando(null)}
        onSalvar={salvarTitulo}
      />
    </>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  lista: { padding: espaco.md, gap: 10 },
  listaVazia: { flexGrow: 1, justifyContent: 'center' },
  vazio: { alignItems: 'center', padding: espaco.lg },
  vazioTitulo: { fontFamily: fontes.heading, fontSize: 18, color: cores.text, marginBottom: 6 },
  vazioTexto: { fontFamily: fontes.body, fontSize: 14, color: cores.textMuted, textAlign: 'center' },
  item: { borderWidth: 1, borderColor: cores.border, borderRadius: raio.lg, backgroundColor: '#fff', overflow: 'hidden' },
  itemCorpo: { padding: espaco.md },
  itemTitulo: { fontFamily: fontes.bodySemi, fontSize: 16, color: cores.text, marginBottom: 4 },
  itemInfo: { fontFamily: fontes.body, fontSize: 13, color: cores.textMuted },
  itemCanal: { fontFamily: fontes.body, fontSize: 13, color: cores.accent, marginTop: 2 },
  acoes: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: cores.border },
  acao: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  acaoTexto: { fontFamily: fontes.bodyMedium, fontSize: 14, color: cores.primary },
});
