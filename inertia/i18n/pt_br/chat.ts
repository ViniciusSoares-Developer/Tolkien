import type { Params, Translation } from '../index'
import type en from '../en/chat'

const plural = (n: Params[string], one: string, other: string) =>
  `${n ?? 0} ${Number(n) === 1 ? one : other}`

/** Tela do chat (/whatsapp/:key/chats/:jid). */
const chat: Translation<typeof en> = {
  chat: {
    call: 'Ligação',
    participantsCount: (p: Params) => plural(p.n, 'participante', 'participantes'),
    subscribers: (p: Params) => plural(p.n, 'inscrito', 'inscritos'),
    aiHint: 'A IA responde automaticamente as mensagens recebidas neste chat',
    aiNotConfigured: 'Configure o provedor de IA na página da conexão',
    aiUsage: 'Utilização de IA',
    voiceCall: 'Ligação de voz',
    videoCall: 'Ligação de vídeo',
    fetchOlderHint: 'Buscar mensagens mais antigas no celular',
    fetchOlder: 'Buscar mais antigas no celular',
    loadOlder: 'Carregar mais antigas',
    search: {
      open: 'Pesquisar na conversa',
      placeholder: 'Pesquisar mensagens…',
      close: 'Fechar pesquisa',
      older: 'Resultado mais antigo',
      newer: 'Resultado mais recente',
      list: 'Mostrar resultados',
      hint: 'Digite ao menos 2 caracteres. Aceita "frase exata", -excluir e or.',
      none: 'Nenhuma mensagem encontrada',
      count: (p: Params) => plural(p.n, 'resultado', 'resultados'),
      tooOld:
        'Esta mensagem é antiga demais para mostrar aqui. Carregue mensagens mais antigas e tente de novo.',
    },
    info: 'Informações',
    empty: 'Nenhuma mensagem salva neste chat',
    groupNotice: 'Aviso do grupo',
    image: 'imagem',
    sticker: 'figurinha',
    document: 'Documento',
    media: {
      downloading: 'baixando…',
      skipped: 'não baixada',
      failed: 'falha ao baixar',
      unknownError: 'Erro desconhecido',
    },
    poll: {
      voters: (p: Params) =>
        `${p.n ?? 0} ${Number(p.n) === 1 ? 'pessoa votou' : 'pessoas votaram'}`,
      question: 'Pergunta da enquete',
      optionN: 'Opção {n}',
      option: 'Opção',
      removeOption: 'Remover opção',
      multiple: 'Várias respostas',
      send: 'Enviar enquete',
      create: 'Criar enquete',
    },
    deleted: 'apagada',
    edited: 'editada',
    receipts: {
      played: 'ouviu {date}',
      read: 'leu {date}',
      delivered: 'recebeu {date}',
      summary: 'Lida por {read} · entregue a {delivered}',
    },
    reply: 'Responder',
    react: 'Reagir',
    removeReaction: 'Remover reação',
    transcript: {
      action: 'Transcrever',
      loading: 'Transcrevendo…',
      title: 'Transcrição',
      empty: 'Nenhuma fala detectada no áudio.',
      notConfigured: 'Configure o provedor de IA na página da conexão para transcrever áudios',
      failed: 'Não foi possível transcrever',
    },
    translation: {
      action: 'Traduzir',
      title: 'Traduzido para {language}',
      loading: 'Traduzindo para {language}…',
      hide: 'Ocultar tradução',
      failed: 'Não foi possível traduzir',
    },
    replyingTo: 'Respondendo {name}',
    cancelReply: 'Cancelar resposta',
    asDocument: 'Enviar como documento',
    removeAttachment: 'Remover anexo',
    attach: 'Anexar arquivo',
    composerPlaceholder: 'Mensagem (Enter envia, Shift+Enter quebra linha)',
    send: 'Enviar',
    offline: 'Conexão offline: o histórico está disponível, mas não é possível enviar mensagens.',
    group: {
      settings: 'Configurações',
      adminsSend: 'Só admins enviam mensagens',
      allSend: 'Todos enviam mensagens',
      adminsEdit: 'Só admins editam o grupo',
      allEdit: 'Todos editam o grupo',
      createdOn: 'Criado em {date}',
    },
    communityGroups: 'Grupos da comunidade · {n}',
    verified: 'Verificado',
    yourRole: 'Seu papel: {role}',
    participants: 'Participantes · {n}',
    roles: {
      superadmin: 'Criador',
      admin: 'Admin',
    },
  },
}

export default chat
