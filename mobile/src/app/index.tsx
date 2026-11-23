import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

// Equivale à rota "/" do server.js: logado -> painel, senão -> boas-vindas
export default function Inicio() {
  const { logado } = useAuth();
  return <Redirect href={logado ? '/dashboard' : '/welcome'} />;
}
