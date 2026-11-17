import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BarraProgresso, CabecalhoCartao, Cartao } from './ui';
import { generoData, insights, regioes } from '@/lib/dadosExemplo';
import { cores, espaco, fontes, raio } from '@/lib/theme';
import type { Cartao as CartaoDados, CanalExibido, VideoExibido } from '@/context/PainelContext';

// Blocos do painel (index.html): cabeçalho do canal, cartões de métrica,
// abas, dados demográficos, lista de vídeos e regiões.

export function IconePlay({ tamanho = 16, cor = cores.text }: { tamanho?: number; cor?: string }) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill={cor}>
      <Path d="M8 5v14l11-7z" />
    </Svg>
  );
}

export function IconeChat({ tamanho = 18, cor = cores.primary }: { tamanho?: number; cor?: string }) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </Svg>
  );
}

// Avatar sem foto: duas primeiras letras maiúsculas do nome ("TechCreator BR" -> "TC", como no site)
function iniciais(nome: string) {
  const maiusculas = nome.match(/[A-ZÀ-ÖØ-Þ]/g) || [];
  if (maiusculas.length >= 2) return maiusculas.slice(0, 2).join('');
  return nome.replace(/\s+/g, '').slice(0, 2).toUpperCase() || 'TC';
}

export function CartaoCanal({ canal }: { canal: CanalExibido }) {
  const [falhou, setFalhou] = useState(false);
  const temFoto = !!canal.avatarUrl && !falhou;
  return (
    <Cartao>
      <View style={estilos.canalTopo}>
        <View style={estilos.avatar}>
          {temFoto ? (
            <Image source={{ uri: canal.avatarUrl }} style={estilos.avatarImg} onError={() => setFalhou(true)} accessibilityLabel="Foto do canal" />
          ) : (
            <Text style={estilos.avatarTexto}>{iniciais(canal.titulo)}</Text>
          )}
        </View>
        <View style={estilos.flex}>
          <Text style={estilos.canalNome} numberOfLines={2}>
            {canal.titulo}
          </Text>
          <View style={estilos.badge}>
            <Text style={estilos.badgeTexto}>Ativo</Text>
          </View>
        </View>
      </View>
      <Text style={estilos.canalDescricao} numberOfLines={4}>
        {canal.descricao}
      </Text>
      <View style={estilos.canalStats}>
        {canal.stats.map((s) => (
          <Text key={s} style={estilos.canalStat}>
            {s}
          </Text>
        ))}
      </View>
    </Cartao>
  );
}

export function GradeMetricas({ cartoes }: { cartoes: CartaoDados[] }) {
  return (
    <View style={estilos.grade}>
      {cartoes.map((c) => (
        <Cartao key={c.titulo} style={estilos.metrica}>
          <Text style={estilos.metricaTitulo}>{c.titulo}</Text>
          <Text style={estilos.metricaValor} adjustsFontSizeToFit numberOfLines={1}>
            {c.valor}
          </Text>
          {c.variacao ? <Text style={estilos.metricaVariacao}>{c.variacao}</Text> : null}
        </Cartao>
      ))}
    </View>
  );
}

export const ABAS = [
  { id: 'overview', titulo: 'Visão Geral' },
  { id: 'audience', titulo: 'Audiência' },
  { id: 'content', titulo: 'Conteúdo' },
  { id: 'geography', titulo: 'Geografia' },
  { id: 'assistant', titulo: 'Assistente IA' },
] as const;

export type IdAba = (typeof ABAS)[number]['id'];

