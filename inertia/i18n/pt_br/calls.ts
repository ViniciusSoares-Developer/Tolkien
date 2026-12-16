import type { Translation } from '../index'
import type en from '../en/calls'

/** Ligações de voz e vídeo pelo navegador (widget e player de gravação). */
const calls: Translation<typeof en> = {
  calls: {
    call: 'Ligação',
    callFrom: 'Chamada de {name}',
    voiceCall: 'Chamada de voz',
    videoCall: 'Chamada de vídeo',
    groupVoiceCall: 'Chamada de voz em grupo',
    groupVideoCall: 'Chamada de vídeo em grupo',
    decline: 'Recusar',
    answer: 'Atender',
    voice: 'Voz',
    video: 'Vídeo',
    otherTab: 'Em andamento em outra aba',
    inProgress: 'Ligação em andamento',
    rejoin: 'Voltar',
    end: 'Encerrar',
    waitingVideo: 'Aguardando vídeo de {name}…',
    shrink: 'Reduzir',
    expand: 'Ampliar',
    recording: 'Gravando',
    upgradeRequest: '{name} quer ligar o vídeo',
    turnOn: 'Ligar',
    notNow: 'Agora não',
    mute: 'Silenciar microfone',
    unmute: 'Ativar microfone',
    cameraOn: 'Ligar câmera',
    cameraOff: 'Desligar câmera',
    hangUp: 'Desligar',
    headphones: 'Use fone de ouvido para evitar eco.',
    peerCameraOff: 'Câmera do contato desligada',
    status: {
      starting: 'Iniciando…',
      offering: 'Chamando…',
      ringing: 'Tocando…',
      waiting: 'Aguardando entrada…',
      connecting: 'Conectando…',
    },
    ended: {
      default: 'Ligação encerrada.',
      local: 'Você encerrou a ligação.',
      media: 'A conexão de áudio/vídeo falhou.',
      connection: 'A conexão do WhatsApp caiu.',
      peer: 'A outra pessoa encerrou a ligação.',
      unanswered: 'A ligação não foi atendida.',
      otherTab: 'A ligação foi aberta em outra aba.',
    },
    errors: {
      sessionExpired: 'Sessão expirada. Recarregue a página.',
      http: 'Erro {status}',
      busy: 'Já existe uma ligação em andamento nesta aba.',
      mediaSocket: 'Não foi possível abrir a conexão de mídia da ligação.',
      noWebCodecs: 'Este navegador não suporta vídeo nas ligações (WebCodecs).',
      noH264: 'Este navegador não codifica H.264, necessário para o vídeo do WhatsApp.',
    },
  },
}

export default calls
