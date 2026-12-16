import type { Translation } from '../index'
import type en from '../en/connection'

/** Detalhe da conexão (/whatsapp/:key). */
const connection: Translation<typeof en> = {
  connection: {
    title: 'Conexão',
    pairAgain: 'Parear de novo',
    reconnect: 'Reconectar',
    moreActions: 'Mais ações',
    logoutDevice: 'Deslogar aparelho',
    createdOn: 'Criada em {date}',
    youPrefix: 'Você: {text}',
    aiOn: 'IA ligada',
    searchPlaceholder: 'Buscar chats e mensagens',
    messagesWith: 'Mensagens com “{q}”',
    noMessagesFound:
      'Nenhuma mensagem encontrada. A busca entende plural e conjugação (“boletos” acha “boleto”); use aspas para frase exata e -palavra para excluir.',
    retention: 'Retenção de dados',
    callsCard: 'Ligações',

    confirm: {
      logout: {
        title: 'Desconectar o aparelho?',
        description: 'O histórico continua salvo, mas será preciso escanear o QR code de novo.',
        label: 'Deslogar',
      },
      logoutWipe: {
        title: 'Desconectar o aparelho e apagar os dados?',
        description:
          '“Manter dados ao deslogar” está desligada: mensagens, contatos, grupos e mídias desta conexão serão apagados. Isso não pode ser desfeito.',
        label: 'Deslogar e apagar',
      },
      purge: {
        title: 'Excluir a conexão e todos os dados?',
        description:
          'Mensagens, contatos, grupos e mídias desta conexão serão apagados. Isso não pode ser desfeito.',
        label: 'Excluir tudo',
      },
    },

    settings: {
      importHistory: {
        label: 'Coletar histórico antigo',
        description:
          'Ao parear, importa as mensagens antigas que estão no celular. Desligada, só as mensagens a partir da conexão são salvas (chats e contatos continuam sendo importados). Vale para o próximo pareamento.',
      },
      keepDeletedMessages: {
        label: 'Manter mensagem deletada',
        description:
          'Quando alguém apaga uma mensagem para todos, o texto e a mídia continuam salvos (marcados como apagados). Desligada, fica só o aviso “Mensagem apagada”.',
      },
      keepDataOnLogout: {
        label: 'Manter dados ao deslogar',
        description:
          'Ao deslogar (por aqui, pela API ou pelo celular), contatos, chats, mensagens e mídias continuam salvos. Desligada, tudo é apagado e só a conexão fica.',
      },
      recordCalls: {
        label: 'Gravar ligações',
        description:
          'Grava as ligações feitas ou atendidas por esta tela e salva em disco no servidor: o áudio (você num canal, o contato no outro) e, nas ligações de vídeo, a imagem de cada lado. Ligações atendidas no celular não são gravadas.',
      },
      analyzeCallRecordings: {
        label: 'Analisar gravações com IA',
        description:
          'Quando uma gravação é salva, a IA transcreve o áudio e escreve um resumo com assuntos, tom, pedidos e próximos passos. Usa o provedor de IA da conexão e a transcrição configurada nele.',
      },
      analyzeNeedsRecording: 'Só funciona com “Gravar ligações” ligada.',
      analyzeNeedsAi: 'Configure o provedor de IA abaixo para as análises rodarem.',
    },

    skipMedia: {
      label: 'Não baixar mídias',
      description:
        'Marque os tipos que não devem ser baixados para o servidor. A mensagem continua salva (com legenda e nome do arquivo), só o arquivo não é baixado. Vale para as próximas mídias e para as que ainda estão na fila.',
    },
    mediaKinds: {
      image: 'Imagens',
      video: 'Vídeos',
      audio: 'Áudios',
      document: 'Documentos',
      sticker: 'Figurinhas',
    },

    recordingNotice: {
      title: 'Avise antes de gravar',
      description:
        'Gravar uma conversa envolve dados pessoais (LGPD). Informe a outra pessoa no início da ligação e use as gravações só para a finalidade informada. As gravações ficam na pasta de mídias do servidor e são apagadas com os dados da conexão.',
    },

    ai: {
      title: 'Inteligência artificial',
      test: 'Testar',
      edit: 'Editar',
      configure: 'Configurar',
      model: 'modelo',
      contextSummary: 'últimas {n} mensagens como contexto.',
      usageBefore: 'Ligue a',
      usage: 'Utilização de IA',
      usageAfter: 'em cada chat que a IA deve responder.',
      none: 'Nenhum provedor configurado. Configure o Claude, o ChatGPT, outra API compatível ou uma IA local para responder automaticamente os chats com “Utilização de IA” ligada.',
      modalTitle: 'Provedor de IA',
      modalDescription: 'Usado nos chats com “Utilização de IA” ligada.',
      provider: 'Provedor',
      modelLabel: 'Modelo',
      providers: {
        anthropic: { label: 'Claude (Anthropic)', description: 'API da Anthropic.' },
        openai: { label: 'ChatGPT (OpenAI)', description: 'API da OpenAI.' },
        compatible: {
          label: 'Outra API compatível',
          description: 'Qualquer API no formato da OpenAI (OpenRouter, Groq, DeepSeek…).',
        },
        local: {
          label: 'IA local',
          description: 'Servidor na sua rede no formato da OpenAI (Ollama, LM Studio, vLLM…).',
        },
      },
      modelHints: {
        openai: 'Nome do modelo na OpenAI',
        compatible: 'Nome do modelo no provedor',
        local: 'ex.: llama3.1 (Ollama)',
      },
      baseUrl: 'URL base da API',
      baseUrlHint: 'termina em /v1',
      localHintBefore: 'Chamamos',
      localHintAfter: 'Ollama usa a porta 11434; LM Studio, 1234.',
      apiKey: 'Chave da API',
      optional: 'opcional',
      keySaved: 'Já existe uma chave salva. Deixe vazio para mantê-la.',
      systemPrompt: 'Instruções para a IA',
      systemPromptHelp:
        'Quem a IA é, o que pode responder e o tom. Vazio usa uma instrução padrão que responde no idioma do contato.',
      contextMessages: 'Mensagens de contexto',
      maxTokens: 'Limite de tokens da resposta',
      analysisSection: 'Análise de ligações',
      transcriptionBefore: 'A gravação é transcrita num endpoint',
      transcriptionAfter:
        'no formato da OpenAI (OpenAI, Groq, servidor Whisper local…) e o texto é analisado pelo modelo acima.',
      transcriptionAnthropic: 'A Anthropic não transcreve áudio: informe a URL de transcrição.',
      transcriptionDefault: 'Vazio usa o endereço e a chave do provedor.',
      transcriptionUrl: 'URL da transcrição',
      transcriptionModel: 'Modelo de transcrição',
      transcriptionModelHint: 'padrão: whisper-1',
      transcriptionKey: 'Chave da transcrição',
      transcriptionKeyHelp: 'Com uma URL própria, a chave do provedor não é enviada para ela.',
      analysisPrompt: 'Instruções para a análise',
      analysisPromptHelp:
        'O que a IA deve tirar de cada ligação. Vazio usa resumo, assuntos, tom, pedidos, próximos passos e resultado.',
    },

    stats: {
      contacts: 'Contatos',
      messages: 'Mensagens',
      pendingMedia: 'Mídias na fila',
    },

    tabs: {
      chats: 'Chats',
      calls: 'Chamadas',
      labels: 'Etiquetas',
      blocked: 'Bloqueados',
      requests: 'Pedidos de entrada',
    },

    filters: {
      all: 'Todos',
      individual: 'Conversas',
      group: 'Grupos',
      community: 'Comunidades',
      newsletter: 'Canais',
      status: 'Status',
    },

    qr: {
      alt: 'QR code para conectar o WhatsApp',
      generating: 'Gerando QR code…',
      title: 'Conecte o WhatsApp',
      refreshHint: 'O código é renovado sozinho a cada poucos segundos.',
      step1: 'Abra o WhatsApp no celular.',
      step2: 'Toque em Mais opções (ou Configurações) e depois em Dispositivos conectados.',
      step3: 'Toque em Conectar um dispositivo e aponte a câmera para este código.',
    },

    reconnecting: {
      title: 'Reconectando automaticamente',
      scheduled:
        'A conexão caiu. Tentativa {attempt}, a próxima às {date}. As esperas aumentam aos poucos, até 5 minutos.',
      running: 'A conexão caiu. Tentativa {attempt} em andamento…',
    },

    loggedOut: {
      title: 'Conexão deslogada',
      descriptionKept:
        'Deslogada em {date}. O histórico continua salvo; use “Parear de novo” para ler um novo QR code.',
      descriptionWiped:
        'Deslogada em {date}. Os dados da conexão foram apagados; use “Parear de novo” para ler um novo QR code.',
    },

    chats: {
      noResults: 'Nenhum chat encontrado',
      noResultsHint: 'Tente outro filtro ou busca.',
      empty: 'Nenhum chat sincronizado ainda',
      emptyHint: 'As conversas aparecem aqui assim que o WhatsApp sincronizar.',
    },

    calls: {
      call: 'Ligação',
      outgoing: 'Feita',
      incoming: 'Recebida',
      video: 'Vídeo',
      voice: 'Voz',
      inGroup: 'em {group}',
      recording: 'Gravando',
      callVoice: 'Ligar (voz)',
      callVideo: 'Ligar (vídeo)',
      empty: 'Nenhuma chamada registrada',
    },

    labels: {
      fallback: 'Etiqueta {id}',
      counts: '{chats} chats · {messages} mensagens',
      empty: 'Nenhuma etiqueta',
      emptyHint: 'Etiquetas existem apenas no WhatsApp Business.',
    },

    blocked: {
      empty: 'Nenhum contato bloqueado',
    },

    requests: {
      empty: 'Nenhum pedido de entrada',
      methods: {
        invite_link: 'Link de convite',
        linked_group_join: 'Pela comunidade',
        non_admin_add: 'Adicionado por membro',
      },
      status: {
        created: 'Pendente',
        revoked: 'Cancelado',
        rejected: 'Recusado',
      },
    },

    recording: {
      title: 'Gravação',
      audioFile: 'Áudio (WAV)',
      peerFile: 'Vídeo do contato (MP4)',
      localFile: 'Seu vídeo (MP4)',
      callWith: 'Ligação com {name}',
      placedOn: 'Feita em {date}',
      receivedOn: 'Recebida em {date}',
      failed: 'A gravação falhou',
      failedHint: 'O arquivo não pôde ser salvo. Veja os logs do servidor.',
      videoHint: 'Vídeo do contato com o seu no canto; o som vem da gravação de áudio.',
      stereoHint: 'Áudio estéreo: você no canal esquerdo, o contato no direito.',
      confirmDelete: 'Apagar mesmo',
      delete: 'Apagar gravação',
    },

    analysis: {
      title: 'Análise',
      aiTitle: 'Análise da IA',
      queuedHint: 'A transcrição pode levar alguns minutos.',
      running: 'A gravação está sendo transcrita e analisada. Esta janela atualiza sozinha.',
      notYet: 'Esta gravação ainda não foi analisada.',
      transcript: 'Transcrição',
      again: 'Analisar de novo',
      start: 'Analisar com IA',
      status: {
        pending: 'Análise na fila',
        processing: 'Analisando…',
        done: 'Analisada',
        failed: 'Análise falhou',
      },
    },
  },
}

export default connection
