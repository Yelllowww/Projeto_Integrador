import React, { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { usePainel } from '@/context/PainelContext';
import { Botao, CabecalhoCartao, Cartao, CampoTexto } from '@/components/ui';
import { Abas, CartaoCanal, DadosDemograficos, GradeMetricas, IconeChat, IconePlay, ListaVideos, Regioes, type IdAba } from '@/components/Painel';
import { GraficoCrescimento, GraficoHorarios, GraficoIdade } from '@/components/Graficos';
import { Chat } from '@/components/Chat';
import { confirmar } from '@/components/Dialogos';
import { analisarCanal } from '@/lib/servicos';
import { salvarAnalise } from '@/lib/db';
import { useChat } from '@/lib/useChat';
import { cores, espaco, fontes, raio } from '@/lib/theme';

// Painel principal (index.html + frontend/js/app.js)

export default function Dashboard() {
  const { usuario, sair } = useAuth();
  const painel = usePainel();

  const [url, setUrl] = useState('');
  const [analisando, setAnalisando] = useState(false);
  const [erroAnalise, setErroAnalise] = useState('');
  const [aba, setAba] = useState<IdAba>('overview');

  const scroll = useRef<ScrollViewInstance>(null);
  const posicaoAbas = useRef(0);
  const campoChat = useRef<TextInputInstance>(null);

  const { ocupado, enviar } = useChat({
    usuarioId: usuario?.id ?? 0,
    setMensagens: painel.setMensagens,
    conversaId: painel.conversaAtualId,
    setConversaId: painel.setConversaAtualId,
    link: painel.canalAtual?.url ?? null,
    tituloNovaConversa: painel.canalAtual ? 'Canal ' + painel.canalAtual.titulo : 'Conversa geral',
  });

  async function analisar() {
    const alvo = url.trim();
    if (!alvo || analisando) return;
    setAnalisando(true);
    setErroAnalise('');
    try {
      // A raspagem pelo Apify pode levar de alguns segundos a alguns minutos
      const data = await analisarCanal(alvo);
      // Guarda no banco do aparelho: é daí que a IA tira os dados do canal
      await salvarAnalise(data.url, data.channel, data.videos);
      painel.aplicarAnalise(data.url, data.channel, data.videos);
    } catch (err) {
      setErroAnalise('Não foi possível analisar o canal: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setAnalisando(false);
    }
  }

  // Botão "Perguntar à IA": abre a aba do assistente, rola até ela e foca o campo
  const perguntarIa = useCallback(() => {
    setAba('assistant');
    requestAnimationFrame(() => {
      scroll.current?.scrollTo({ y: Math.max(0, posicaoAbas.current - 8), animated: true });
      setTimeout(() => campoChat.current?.focus(), 350);
    });
  }, []);

  async function confirmarSaida() {
    if (await confirmar('Sair', 'Deseja sair da sua conta?', 'Sair')) await sair();
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['top']}>
      <View style={estilos.topo}>
        <View style={estilos.logo}>
          <View style={estilos.logoIcone}>
            <IconePlay cor="#fff" tamanho={16} />
          </View>
          <Text style={estilos.logoTexto} numberOfLines={1}>
            YouTube Analytics Pro
          </Text>
        </View>
        <Pressable onPress={() => router.push('/historico')} style={estilos.topoBotao} accessibilityRole="button">
          <Text style={estilos.topoBotaoTexto}>Histórico</Text>
        </Pressable>
        <Pressable onPress={confirmarSaida} style={estilos.topoBotao} accessibilityRole="button">
          <Text style={estilos.topoBotaoTexto}>Sair</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView style={estilos.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={estilos.conteudo}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {usuario?.nome ? <Text style={estilos.ola}>Olá, {usuario.nome.split(' ')[0]}!</Text> : null}

          <View style={estilos.busca}>
            <CampoTexto
              value={url}
              onChangeText={setUrl}
              placeholder="Cole a URL do canal do YouTube..."
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={analisar}
              editable={!analisando}
              accessibilityLabel="URL do canal do YouTube"
            />
            <View style={estilos.buscaBotoes}>
              <Botao titulo="Analisar" onPress={analisar} carregando={analisando} disabled={!url.trim()} style={estilos.flex} />
              <Botao titulo="Perguntar à IA" variante="secundario" icone={<IconeChat />} onPress={perguntarIa} style={estilos.flex} />
            </View>
            {analisando ? <Text style={estilos.dica}>Analisando o canal... isso pode levar até 3 minutos.</Text> : null}
            {erroAnalise ? <Text style={estilos.erro}>{erroAnalise}</Text> : null}
          </View>

          <CartaoCanal canal={painel.canal} />
          <GradeMetricas cartoes={painel.cartoes} />

          <View onLayout={(e) => (posicaoAbas.current = e.nativeEvent.layout.y)}>
            <Abas ativa={aba} onTrocar={setAba} />
          </View>

          {aba === 'overview' && (
            <>
              <Cartao>
                <CabecalhoCartao titulo="Crescimento Mensal" subtitulo="Visualizações e inscritos nos últimos 6 meses" />
                <GraficoCrescimento />
              </Cartao>
              <Cartao>
                <CabecalhoCartao titulo="Horários de Pico" subtitulo="Engajamento por horário do dia" />
                <GraficoHorarios />
              </Cartao>
            </>
          )}

          {aba === 'audience' && (
            <>
              <Cartao>
                <CabecalhoCartao titulo="Faixa Etária" subtitulo="Distribuição da audiência por idade" />
                <GraficoIdade />
              </Cartao>
              <DadosDemograficos />
            </>
          )}

          {aba === 'content' && <ListaVideos titulo={painel.tituloVideos} subtitulo={painel.subtituloVideos} videos={painel.videos} />}

          {aba === 'geography' && <Regioes />}

          {aba === 'assistant' && (
            <Cartao>
              <CabecalhoCartao titulo="Assistente IA" subtitulo="Tire dúvidas e peça ideias, com ou sem um canal analisado" />
              <Chat
                mensagens={painel.mensagens}
                ocupado={ocupado}
                onEnviar={enviar}
                altura={380}
                campoRef={campoChat}
                onFocarCampo={() => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 300)}
                textoVazio="Pergunte o que quiser: ideias de vídeos, títulos, estratégia de crescimento. Se você analisar um canal, as respostas passam a usar os dados dele."
              />
            </Cartao>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#fff' },
  flex: { flex: 1 },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: espaco.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: cores.border,
    backgroundColor: '#fff',
  },
  logo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoIcone: { width: 32, height: 32, borderRadius: raio.md, backgroundColor: cores.primary, alignItems: 'center', justifyContent: 'center' },
  logoTexto: { flexShrink: 1, fontFamily: fontes.headingBold, fontSize: 17, color: cores.text },
  topoBotao: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: raio.md },
  topoBotaoTexto: { fontFamily: fontes.bodyMedium, fontSize: 14, color: cores.textMuted },
  conteudo: { padding: espaco.md, paddingBottom: espaco.xl },
  ola: { fontFamily: fontes.bodyMedium, fontSize: 14, color: cores.textMuted, marginBottom: espaco.sm },
  busca: { gap: 10, marginBottom: espaco.md },
  buscaBotoes: { flexDirection: 'row', gap: 10 },
  dica: { fontFamily: fontes.body, fontSize: 13, color: cores.textMuted },
  erro: { fontFamily: fontes.body, fontSize: 13, color: cores.dangerText },
});
