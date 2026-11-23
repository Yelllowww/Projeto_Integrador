import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { cores, fontes, raio } from '@/lib/theme';
import type { MensagemChat } from '@/lib/tipos';

// Caixa de chat (equivale a #chatMessages + #chatForm do site).
// "altura": fixa (dentro do painel, como os 380px do site) ou omitida para ocupar a tela.

interface ChatProps {
  mensagens: MensagemChat[];
  ocupado: boolean;
  onEnviar: (texto: string) => void;
  textoVazio: string;
  altura?: number;
  onFocarCampo?: () => void;
  campoRef?: React.RefObject<TextInputInstance | null>;
}

const MAX_PERGUNTA = 1000;

export function Chat({ mensagens, ocupado, onEnviar, textoVazio, altura, onFocarCampo, campoRef }: ChatProps) {
  const [texto, setTexto] = useState('');
  const lista = useRef<ScrollViewInstance>(null);

  function enviar() {
    const t = texto.trim();
    if (!t || ocupado) return;
    setTexto('');
    onEnviar(t);
  }

  return (
    <View style={altura ? undefined : estilos.cheio}>
      <ScrollView
        ref={lista}
        style={[estilos.mensagens, altura ? { height: altura } : estilos.cheio]}
        contentContainerStyle={[estilos.conteudo, mensagens.length === 0 && estilos.conteudoVazio]}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => lista.current?.scrollToEnd({ animated: true })}
      >
        {mensagens.length === 0 ? (
          <Text style={estilos.vazio}>{textoVazio}</Text>
        ) : (
          mensagens.map((m) => (
            <View key={m.id} style={[estilos.msg, estilos[`msg_${m.tipo}`]]}>
              <Text selectable style={[estilos.msgTexto, estilos[`texto_${m.tipo}`]]}>
                {m.texto}
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      <View style={estilos.form}>
        <TextInput
          ref={campoRef}
          value={texto}
          onChangeText={setTexto}
          onFocus={onFocarCampo}
          onSubmitEditing={enviar}
          editable={!ocupado}
          maxLength={MAX_PERGUNTA}
          placeholder="Ex.: qual vídeo teve mais views?"
          placeholderTextColor={cores.accentLight}
          returnKeyType="send"
          submitBehavior="submit"
          style={estilos.campo}
          accessibilityLabel="Pergunta para a IA"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar pergunta"
          onPress={enviar}
          disabled={ocupado || !texto.trim()}
          style={({ pressed }) => [estilos.enviar, (ocupado || !texto.trim()) && estilos.enviarDesativado, pressed && { opacity: 0.85 }]}
        >
          <Text style={estilos.enviarTexto}>Enviar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  cheio: { flex: 1 },
  mensagens: {
    borderWidth: 1,
    borderColor: cores.border,
    borderRadius: raio.md,
    backgroundColor: cores.surface,
  },
  conteudo: { padding: 14, gap: 10 },
  conteudoVazio: { flexGrow: 1, justifyContent: 'center' },
  vazio: { color: cores.textMuted, fontFamily: fontes.body, fontSize: 14, textAlign: 'center', lineHeight: 21 },
  msg: { maxWidth: '85%', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
  msg_user: { alignSelf: 'flex-end', backgroundColor: cores.primary },
  msg_bot: { alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: 1, borderColor: cores.border },
  msg_erro: { alignSelf: 'flex-start', backgroundColor: cores.dangerBg, borderWidth: 1, borderColor: cores.dangerBorder },
  msg_aviso: { alignSelf: 'center', backgroundColor: 'transparent', paddingVertical: 2 },
  msgTexto: { fontFamily: fontes.body, fontSize: 15, lineHeight: 22 },
  texto_user: { color: '#fff' },
  texto_bot: { color: cores.text },
  texto_erro: { color: cores.dangerText },
  texto_aviso: { color: cores.textMuted, fontSize: 12, textAlign: 'center' },
  form: { flexDirection: 'row', gap: 8, marginTop: 12 },
  campo: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: cores.border,
    borderRadius: raio.md,
    fontFamily: fontes.body,
    fontSize: 15,
    color: cores.text,
    backgroundColor: '#fff',
  },
  enviar: { minHeight: 48, paddingHorizontal: 20, borderRadius: raio.md, backgroundColor: cores.primary, justifyContent: 'center' },
  enviarDesativado: { opacity: 0.5 },
  enviarTexto: { color: '#fff', fontFamily: fontes.bodySemi, fontSize: 15 },
});
