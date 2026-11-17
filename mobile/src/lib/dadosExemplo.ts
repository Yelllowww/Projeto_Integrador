// Dados de exemplo — exatamente os mesmos do site (frontend/js/app.js e index.html).
// O scraper (Apify) não fornece crescimento mensal, horários, faixa etária,
// gênero nem geografia; por isso essas partes continuam fixas, como no web.

export const metricsData = [
  { name: 'Jan', views: 45000, subscribers: 1200 },
  { name: 'Fev', views: 52000, subscribers: 1800 },
  { name: 'Mar', views: 48000, subscribers: 1500 },
  { name: 'Abr', views: 61000, subscribers: 2200 },
  { name: 'Mai', views: 55000, subscribers: 1900 },
  { name: 'Jun', views: 67000, subscribers: 2800 },
];

export const peakHours = [
  { hour: '06:00', engagement: 15 },
  { hour: '09:00', engagement: 35 },
  { hour: '12:00', engagement: 60 },
  { hour: '15:00', engagement: 45 },
  { hour: '18:00', engagement: 85 },
  { hour: '21:00', engagement: 95 },
  { hour: '00:00', engagement: 25 },
];

export const audienceData = [
  { name: '18-24', value: 35 },
  { name: '25-34', value: 45 },
  { name: '35-44', value: 15 },
  { name: '45+', value: 5 },
];

export const generoData = [
  { label: 'Gênero Masculino', value: 68 },
  { label: 'Gênero Feminino', value: 32 },
];

export const insights = ['Público principal: Desenvolvedores', 'Melhor dia: Terça-feira', 'Melhor horário: 21:00'];

export const regioes = [
  { nome: 'Brasil', value: 68 },
  { nome: 'Portugal', value: 12 },
  { nome: 'Estados Unidos', value: 8 },
  { nome: 'Argentina', value: 6 },
  { nome: 'Outros', value: 6 },
];

// Estado inicial do painel antes de analisar um canal (igual ao index.html)
export const canalExemplo = {
  titulo: 'TechCreator BR',
  descricao: 'Canal de tecnologia e programação',
  avatarUrl: '',
  stats: ['125.4K inscritos', '2.8M visualizações', '156 vídeos'],
};

export const cartoesExemplo = [
  { titulo: 'Visualizações (30d)', valor: '348.2K', variacao: '+12.5% vs mês anterior' },
  { titulo: 'Novos Inscritos', valor: '2.8K', variacao: '+8.2% vs mês anterior' },
  { titulo: 'Tempo Médio', valor: '8:42', variacao: '+15.3% vs mês anterior' },
  { titulo: 'Taxa de Engajamento', valor: '4.8%', variacao: '+2.1% vs mês anterior' },
];

export const videosExemplo = [
  { titulo: 'Como criar um app React em 2024', stats: ['Views: 89.2K', 'Curtidas: 3.4K', 'Duração: 15:32'] },
  { titulo: 'TypeScript para iniciantes', stats: ['Views: 76.8K', 'Curtidas: 2.9K', 'Duração: 22:15'] },
  { titulo: 'Deploy no Vercel em 5 minutos', stats: ['Views: 65.1K', 'Curtidas: 2.1K', 'Duração: 8:45'] },
  { titulo: 'Next.js 14 - Novidades', stats: ['Views: 58.9K', 'Curtidas: 1.8K', 'Duração: 18:20'] },
];

// Conteúdo da landing page (homepage.html)
export const recursos = [
  {
    titulo: 'Dashboard Completo',
    texto: 'Visualize todas as métricas do seu canal em um só lugar. Views, inscritos, engajamento e muito mais.',
  },
  {
    titulo: 'Análise por IA',
    texto: 'Faça perguntas sobre seus dados e receba insights personalizados gerados por inteligência artificial.',
  },
  {
    titulo: 'Tendências de Crescimento',
    texto: 'Acompanhe a evolução do seu canal com gráficos detalhados e previsões de crescimento.',
  },
  {
    titulo: 'Melhores Horários',
    texto: 'Descubra quando sua audiência está mais ativa e otimize seus horários de publicação.',
  },
  {
    titulo: 'Top Performers',
    texto: 'Identifique seus vídeos de maior sucesso e entenda o que funciona para sua audiência.',
  },
  {
    titulo: 'Análise Rápida',
    texto: 'Cole a URL do seu canal e obtenha um relatório completo em segundos. Simples assim.',
  },
];
