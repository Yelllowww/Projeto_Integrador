import { Platform } from 'react-native';

// Login com Google no app (sem servidor: serve para identificar a pessoa e
// separar o histórico por conta no aparelho).
//
// Usa @react-native-google-signin/google-signin, que precisa de código nativo:
// funciona no build nativo (npx expo run:android / eas build), mas NÃO no Expo Go.
// Por isso o módulo é carregado com require() dentro de try/catch — no Expo Go
// o resto do app funciona e o botão só mostra um aviso.

type ModuloGoogle = typeof import('@react-native-google-signin/google-signin');

const WEB_CLIENT_ID = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '').trim();
const IOS_CLIENT_ID = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '').trim();

let modulo: ModuloGoogle | null | undefined;
let configurado = false;

function carregarModulo(): ModuloGoogle | null {
  if (modulo !== undefined) return modulo;
  if (Platform.OS === 'web') return (modulo = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m: ModuloGoogle = require('@react-native-google-signin/google-signin');
    m.GoogleSignin.hasPreviousSignIn(); // no Expo Go o módulo nativo não existe e isto falha
    modulo = m;
  } catch {
    modulo = null;
  }
  return modulo;
}

export class ErroGoogle extends Error {
  cancelado: boolean;
  constructor(mensagem: string, cancelado = false) {
    super(mensagem);
    this.cancelado = cancelado;
  }
}

export interface PerfilGoogle {
  id: string;
  email: string;
  nome: string;
  foto: string | null;
}

// Abre o seletor de conta do Google e devolve o perfil escolhido
export async function entrarNoGoogle(): Promise<PerfilGoogle> {
  const m = carregarModulo();
  if (!m) {
    throw new ErroGoogle(
      'O login com Google precisa do app instalado pelo build nativo (não funciona no Expo Go). Use e-mail e senha por enquanto.'
    );
  }
  if (!WEB_CLIENT_ID) {
    throw new ErroGoogle('O app foi gerado sem o Client ID do Google (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID no mobile/.env).');
  }

  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = m;
  if (!configurado) {
    GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, iosClientId: IOS_CLIENT_ID || undefined });
    configurado = true;
  }

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const resp = await GoogleSignin.signIn();
    if (!isSuccessResponse(resp)) throw new ErroGoogle('Login com Google cancelado.', true);
    const u = resp.data.user;
    return { id: u.id, email: u.email, nome: u.name || [u.givenName, u.familyName].filter(Boolean).join(' '), foto: u.photo };
  } catch (err) {
    if (err instanceof ErroGoogle) throw err;
    if (isErrorWithCode(err)) {
      if (err.code === statusCodes.SIGN_IN_CANCELLED) throw new ErroGoogle('Login com Google cancelado.', true);
      if (err.code === statusCodes.IN_PROGRESS) throw new ErroGoogle('O login com Google já está em andamento.');
      if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new ErroGoogle('Este aparelho não tem o Google Play Services atualizado.');
      }
      // DEVELOPER_ERROR (código 10): pacote/SHA-1 não batem com o ID Android do Google Cloud
      if (String(err.code) === '10' || /DEVELOPER_ERROR/i.test(String(err.message))) {
        throw new ErroGoogle('Configuração do Google inválida: confira o pacote e o SHA-1 do ID Android no Google Cloud.');
      }
    }
    throw new ErroGoogle('Não foi possível entrar com o Google. Tente novamente.');
  }
}

export async function sairDoGoogle(): Promise<void> {
  const m = carregarModulo();
  if (!m) return;
  try {
    await m.GoogleSignin.signOut();
  } catch {
    /* não estava logado com Google */
  }
}
