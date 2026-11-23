import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Guarda qual usuário está logado neste aparelho (só o id; os dados ficam no SQLite).
// SecureStore = Keychain (iOS) / Keystore (Android). No navegador, cai no localStorage.
const CHAVE_SESSAO = 'vidwise.usuarioId';

export async function lerSessao(): Promise<number | null> {
  try {
    const v = Platform.OS === 'web' ? globalThis.localStorage?.getItem(CHAVE_SESSAO) : await SecureStore.getItemAsync(CHAVE_SESSAO);
    const id = Number(v);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export async function salvarSessao(usuarioId: number): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(CHAVE_SESSAO, String(usuarioId));
    } catch {
      /* sem armazenamento: o login dura só esta aba */
    }
    return;
  }
  await SecureStore.setItemAsync(CHAVE_SESSAO, String(usuarioId));
}

export async function apagarSessao(): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(CHAVE_SESSAO);
    else await SecureStore.deleteItemAsync(CHAVE_SESSAO);
  } catch {
    /* nada a fazer */
  }
}