export function Abas({ ativa, onTrocar }: { ativa: IdAba; onTrocar: (id: IdAba) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.abas} accessibilityRole="tablist">
      {ABAS.map((a) => {
        const sel = a.id === ativa;
        return (
          <Pressable
            key={a.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            onPress={() => onTrocar(a.id)}
            style={[estilos.aba, sel && estilos.abaAtiva]}
          >
            <Text style={[estilos.abaTexto, sel && estilos.abaTextoAtiva]}>{a.titulo}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function DadosDemograficos() {
  return (
    <Cartao>
      <CabecalhoCartao titulo="Dados Demográficos" subtitulo="Informações detalhadas da audiência" />
      {generoData.map((g) => (
        <View key={g.label} style={estilos.demoItem}>
          <View style={estilos.linhaRotulo}>
            <Text style={estilos.rotulo}>{g.label}</Text>
            <Text style={estilos.rotulo}>{g.value}%</Text>
          </View>
          <BarraProgresso valor={g.value} />
        </View>
      ))}
      <View style={estilos.insights}>
        {insights.map((i) => (
          <Text key={i} style={estilos.insight}>
            {i}
          </Text>
        ))}
      </View>
    </Cartao>
  );
}

export function ListaVideos({ titulo, subtitulo, videos }: { titulo: string; subtitulo: string; videos: VideoExibido[] }) {
  return (
    <Cartao>
      <CabecalhoCartao titulo={titulo} subtitulo={subtitulo} />
      {videos.length === 0 ? (
        <Text style={estilos.rotulo}>Nenhum vídeo encontrado para este canal.</Text>
      ) : (
        videos.map((v, i) => (
          <View key={`${i}-${v.titulo}`} style={estilos.video}>
            <View style={estilos.thumb}>
              <IconePlay />
            </View>
            <View style={estilos.flex}>
              <Text style={estilos.videoTitulo} numberOfLines={2}>
                {v.titulo}
              </Text>
              <View style={estilos.videoStats}>
                {v.stats.map((s) => (
                  <Text key={s} style={estilos.videoStat}>
                    {s}
                  </Text>
                ))}
              </View>
            </View>
            <View style={estilos.rank}>
              <Text style={estilos.rankTexto}>#{i + 1}</Text>
            </View>
          </View>
        ))
      )}
    </Cartao>
  );
}

export function Regioes() {
  return (
    <Cartao>
      <CabecalhoCartao titulo="Principais Regiões" subtitulo="Distribuição geográfica da audiência" />
      {regioes.map((r) => (
        <View key={r.nome} style={estilos.demoItem}>
          <View style={estilos.linhaRotulo}>
            <Text style={estilos.rotulo}>{r.nome}</Text>
            <Text style={estilos.rotulo}>{r.value}%</Text>
          </View>
          <BarraProgresso valor={r.value} />
        </View>
      ))}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  canalTopo: { flexDirection: 'row', alignItems: 'center', gap: espaco.md },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#06b6d4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarTexto: { color: '#fff', fontFamily: fontes.bodyBold, fontSize: 22 },
  canalNome: { fontFamily: fontes.heading, fontSize: 22, color: cores.text },
  badge: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: cores.accent,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: raio.md,
  },
  badgeTexto: { color: '#fff', fontFamily: fontes.bodyMedium, fontSize: 12 },
  canalDescricao: { color: cores.textMuted, fontFamily: fontes.body, fontSize: 14, marginTop: espaco.md, lineHeight: 20 },
  canalStats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: espaco.lg, rowGap: 4, marginTop: espaco.md },
  canalStat: { fontFamily: fontes.bodyMedium, fontSize: 14, color: cores.text },

  grade: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  metrica: { width: '48.5%', padding: espaco.md, marginBottom: 10 },
  metricaTitulo: { fontFamily: fontes.bodyMedium, fontSize: 13, color: cores.textMuted, marginBottom: 10, minHeight: 34 },
  metricaValor: { fontFamily: fontes.headingBold, fontSize: 28, color: cores.text },
  metricaVariacao: { fontFamily: fontes.body, fontSize: 11, color: cores.primary, marginTop: 2 },

  abas: { gap: 6, padding: 4, marginBottom: espaco.md },
  aba: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: raio.md, backgroundColor: cores.surface2 },
  abaAtiva: { backgroundColor: cores.primary },
  abaTexto: { fontFamily: fontes.bodyMedium, fontSize: 14, color: cores.textMuted },
  abaTextoAtiva: { color: '#fff' },

  demoItem: { marginBottom: espaco.md },
  linhaRotulo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  rotulo: { fontFamily: fontes.body, fontSize: 14, color: cores.text },
  insights: { marginTop: espaco.sm, paddingTop: espaco.md, borderTopWidth: 1, borderTopColor: cores.border, gap: 8 },
  insight: { fontFamily: fontes.body, fontSize: 14, color: cores.text },

  video: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: cores.border,
    borderRadius: raio.md,
    marginBottom: 10,
    backgroundColor: '#fff',
  },
  thumb: { width: 48, height: 32, borderRadius: raio.md, backgroundColor: cores.border, alignItems: 'center', justifyContent: 'center' },
  videoTitulo: { fontFamily: fontes.bodyMedium, fontSize: 14, color: cores.text, marginBottom: 4 },
  videoStats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  videoStat: { fontFamily: fontes.body, fontSize: 12, color: cores.textMuted },
  rank: { backgroundColor: cores.border, paddingVertical: 3, paddingHorizontal: 8, borderRadius: raio.md },
  rankTexto: { fontFamily: fontes.bodySemi, fontSize: 12, color: cores.text },
});
