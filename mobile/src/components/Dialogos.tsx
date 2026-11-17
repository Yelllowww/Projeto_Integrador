import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao, CampoTexto } from './ui';
import { cores, espaco, fontes, raio } from '@/lib/theme';

// Confirmação que funciona no celular (Alert nativo) e no navegador (window.confirm),
// já que o Alert do react-native-web não mostra nada.
export function confirmar(titulo: string, mensagem: string, textoConfirmar = 'Confirmar'): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${titulo}\n\n${mensagem}`));
  }
  return new Promise((resolve) => {
    Alert.alert(titulo, mensagem, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: textoConfirmar, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}

export function avisar(titulo: string, mensagem: string) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.alert(`${titulo}\n\n${mensagem}`);
    return;
  }
  Alert.alert(titulo, mensagem);
}

// Caixa para digitar um texto (o Alert.prompt só existe no iOS). Usada para renomear conversas.
interface ModalTextoProps {
  visivel: boolean;
  titulo: string;
  valorInicial: string;
  maxLength?: number;
  onCancelar: () => void;
  onSalvar: (valor: string) => Promise<void> | void;
}

export function ModalTexto({ visivel, titulo, valorInicial, maxLength = 100, onCancelar, onSalvar }: ModalTextoProps) {
  const [valor, setValor] = useState(valorInicial);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (visivel) setValor(valorInicial);
  }, [visivel, valorInicial]);

  async function salvar() {
    if (!valor.trim()) return;
    setSalvando(true);
    try {
      await onSalvar(valor.trim());
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onCancelar}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={estilos.fundo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancelar} accessibilityLabel="Fechar" />
        <View style={estilos.caixa}>
          <Text style={estilos.titulo}>{titulo}</Text>
          <CampoTexto value={valor} onChangeText={setValor} maxLength={maxLength} autoFocus onSubmitEditing={salvar} returnKeyType="done" />
          <View style={estilos.botoes}>
            <Botao titulo="Cancelar" variante="secundario" onPress={onCancelar} style={estilos.botao} />
            <Botao titulo="Salvar" onPress={salvar} carregando={salvando} disabled={!valor.trim()} style={estilos.botao} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'center', padding: espaco.lg },
  caixa: { backgroundColor: '#fff', borderRadius: raio.xl, padding: espaco.lg, gap: espaco.md },
  titulo: { fontFamily: fontes.heading, fontSize: 18, color: cores.text },
  botoes: { flexDirection: 'row', gap: espaco.sm },
  botao: { flex: 1 },
});
