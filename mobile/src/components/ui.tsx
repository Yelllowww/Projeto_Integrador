import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextInputInstance,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { cores, espaco, fontes, raio, sombra } from '@/lib/theme';

// Peças visuais reaproveitadas (equivalem às classes .card, .btn, .form-input, .alert-box do site)

export function Cartao({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[estilos.cartao, style]}>{children}</View>;
}

export function CabecalhoCartao({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <View style={estilos.cabecalho}>
      <Text style={estilos.cabecalhoTitulo}>{titulo}</Text>
      {subtitulo ? <Text style={estilos.cabecalhoSub}>{subtitulo}</Text> : null}
    </View>
  );
}

type VarianteBotao = 'primario' | 'secundario' | 'fantasma' | 'perigo';

interface BotaoProps extends Omit<PressableProps, 'style' | 'children'> {
  titulo: string;
  variante?: VarianteBotao;
  carregando?: boolean;
  icone?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textoStyle?: StyleProp<TextStyle>;
}

export function Botao({ titulo, variante = 'primario', carregando, icone, disabled, style, textoStyle, ...resto }: BotaoProps) {
  const desativado = disabled || carregando;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!desativado, busy: !!carregando }}
      disabled={desativado}
      style={({ pressed }) => [
        estilos.botao,
        estilos[`botao_${variante}`],
        pressed && !desativado && estilos.botaoPressionado,
        desativado && estilos.botaoDesativado,
        style,
      ]}
      {...resto}
    >
      {carregando ? (
        <ActivityIndicator color={variante === 'primario' || variante === 'perigo' ? '#fff' : cores.primary} />
      ) : (
        <>
          {icone}
          <Text style={[estilos.botaoTexto, estilos[`botaoTexto_${variante}`], textoStyle]}>{titulo}</Text>
        </>
      )}
    </Pressable>
  );
}

export const CampoTexto = React.forwardRef<TextInputInstance, TextInputProps>(function CampoTexto({ style, ...props }, ref) {
  return <TextInput ref={ref} placeholderTextColor={cores.accentLight} style={[estilos.campo, style]} {...props} />;
});

export function Alerta({ tipo, children }: { tipo: 'erro' | 'sucesso'; children: React.ReactNode }) {
  return (
    <View accessibilityRole="alert" style={[estilos.alerta, tipo === 'erro' ? estilos.alertaErro : estilos.alertaSucesso]}>
      <Text style={[estilos.alertaTexto, { color: tipo === 'erro' ? cores.danger : cores.success }]}>{children}</Text>
    </View>
  );
}

export function BarraProgresso({ valor }: { valor: number }) {
  return (
    <View style={estilos.barra}>
      <View style={[estilos.barraPreenchida, { width: `${Math.max(0, Math.min(100, valor))}%` }]} />
    </View>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    backgroundColor: cores.card,
    borderWidth: 1,
    borderColor: cores.border,
    borderRadius: raio.lg,
    padding: espaco.lg,
    marginBottom: espaco.md,
    ...sombra,
  },
  cabecalho: { marginBottom: espaco.md },
  cabecalhoTitulo: { fontFamily: fontes.heading, fontSize: 19, color: cores.text, marginBottom: 2 },
  cabecalhoSub: { fontFamily: fontes.body, fontSize: 13, color: cores.textMuted },

  botao: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: raio.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  botao_primario: { backgroundColor: cores.primary },
  botao_secundario: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db' },
  botao_fantasma: { backgroundColor: 'transparent' },
  botao_perigo: { backgroundColor: cores.danger },
  botaoPressionado: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  botaoDesativado: { opacity: 0.5 },
  botaoTexto: { fontFamily: fontes.bodySemi, fontSize: 15 },
  botaoTexto_primario: { color: '#fff' },
  botaoTexto_secundario: { color: cores.primary },
  botaoTexto_fantasma: { color: cores.primary },
  botaoTexto_perigo: { color: '#fff' },

  campo: {
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    backgroundColor: cores.surface,
    borderWidth: 2,
    borderColor: cores.border,
    borderRadius: raio.lg,
    color: cores.text,
    fontFamily: fontes.bodyMedium,
    fontSize: 15,
  },

  alerta: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: raio.md, borderWidth: 1, marginBottom: espaco.md },
  alertaErro: { backgroundColor: cores.dangerBg, borderColor: cores.dangerBorder },
  alertaSucesso: { backgroundColor: cores.successBg, borderColor: cores.successBorder },
  alertaTexto: { fontFamily: fontes.bodyMedium, fontSize: 14, textAlign: 'center' },

  barra: { height: 8, backgroundColor: cores.border, borderRadius: raio.md, overflow: 'hidden' },
  barraPreenchida: { height: '100%', backgroundColor: cores.primary },
});
