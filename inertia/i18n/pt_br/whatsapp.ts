import type { Translation } from '../index'
import type en from '../en/whatsapp'

/** Rótulos do WhatsApp usados em várias telas e a lista de conexões. */
const whatsapp: Translation<typeof en> = {
  whatsapp: {
    connectionStatus: {
      open: 'Conectado',
      connecting: 'Conectando',
      qr: 'Aguardando QR',
      closed: 'Desconectado',
      replaced: 'Aberto em outro lugar',
      logged_out: 'Deslogado',
    },
    chatTypes: {
      individual: 'Conversa',
      group: 'Grupo',
      community: 'Comunidade',
      newsletter: 'Canal',
      status: 'Status',
      broadcast: 'Transmissão',
    },
    callStatus: {
      offer: 'Recebendo',
      ringing: 'Tocando',
      preaccept: 'Atendendo',
      accept: 'Atendida',
      reject: 'Recusada',
      timeout: 'Perdida',
      terminate: 'Encerrada',
      transport: 'Em andamento',
      relaylatency: 'Em andamento',
    },
    media: {
      image: '📷 Foto',
      video: '🎥 Vídeo',
      audio: '🎤 Áudio',
      document: '📄 Documento',
      sticker: '🏷️ Figurinha',
    },
    messageTypes: {
      system: 'Aviso do sistema',
      locationMessage: '📍 Localização',
      liveLocationMessage: '📍 Localização em tempo real',
      contactMessage: '👤 Contato',
      contactsArrayMessage: '👥 Contatos',
      pollCreationMessage: '📊 Enquete',
      pollCreationMessageV2: '📊 Enquete',
      pollCreationMessageV3: '📊 Enquete',
      eventMessage: '📅 Evento',
      groupInviteMessage: '✉️ Convite de grupo',
      callLogMesssage: '📞 Chamada',
      buttonsMessage: '🔘 Botões',
      interactiveMessage: '🔘 Mensagem interativa',
      listMessage: '📋 Lista',
      templateMessage: '🔘 Botões',
      buttonsResponseMessage: '↩️ Resposta de botão',
      listResponseMessage: '↩️ Resposta de lista',
      templateButtonReplyMessage: '↩️ Resposta de botão',
      interactiveResponseMessage: '↩️ Resposta',
      albumMessage: '🖼️ Álbum',
      pinInChatMessage: '📌 Mensagem fixada',
    },
  },

  connections: {
    new: 'Nova conexão',
    total: 'Total',
    connected: 'Conectadas',
    waiting: 'Aguardando',
    offline: 'Offline',
    noName: 'Sem nome',
    createdAt: 'Criada {date}',
    updatedAt: 'Atualizada {date}',
    nextAttempt: 'Próxima tentativa às {date}',
    tryingNow: 'Tentando agora',
    reconnectingAttempt: 'reconectando · {n}ª tentativa',
    noSocketHint: 'Marcada como conectada no banco, mas sem socket aberto neste servidor',
    noSocket: 'sem socket',
    emptyTitle: 'Nenhuma conexão ainda',
    emptyDescription: 'Crie uma conexão e escaneie o QR code com o WhatsApp do celular.',
    createQuestion: 'O que salvar ao conectar o WhatsApp?',
    historyGroup: 'Histórico de mensagens',
    importHistory: 'Coletar histórico antigo',
    importHistoryDescription:
      'Importa as conversas e mensagens que já estão no celular. Pode levar alguns minutos.',
    newOnly: 'Apenas novas mensagens',
    newOnlyDescription:
      'Salva só as mensagens recebidas e enviadas a partir da conexão. Chats e contatos são importados.',
    connect: 'Conectar',
  },
}

export default whatsapp
