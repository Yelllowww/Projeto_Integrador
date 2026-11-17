import React, { useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { Alerta, Botao, CampoTexto } from '@/components/ui';
import { avisar } from '@/components/Dialogos';
import { ErroGoogle } from '@/lib/google';
import { cores, espaco, fontes, raio } from '@/lib/theme';

// Modal "Entrar / Criar Conta" da homepage.html.
// Mesmas regras de validação do backend (backend/src/services/usuariosService.js).

type Modo = 'login' | 'signup';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarCadastro(nome: string, email: string, senha: string): string | null {
  if (!nome.trim() || nome.trim().length > 100) return 'Informe seu nome (até 100 caracteres).';
  if (!EMAIL_REGEX.test(email.trim())) return 'Informe um e-mail válido.';
  if (senha.length < 6 || senha.length > 72) return 'A senha precisa ter entre 6 e 72 caracteres.';
  return null;
}

export default function Autenticacao() {
  const params = useLocalSearchParams<{ modo?: string }>();
  const [modo, setModo] = useState<Modo>(params.modo === 'signup' ? 'signup' : 'login');
  const { entrar, cadastrar, entrarComGoogle } = useAuth();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [googleCarregando, setGoogleCarregando] = useState(false);

  const campoEmail = useRef<TextInputInstance>(null);
  const campoSenha = useRef<TextInputInstance>(null);

  function trocarModo(m: Modo) {
    setModo(m);
    setErro(null);
  }

  function fechar() {
    if (router.canGoBack()) router.back();
    else router.replace('/welcome');
  }

  // Ao entrar, o Stack.Protected do _layout troca para o painel automaticamente.
  async function enviar() {
    setErro(null);
    if (modo === 'signup') {
      const problema = validarCadastro(nome, email, senha);
      if (problema) return setErro(problema);
    } else if (!email.trim() || !senha) {
      return setErro('Informe seu e-mail e sua senha.');
    }

    setEnviando(true);
    try {
      if (modo === 'login') await entrar(email.trim(), senha);
      else await cadastrar(nome.trim(), email.trim(), senha);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setErro(modo === 'login' && /incorretos/i.test(msg) ? 'Acesso Negado: E-mail ou senha incorretos!' : msg);
      if (/já está cadastrado/i.test(msg)) setModo('login');
      setEnviando(false);
    }
  }

  async function google() {
    setErro(null);
    setGoogleCarregando(true);
    try {
      await entrarComGoogle();
    } catch (e) {
      if (!(e instanceof ErroGoogle && e.cancelado)) setErro(e instanceof Error ? e.message : String(e));
      setGoogleCarregando(false);
    }
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={estilos.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <Pressable onPress={fechar} style={estilos.fechar} accessibilityRole="button" accessibilityLabel="Fechar">
            <Text style={estilos.fecharTexto}>×</Text>
          </Pressable>

          <View style={estilos.abas} accessibilityRole="tablist">
            {(['login', 'signup'] as Modo[]).map((m) => (
              <Pressable
                key={m}
                accessibilityRole="tab"
                accessibilityState={{ selected: modo === m }}
                onPress={() => trocarModo(m)}
                style={[estilos.aba, modo === m && estilos.abaAtiva]}
              >
                <Text style={[estilos.abaTexto, modo === m && estilos.abaTextoAtiva]}>{m === 'login' ? 'Entrar' : 'Criar Conta'}</Text>
              </Pressable>
            ))}
          </View>

          {erro ? <Alerta tipo="erro">{erro}</Alerta> : null}

          <Pressable
            onPress={google}
            disabled={googleCarregando || enviando}
            accessibilityRole="button"
            style={({ pressed }) => [estilos.google, pressed && { backgroundColor: cores.surface }, googleCarregando && { opacity: 0.6 }]}
          >
            <Image source={{ uri: 'https://www.google.com/favicon.ico' }} style={estilos.googleIcone} />
            <Text style={estilos.googleTexto}>{googleCarregando ? 'Conectando ao Google...' : 'Continuar com Google'}</Text>
          </Pressable>

          <View style={estilos.divisor}>
            <View style={estilos.divisorLinha} />
            <Text style={estilos.divisorTexto}>ou</Text>
            <View style={estilos.divisorLinha} />
          </View>

          {modo === 'signup' && (
            <CampoTexto
              value={nome}
              onChangeText={setNome}
              placeholder="Seu nome completo"
              autoComplete="name"
              textContentType="name"
              maxLength={100}
              returnKeyType="next"
              onSubmitEditing={() => campoEmail.current?.focus()}
              style={estilos.campo}
            />
          )}
          <CampoTexto
            ref={campoEmail}
            value={email}
            onChangeText={setEmail}
            placeholder={modo === 'signup' ? 'Seu e-mail principal' : 'Seu e-mail'}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            maxLength={254}
            returnKeyType="next"
            onSubmitEditing={() => campoSenha.current?.focus()}
            style={estilos.campo}
          />
          <CampoTexto
            ref={campoSenha}
            value={senha}
            onChangeText={setSenha}
            placeholder={modo === 'signup' ? 'Crie uma senha forte (mín. 6 caracteres)' : 'Sua senha'}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={modo === 'signup' ? 'new-password' : 'current-password'}
            textContentType={modo === 'signup' ? 'newPassword' : 'password'}
            maxLength={72}
            returnKeyType="go"
            onSubmitEditing={enviar}
            style={estilos.campo}
          />

          {modo === 'login' && (
            <Pressable
              onPress={() => avisar('Esqueceu a senha?', 'A recuperação de senha ainda não está disponível. Fale com o administrador do VidWise.')}
              style={estilos.esqueceu}
            >
              <Text style={estilos.esqueceuTexto}>Esqueceu a senha?</Text>
            </Pressable>
          )}

          <Botao
            titulo={modo === 'login' ? 'Entrar na conta' : 'Criar minha conta'}
            onPress={enviar}
            carregando={enviando}
            disabled={googleCarregando}
            style={estilos.enviar}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#fff' },
  conteudo: { padding: espaco.lg, paddingTop: 56 },
  fechar: {
    position: 'absolute',
    top: 12,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: cores.surface2,
    borderWidth: 1,
    borderColor: cores.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fecharTexto: { fontSize: 22, lineHeight: 24, color: cores.textMuted },
  abas: { flexDirection: 'row', backgroundColor: cores.surface2, borderRadius: raio.lg, padding: 4, marginBottom: espaco.lg },
  aba: { flex: 1, paddingVertical: 10, borderRadius: raio.md, alignItems: 'center' },
  abaAtiva: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  abaTexto: { fontFamily: fontes.bodySemi, fontSize: 15, color: cores.textMuted },
  abaTextoAtiva: { color: cores.text },
  google: {
    minHeight: 50,
    borderWidth: 2,
    borderColor: cores.border,
    borderRadius: raio.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#fff',
  },
  googleIcone: { width: 18, height: 18 },
  googleTexto: { fontFamily: fontes.bodySemi, fontSize: 15, color: cores.text },
  divisor: { flexDirection: 'row', alignItems: 'center', gap: 16, marginVertical: 20 },
  divisorLinha: { flex: 1, height: 1, backgroundColor: cores.border },
  divisorTexto: { fontFamily: fontes.bodyMedium, fontSize: 13, color: cores.textMuted },
  campo: { marginBottom: espaco.md },
  esqueceu: { alignSelf: 'flex-end', marginBottom: espaco.lg, paddingVertical: 4 },
  esqueceuTexto: { fontFamily: fontes.bodyMedium, fontSize: 14, color: cores.textMuted },
  enviar: { minHeight: 54, marginTop: espaco.sm },
});
