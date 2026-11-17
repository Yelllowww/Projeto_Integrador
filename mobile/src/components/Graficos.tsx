import React, { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { BarChart, LineChart, PieChart } from 'react-native-gifted-charts';
import { audienceData, metricsData, peakHours } from '@/lib/dadosExemplo';
import { formatarNumero } from '@/lib/formatacao';
import { cores, fontes } from '@/lib/theme';

// Os três gráficos do site (Chart.js) refeitos com react-native-gifted-charts,
// com os mesmos dados de exemplo e as mesmas cores.

const corEixo = { color: cores.chartLabel, fontSize: 10, fontFamily: fontes.body };

function useLargura(): [number, (e: LayoutChangeEvent) => void] {
  const [largura, setLargura] = useState(0);
  return [largura, (e) => setLargura(Math.floor(e.nativeEvent.layout.width))];
}

function Legenda({ itens }: { itens: { cor: string; texto: string }[] }) {
  return (
    <View style={estilos.legenda}>
      {itens.map((i) => (
        <View key={i.texto} style={estilos.legendaItem}>
          <View style={[estilos.legendaCor, { backgroundColor: i.cor }]} />
          <Text style={estilos.legendaTexto}>{i.texto}</Text>
        </View>
      ))}
    </View>
  );
}

// Crescimento Mensal: barras agrupadas (Visualizações x Inscritos)
export function GraficoCrescimento() {
  const [largura, onLayout] = useLargura();
  const larguraEixoY = 40;
  const util = Math.max(0, largura - larguraEixoY - 16);
  const grupo = util / metricsData.length;
  const barra = Math.max(6, Math.floor((grupo - 10) / 2));

  const dados = metricsData.flatMap((d) => [
    { value: d.views, label: d.name, spacing: 2, frontColor: '#374151', labelWidth: barra * 2 + 2 },
    { value: d.subscribers, frontColor: '#6b7280' },
  ]);

  return (
    <View onLayout={onLayout}>
      <Legenda
        itens={[
          { cor: '#374151', texto: 'Visualizações' },
          { cor: '#6b7280', texto: 'Inscritos' },
        ]}
      />
      {largura > 0 && (
        <BarChart
          data={dados}
          width={util}
          height={200}
          barWidth={barra}
          spacing={Math.max(6, grupo - barra * 2 - 2)}
          initialSpacing={6}
          barBorderTopLeftRadius={4}
          barBorderTopRightRadius={4}
          noOfSections={4}
          maxValue={80000}
          yAxisLabelWidth={larguraEixoY}
          formatYLabel={(l) => formatarNumero(Number(l))}
          yAxisTextStyle={corEixo}
          xAxisLabelTextStyle={corEixo}
          rulesColor={cores.border}
          yAxisColor={cores.border}
          xAxisColor={cores.border}
          isAnimated
        />
      )}
    </View>
  );
}

// Horários de Pico: linha com área preenchida, eixo 0–100
export function GraficoHorarios() {
  const [largura, onLayout] = useLargura();
  const larguraEixoY = 30;
  const util = Math.max(0, largura - larguraEixoY - 16);
  // um ponto a cada "espacamento", com meia folga nas pontas para os rótulos não cortarem
  const espacamento = util / peakHours.length;

  return (
    <View onLayout={onLayout}>
      <Legenda itens={[{ cor: '#1f2937', texto: 'Engajamento (%)' }]} />
      {largura > 0 && (
        <LineChart
          data={peakHours.map((d) => ({ value: d.engagement, label: d.hour }))}
          width={util}
          height={200}
          spacing={espacamento}
          initialSpacing={espacamento / 2}
          endSpacing={espacamento / 2}
          maxValue={100}
          noOfSections={5}
          curved
          curvature={0.12}
          areaChart
          thickness={3}
          color="#1f2937"
          startFillColor="rgba(31, 41, 55, 0.25)"
          endFillColor="rgba(31, 41, 55, 0.02)"
          startOpacity={1}
          endOpacity={1}
          dataPointsColor="#1f2937"
          dataPointsRadius={4}
          yAxisLabelWidth={larguraEixoY}
          yAxisTextStyle={corEixo}
          xAxisLabelTextStyle={corEixo}
          rulesColor={cores.border}
          yAxisColor={cores.border}
          xAxisColor={cores.border}
          isAnimated
        />
      )}
    </View>
  );
}

// Faixa Etária: rosca com legenda embaixo
const CORES_IDADE = ['#1f2937', '#374151', '#4b5563', '#6b7280'];

export function GraficoIdade() {
  return (
    <View style={estilos.centro}>
      <PieChart
        donut
        radius={95}
        innerRadius={55}
        data={audienceData.map((d, i) => ({ value: d.value, color: CORES_IDADE[i] }))}
        centerLabelComponent={() => <Text style={estilos.rotuloCentro}>Idade</Text>}
        isAnimated
      />
      <Legenda itens={audienceData.map((d, i) => ({ cor: CORES_IDADE[i], texto: `${d.name} (${d.value}%)` }))} />
    </View>
  );
}

const estilos = StyleSheet.create({
  legenda: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, marginVertical: 10 },
  legendaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendaCor: { width: 14, height: 10, borderRadius: 2 },
  legendaTexto: { fontFamily: fontes.body, fontSize: 12, color: cores.chartLabel },
  centro: { alignItems: 'center', paddingTop: 6 },
  rotuloCentro: { fontFamily: fontes.bodySemi, fontSize: 13, color: cores.textMuted },
});
