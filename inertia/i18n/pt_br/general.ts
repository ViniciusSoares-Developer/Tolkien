import type { Translation } from '../index'
import type en from '../en/general'

/** Palavras comuns, navegação, páginas públicas, login e páginas de erro. */
const general: Translation<typeof en> = {
  common: {
    language: 'Idioma',
    cancel: 'Cancelar',
    save: 'Salvar',
    close: 'Fechar',
    remove: 'Remover',
    copy: 'Copiar',
    copied: 'Copiado',
    search: 'Buscar',
    loading: 'Carregando…',
    all: 'Todos',
    back: 'Voltar',
    download: 'Baixar',
  },

  nav: {
    home: 'Início',
    logs: 'Logs',
    logout: 'Sair',
    openPanel: 'Abrir painel',
    signIn: 'Entrar',
  },

  auth: {
    brandTitle: 'Todas as suas conexões do WhatsApp em um só lugar.',
    brandDescription:
      'Conversas, grupos, comunidades e canais sincronizados e salvos com segurança.',
    signIn: 'Entrar',
    intro: 'Informe a chave de acesso definida no ambiente.',
    accessKey: 'Chave de acesso',
    accessKeyHelp: 'Configurada em APP_ACCESS_KEY no arquivo .env',
  },

  dashboard: {
    welcome: 'Bem-vindo ao Tolkien',
    pickStart: 'Escolha por onde começar.',
    connectionsTitle: 'Conexões do WhatsApp',
    connectionsDescription: 'Veja os números conectados, o status de cada um e as conversas.',
    newConnectionTitle: 'Nova conexão',
    newConnectionDescription: 'Conecte outro número escaneando o QR code com o celular.',
  },

  home: {
    heroTitle: 'Seu WhatsApp, organizado e salvo.',
    heroDescription:
      'Gerencie várias conexões do WhatsApp, acompanhe conversas em tempo real e mantenha todo o histórico no seu próprio banco de dados.',
    sectionTitle: 'Tudo o que acontece no WhatsApp, registrado',
    sectionDescription:
      'Do QR code ao arquivo baixado, cada evento é salvo e fica disponível no painel.',
    features: {
      multi: {
        title: 'Várias conexões',
        description: 'Conecte quantos números quiser escaneando o QR code. Cada um fica isolado.',
      },
      history: {
        title: 'Histórico salvo',
        description: 'Mensagens, contatos, grupos, comunidades e canais guardados no PostgreSQL.',
      },
      media: {
        title: 'Mídias em disco',
        description: 'Fotos, vídeos, áudios e documentos baixados automaticamente.',
      },
      receipts: {
        title: 'Quem leu',
        description: 'Veja quem recebeu, leu ou ouviu cada mensagem enviada nos grupos.',
      },
      realtime: {
        title: 'Tempo real',
        description: 'As telas se atualizam sozinhas quando chegam mensagens ou mudam os status.',
      },
      secure: {
        title: 'Seguro',
        description: 'Credenciais criptografadas com AES-256-GCM e acesso por chave.',
      },
    },
  },

  errors: {
    notFoundTitle: 'Página não encontrada',
    notFoundDescription: 'O endereço que você tentou abrir não existe ou foi movido.',
    serverErrorTitle: 'Erro no servidor',
    serverErrorHeading: 'Algo deu errado',
    serverErrorDescription:
      'O servidor encontrou um erro inesperado. Tente novamente em instantes; se continuar, verifique os logs.',
    backHome: 'Voltar ao início',
  },
}

export default general
