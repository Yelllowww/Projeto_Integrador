import React from 'react';
import { Stack } from 'expo-router';
import { PainelProvider } from '@/context/PainelContext';
import { cores, fontes } from '@/lib/theme';

// Área logada. O PainelProvider fica aqui: ao sair da conta ele é desmontado
// e o canal analisado/chat da sessão anterior somem junto.
export default function LayoutApp() {
  return (
    <PainelProvider>
      <Stack
        screenOptions={{
          headerTintColor: cores.primary,
          headerTitleStyle: { fontFamily: fontes.heading, color: cores.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: '#fff' },
          headerBackTitle: 'Voltar',
        }}
      >
        <Stack.Screen name="dashboard" options={{ headerShown: false }} />
        <Stack.Screen name="historico" options={{ title: 'Histórico de conversas' }} />
        <Stack.Screen name="conversa/[id]" options={{ title: 'Conversa' }} />
      </Stack>
    </PainelProvider>
  );
}
