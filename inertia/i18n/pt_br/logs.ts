import type { Translation } from '../index'
import type en from '../en/logs'

/** Tela de log geral (/logs). */
const logs: Translation<typeof en> = {
  logs: {
    categories: {
      connection: 'Conexões',
      message: 'Mensagens',
      chat: 'Chats',
      contact: 'Contatos',
      group: 'Grupos',
      call: 'Ligações',
      ai: 'IA',
      queue: 'Filas',
      auth: 'Acesso',
      api: 'API',
      http: 'Painel (HTTP)',
      system: 'Sistema',
    },
    levels: {
      debug: 'Debug',
      info: 'Info',
      warn: 'Aviso',
      error: 'Erro',
    },
    periods: {
      '1h': 'Última hora',
      '24h': 'Últimas 24 horas',
      '7d': 'Últimos 7 dias',
      '30d': 'Últimos 30 dias',
      'all': 'Tudo',
      'custom': 'Personalizado',
    },
    allConnections: 'Todas as conexões',
    allCategories: 'Todas',
    live: 'Ao vivo',
    refresh: 'Atualizar',
    disabledTitle: 'Log geral desligado',
    disabledDescription:
      'Defina MONGODB_URL (e opcionalmente MONGODB_DATABASE e LOGS_RETENTION_DAYS) no .env e reinicie o servidor para gravar os logs no MongoDB.',
    searchPlaceholder: 'Mensagem, evento, caminho ou conexão',
    level: 'Nível',
    connection: 'Conexão',
    period: 'Período',
    clearFilters: 'Limpar filtros',
    from: 'De',
    to: 'Até',
    applyRange: 'Aplicar intervalo',
    retention: 'Registros guardados por {n} dias.',
    date: 'Data',
    request: 'Requisição',
    durationIn: 'em {ms} ms',
    route: 'Rota',
    browser: 'Navegador',
    empty: 'Nenhum registro',
    emptyFiltered: 'Nada encontrado com estes filtros.',
    emptyHint: 'Os eventos aparecem aqui conforme acontecem.',
    loadMore: 'Carregar mais',
    end: 'Fim dos registros deste filtro.',
  },
}

export default logs
