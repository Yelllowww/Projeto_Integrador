import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Botao } from '@/components/ui';
import { recursos } from '@/lib/conteudoBoasVindas';
import { cores, espaco, fontes, raio, sombra } from '@/lib/theme';

// Landing page (homepage.html) adaptada para o celular.

const logo = require('../../assets/images/logo.jpg');
const demonstracao = require('../../assets/images/demonstracao.png');

function abrirAuth(modo: 'login' | 'signup') {
  router.push({ pathname: '/auth', params: { modo } });
}

function IconeRaio() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2}>
      <Path d="M13 10V3L4 14h7v7l9-11h-7z" />
    </Svg>
  );
}

export default function BoasVindas() {
  const { width } = useWindowDimensions();
  const larguraPreview = Math.min(width - espaco.lg * 2, 900);

  return (
    <SafeAreaView style={estilos.tela} edges={['top']}>
      <View style={estilos.navbar}>
        <View style={estilos.navLogo}>
          <Image source={logo} style={estilos.logoImg} accessibilityLabel="VidWise" />
          <Text style={estilos.logoTexto}>VidWise</Text>
        </View>
        <Botao titulo="Entrar" variante="fantasma" onPress={() => abrirAuth('login')} style={estilos.navBotao} />
      </View>

      <ScrollView contentContainerStyle={estilos.conteudo}>
        <View style={estilos.hero}>
          <View style={estilos.heroBadge}>
            <Text style={estilos.heroBadgeTexto}>Novo: Análise por IA disponível</Text>
          </View>
          <Text style={estilos.heroTitulo} accessibilityRole="header">
            Desbloqueie o poder dos{' '}
            <Text style={estilos.heroDestaque}>dados do seu canal</Text>
          </Text>
          <Text style={estilos.heroDescricao}>
            Análises inteligentes, métricas detalhadas e insights acionáveis para fazer seu canal no YouTube crescer de forma estratégica.
          </Text>
          <Botao titulo="Analisar meu canal" icone={<IconeRaio />} onPress={() => abrirAuth('signup')} style={estilos.heroBotao} />
          <Botao titulo="Começar grátis" variante="secundario" onPress={() => abrirAuth('signup')} style={estilos.heroBotao} />
        </View>

        <View style={estilos.secao}>
          <Text style={estilos.secaoRotulo}>RECURSOS</Text>
          <Text style={estilos.secaoTitulo}>Tudo que você precisa para crescer</Text>
          <Text style={estilos.secaoDescricao}>Ferramentas poderosas para entender sua audiência e otimizar seu conteúdo.</Text>
          {recursos.map((r) => (
            <View key={r.titulo} style={estilos.recurso}>
              <Text style={estilos.recursoTitulo}>{r.titulo}</Text>
              <Text style={estilos.recursoTexto}>{r.texto}</Text>
            </View>
          ))}
        </View>

        <View style={estilos.secao}>
          <Text style={estilos.secaoRotulo}>DEMONSTRAÇÃO</Text>
          <Text style={estilos.secaoTitulo}>Veja o VidWise em ação</Text>
          <Text style={estilos.secaoDescricao}>Interface limpa e intuitiva para você focar no que importa.</Text>
          <View style={estilos.janela}>
            <View style={estilos.janelaTopo}>
              <View style={estilos.pontos}>
                {['#ef4444', '#f59e0b', '#22c55e'].map((c) => (
                  <View key={c} style={[estilos.ponto, { backgroundColor: c }]} />
                ))}
              </View>
              <Text style={estilos.janelaUrl}>vidwise.app/dashboard</Text>
            </View>
            <Image
              source={demonstracao}
              style={{ width: larguraPreview - 2, height: ((larguraPreview - 2) * 681) / 1916 }}
              resizeMode="contain"
              accessibilityLabel="Prévia do Dashboard"
            />
          </View>
        </View>

        <View style={estilos.cta}>
          <Text style={estilos.ctaTitulo}>Pronto para crescer seu canal?</Text>
          <Text style={estilos.ctaTexto}>Junte-se a milhares de criadores que usam VidWise para tomar decisões baseadas em dados.</Text>
          <Botao titulo="Começar agora — é grátis" onPress={() => abrirAuth('signup')} />
        </View>

        <View style={estilos.rodape}>
          <View style={estilos.navLogo}>
            <Image source={logo} style={estilos.logoImg} />
            <Text style={estilos.logoTexto}>VidWise</Text>
          </View>
          <Text style={estilos.copy}>© 2026 VidWise. Todos os direitos reservados.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#fff' },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: espaco.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: cores.border,
  },
  navLogo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoImg: { width: 36, height: 36, borderRadius: raio.md },
  logoTexto: { fontFamily: fontes.headingBold, fontSize: 20, color: cores.text },
  navBotao: { minHeight: 40, paddingHorizontal: 12 },
  conteudo: { paddingBottom: espaco.xl },

  hero: { paddingHorizontal: espaco.lg, paddingTop: 48, paddingBottom: 40, alignItems: 'center', backgroundColor: cores.surface },
  heroBadge: {
    borderWidth: 1,
    borderColor: cores.border,
    backgroundColor: '#fff',
    borderRadius: raio.full,
    paddingVertical: 6,
    paddingHorizontal: 14,
    marginBottom: espaco.lg,
  },
  heroBadgeTexto: { fontFamily: fontes.bodyMedium, fontSize: 13, color: cores.primary },
  heroTitulo: { fontFamily: fontes.headingBold, fontSize: 34, lineHeight: 40, color: cores.text, textAlign: 'center' },
  heroDestaque: { color: cores.accent },
  heroDescricao: {
    fontFamily: fontes.body,
    fontSize: 16,
    lineHeight: 24,
    color: cores.textMuted,
    textAlign: 'center',
    marginTop: espaco.md,
    marginBottom: espaco.lg,
  },
  heroBotao: { alignSelf: 'stretch', marginTop: 10 },

  secao: { paddingHorizontal: espaco.lg, paddingTop: 48 },
  secaoRotulo: { fontFamily: fontes.bodySemi, fontSize: 12, letterSpacing: 1.5, color: cores.accent, textAlign: 'center' },
  secaoTitulo: { fontFamily: fontes.headingBold, fontSize: 26, color: cores.text, textAlign: 'center', marginTop: 8 },
  secaoDescricao: { fontFamily: fontes.body, fontSize: 15, color: cores.textMuted, textAlign: 'center', marginTop: 8, marginBottom: espaco.lg },
  recurso: {
    borderWidth: 1,
    borderColor: cores.border,
    borderRadius: raio.xl,
    padding: espaco.lg,
    marginBottom: 12,
    backgroundColor: '#fff',
    ...sombra,
  },
  recursoTitulo: { fontFamily: fontes.heading, fontSize: 18, color: cores.text, marginBottom: 6 },
  recursoTexto: { fontFamily: fontes.body, fontSize: 14, lineHeight: 21, color: cores.textMuted },

  janela: { borderWidth: 1, borderColor: cores.border, borderRadius: raio.lg, overflow: 'hidden', backgroundColor: '#fff', ...sombra },
  janelaTopo: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, backgroundColor: cores.surface2 },
  pontos: { flexDirection: 'row', gap: 6 },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  janelaUrl: { fontFamily: fontes.body, fontSize: 12, color: cores.textMuted },

  cta: {
    margin: espaco.lg,
    marginTop: 48,
    padding: espaco.lg,
    borderRadius: raio.xl,
    backgroundColor: cores.primaryHover,
    gap: espaco.md,
  },
  ctaTitulo: { fontFamily: fontes.headingBold, fontSize: 24, color: '#fff', textAlign: 'center' },
  ctaTexto: { fontFamily: fontes.body, fontSize: 15, lineHeight: 22, color: '#d1d5db', textAlign: 'center' },

  rodape: { alignItems: 'center', gap: 10, paddingTop: espaco.lg, borderTopWidth: 1, borderTopColor: cores.border, marginHorizontal: espaco.lg },
  copy: { fontFamily: fontes.body, fontSize: 12, color: cores.textMuted },
});
