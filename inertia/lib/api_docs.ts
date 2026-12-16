/**
 * Conteúdo da documentação da API REST (página /api-docs).
 * Os exemplos de cURL e JavaScript são gerados a partir de `example`.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type Field = {
  name: string
  type: string
  required?: boolean
  description: string
}

export type Example = {
  /** Corpo JSON */
  body?: Record<string, unknown>
  /** Campos multipart/form-data (valor começando com @ é arquivo) */
  form?: Record<string, string>
  /** Query string, sem o "?" */
  query?: string
  /** Substitui os parâmetros do caminho */
  params?: Record<string, string>
}

export type ResponseExample = {
  status: number
  body?: unknown
  /** Quando a resposta não é JSON (ex.: imagem) */
  note?: string
}

export type MessageVariant = {
  type: string
  title: string
  description: string
  fields: Field[]
  example: Example
}

export type Endpoint = {
  id: string
  method: HttpMethod
  path: string
  title: string
  description: string
  pathParams?: Field[]
  query?: Field[]
  body?: Field[]
  example: Example
  response: ResponseExample
  notes?: string[]
  variants?: MessageVariant[]
}

export type Section = {
  id: string
  title: string
  description: string
  icon: string
  endpoints: Endpoint[]
}

export const EXAMPLE_KEY = '0194c3a2-7b1e-7c40-9a51-3f2d8e6b1a20'
const KEY = EXAMPLE_KEY
const JID = '5511988887777@s.whatsapp.net'
const GROUP = '120363025246125486@g.us'

const keyParam: Field = {
  name: 'key',
  type: 'string',
  required: true,
  description: 'Chave da conexão, devolvida ao criá-la.',
}
const jidParam: Field = {
  name: 'jid',
  type: 'string',
  required: true,
  description: 'JID do chat (ex.: 5511988887777@s.whatsapp.net ou ...@g.us).',
}

const connection = {
  key: KEY,
  status: 'open',
  phone: '5511999990000',
  pushName: 'Atendimento',
  active: true,
  createdAt: '2026-12-14T13:05:11.000Z',
  updatedAt: '2026-12-14T13:06:02.000Z',
  loggedOutAt: null,
  keepDeletedMessages: true,
  keepDataOnLogout: true,
  skipMediaTypes: [],
  importHistory: true,
  recordCalls: false,
  analyzeCallRecordings: false,
  /** Preenchido enquanto a conexão se recupera de uma queda. */
  reconnect: null,
  qr: null,
  qrImage: null,
}

const sentMessage = (type: string, chatJid = JID) => ({
  data: {
    messageId: '3EB0C431C26A1D9F5E21',
    chatJid,
    fromMe: true,
    type,
    status: 'pending',
    timestamp: '2026-12-14T13:10:45.000Z',
  },
})

const CALL_ID = 'A1B2C3D4E5F60718293A4B5C6D7E8F90'
const callIdParam: Field = {
  name: 'callId',
  type: 'string',
  required: true,
  description: 'ID da chamada (da listagem, do evento call.incoming ou de quando você ligou).',
}
const callInfo = {
  id: CALL_ID,
  key: KEY,
  direction: 'outgoing',
  peerJid: JID,
  peerName: 'Maria',
  isVideo: false,
  isGroup: false,
  status: 'ringing',
  sendingVideo: false,
  recording: false,
  muted: false,
  startedAt: '2026-12-16T14:00:00.000Z',
  activeAt: null,
  attached: false,
}
const callGrant = {
  call: callInfo,
  token: 'q8m1Zr0b7rW3k9yXv2cP4tLh6nS5dJfA',
  tokenExpiresInMs: 60000,
  socketUrl: 'wss://seu-servidor/api/v1/calls/ws?token=q8m1Zr0b7rW3k9yXv2cP4tLh6nS5dJfA',
}

/* ------------------------------ Campos comuns ------------------------------ */

const toField: Field = {
  name: 'to',
  type: 'string',
  required: true,
  description:
    'Destino: número com DDI (só dígitos, ex.: 5511988887777) ou JID (grupo, canal, contato). Números são confirmados no WhatsApp, o que também resolve o nono dígito.',
}
const commonFields: Field[] = [
  toField,
  {
    name: 'quotedId',
    type: 'string',
    description: 'ID de uma mensagem do mesmo chat para responder (citar).',
  },
  {
    name: 'mentions',
    type: 'string[]',
    description: 'Números ou JIDs mencionados. Escreva @5511988887777 no texto para aparecer.',
  },
  {
    name: 'delayMs',
    type: 'number',
    description:
      'Mostra "digitando…" (ou "gravando…" no áudio) por este tempo antes de enviar. Máx. 15000.',
  },
]
const mediaFields: Field[] = [
  {
    name: 'media.url',
    type: 'string',
    description: 'URL pública (http/https) do arquivo. O servidor baixa e envia.',
  },
  {
    name: 'media.base64',
    type: 'string',
    description: 'Arquivo em base64, com ou sem o prefixo data:<mime>;base64,',
  },
  {
    name: 'media.mimetype',
    type: 'string',
    description: 'Tipo do arquivo. Se omitido, é deduzido da extensão ou do data URL.',
  },
  {
    name: 'media.fileName',
    type: 'string',
    description: 'Nome do arquivo (usado para deduzir o tipo).',
  },
  {
    name: 'file',
    type: 'arquivo',
    description: 'Alternativa em multipart/form-data: envie o arquivo neste campo.',
  },
]

const headerDescription =
  'Opcional: { title } ou uma mídia { image | video | document: { url | base64, mimetype?, fileName? } } exibida no topo.'

/* --------------------------- Tipos de mensagem ----------------------------- */

const messageVariants: MessageVariant[] = [
  {
    type: 'text',
    title: 'Texto',
    description: 'Mensagem de texto, com menções e prévia de link.',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', required: true, description: 'Conteúdo da mensagem.' },
      {
        name: 'linkPreview',
        type: 'boolean',
        description: 'false desliga a prévia do primeiro link. Padrão: true.',
      },
    ],
    example: {
      body: {
        type: 'text',
        to: '5511988887777',
        text: 'Olá! Seu pedido #1234 saiu para entrega 🚚',
        delayMs: 1500,
      },
    },
  },
  {
    type: 'image',
    title: 'Imagem',
    description: 'JPEG, PNG ou WebP, com legenda opcional.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'caption', type: 'string', description: 'Legenda.' },
      { name: 'viewOnce', type: 'boolean', description: 'Visualização única.' },
    ],
    example: {
      body: {
        type: 'image',
        to: '5511988887777',
        media: { url: 'https://exemplo.com/produto.jpg' },
        caption: 'Confira o novo produto',
      },
    },
  },
  {
    type: 'video',
    title: 'Vídeo',
    description: 'MP4 (H.264/AAC). Pode ser enviado como GIF ou vídeo redondo.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'caption', type: 'string', description: 'Legenda.' },
      { name: 'gifPlayback', type: 'boolean', description: 'Exibe como GIF (sem som, em loop).' },
      { name: 'ptv', type: 'boolean', description: 'Recado de vídeo (círculo).' },
      { name: 'viewOnce', type: 'boolean', description: 'Visualização única.' },
    ],
    example: {
      form: {
        type: 'video',
        to: '5511988887777',
        caption: 'Tutorial de instalação',
        file: '@tutorial.mp4',
      },
    },
  },
  {
    type: 'audio',
    title: 'Áudio',
    description:
      'Arquivo de áudio ou mensagem de voz. Para tocar como voz no celular, envie OGG com codec Opus e ptt: true.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'ptt', type: 'boolean', description: 'Envia como mensagem de voz.' },
      { name: 'viewOnce', type: 'boolean', description: 'Visualização única.' },
    ],
    example: {
      body: {
        type: 'audio',
        to: '5511988887777',
        media: { url: 'https://exemplo.com/recado.ogg' },
        ptt: true,
      },
    },
  },
  {
    type: 'document',
    title: 'Documento',
    description: 'Qualquer arquivo (PDF, planilha, ZIP...). Também envia imagens sem compressão.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'fileName', type: 'string', description: 'Nome exibido no WhatsApp.' },
      { name: 'caption', type: 'string', description: 'Legenda.' },
    ],
    example: {
      body: {
        type: 'document',
        to: '5511988887777',
        media: { base64: 'JVBERi0xLjQKJ...', mimetype: 'application/pdf' },
        fileName: 'boleto-dezembro.pdf',
        caption: 'Segue o boleto',
      },
    },
  },
  {
    type: 'file',
    title: 'Arquivo',
    description:
      'O mesmo que "document": envia qualquer arquivo sem compressão. Bom para upload direto em multipart.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'fileName', type: 'string', description: 'Nome exibido no WhatsApp.' },
      { name: 'caption', type: 'string', description: 'Legenda.' },
    ],
    example: {
      form: {
        type: 'file',
        to: '5511988887777',
        caption: 'Relatório do mês',
        file: '@relatorio.xlsx',
      },
    },
  },
  {
    type: 'sticker',
    title: 'Figurinha',
    description: 'Imagem WebP 512×512 (estática ou animada).',
    fields: [toField, ...mediaFields],
    example: {
      body: {
        type: 'sticker',
        to: '5511988887777',
        media: { url: 'https://exemplo.com/figurinha.webp' },
      },
    },
  },
  {
    type: 'location',
    title: 'Localização',
    description: 'Ponto no mapa com nome e endereço opcionais.',
    fields: [
      ...commonFields,
      { name: 'latitude', type: 'number', required: true, description: 'Entre -90 e 90.' },
      { name: 'longitude', type: 'number', required: true, description: 'Entre -180 e 180.' },
      { name: 'name', type: 'string', description: 'Nome do local.' },
      { name: 'address', type: 'string', description: 'Endereço.' },
    ],
    example: {
      body: {
        type: 'location',
        to: '5511988887777',
        latitude: -23.561414,
        longitude: -46.655881,
        name: 'Loja Paulista',
        address: 'Av. Paulista, 1000 - São Paulo/SP',
      },
    },
  },
  {
    type: 'contact',
    title: 'Contato',
    description: 'Um ou mais cartões de contato (vCard).',
    fields: [
      ...commonFields,
      {
        name: 'contacts',
        type: 'object[]',
        required: true,
        description: 'Lista (1 a 20) de { name, phone, organization?, email? }.',
      },
    ],
    example: {
      body: {
        type: 'contact',
        to: '5511988887777',
        contacts: [{ name: 'Suporte Técnico', phone: '5511933334444', organization: 'Tolkien' }],
      },
    },
  },
  {
    type: 'poll',
    title: 'Enquete',
    description: 'Enquete com 2 a 12 opções. Os votos aparecem na listagem de mensagens.',
    fields: [
      ...commonFields,
      { name: 'name', type: 'string', required: true, description: 'Pergunta.' },
      {
        name: 'options',
        type: 'string[]',
        required: true,
        description: '2 a 12 opções, sem repetir.',
      },
      { name: 'multiple', type: 'boolean', description: 'Permite marcar várias opções.' },
    ],
    example: {
      body: {
        type: 'poll',
        to: GROUP,
        name: 'Qual o melhor dia para a reunião?',
        options: ['Segunda', 'Quarta', 'Sexta'],
        multiple: false,
      },
    },
  },
  {
    type: 'reaction',
    title: 'Reação',
    description: 'Reage a uma mensagem com um emoji. Envie emoji vazio ("") para remover.',
    fields: [
      toField,
      { name: 'messageId', type: 'string', required: true, description: 'ID da mensagem.' },
      { name: 'emoji', type: 'string', required: true, description: 'Emoji, ou "" para remover.' },
    ],
    example: {
      body: { type: 'reaction', to: '5511988887777', messageId: '3EB0A1B2C3D4E5F6', emoji: '👍' },
    },
  },
  {
    type: 'edit',
    title: 'Editar',
    description: 'Edita o texto ou a legenda de uma mensagem enviada pela conta (até 15 min).',
    fields: [
      toField,
      { name: 'messageId', type: 'string', required: true, description: 'ID da mensagem enviada.' },
      { name: 'text', type: 'string', required: true, description: 'Novo texto.' },
    ],
    example: {
      body: {
        type: 'edit',
        to: '5511988887777',
        messageId: '3EB0C431C26A1D9F5E21',
        text: 'Olá! Seu pedido #1235 saiu para entrega 🚚',
      },
    },
  },
  {
    type: 'delete',
    title: 'Apagar',
    description: 'Apaga a mensagem para todos (as suas, ou as de outros em grupos onde é admin).',
    fields: [
      toField,
      { name: 'messageId', type: 'string', required: true, description: 'ID da mensagem.' },
    ],
    example: { body: { type: 'delete', to: '5511988887777', messageId: '3EB0C431C26A1D9F5E21' } },
  },
  {
    type: 'forward',
    title: 'Encaminhar',
    description: 'Encaminha uma mensagem salva de um chat para outro.',
    fields: [
      toField,
      {
        name: 'from',
        type: 'string',
        required: true,
        description: 'Chat de origem (número ou JID).',
      },
      {
        name: 'messageId',
        type: 'string',
        required: true,
        description: 'ID da mensagem original.',
      },
    ],
    example: {
      body: { type: 'forward', to: GROUP, from: '5511988887777', messageId: '3EB0A1B2C3D4E5F6' },
    },
  },
  {
    type: 'buttons',
    title: 'Botões',
    description:
      'Texto com até 3 botões de resposta rápida. Quando a pessoa toca, chega uma mensagem com o id do botão (veja "reply" na listagem de mensagens).',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', required: true, description: 'Texto principal.' },
      { name: 'footer', type: 'string', description: 'Rodapé em cinza (até 60 caracteres).' },
      { name: 'header', type: 'object', description: headerDescription },
      {
        name: 'buttons',
        type: 'object[]',
        required: true,
        description: '1 a 3 botões { id, text }. O id volta na resposta.',
      },
    ],
    example: {
      body: {
        type: 'buttons',
        to: '5511988887777',
        text: 'Seu pedido #1234 está pronto. Como prefere receber?',
        footer: 'Loja Tolkien',
        buttons: [
          { id: 'entrega', text: 'Entrega' },
          { id: 'retirada', text: 'Retirar na loja' },
        ],
      },
    },
  },
  {
    type: 'interactive',
    title: 'Botões interativos',
    description:
      'Botões nativos: até 10 respostas rápidas ("reply") OU até 3 ações ("url" abre link, "call" liga, "copy" copia um código, como Pix ou cupom). Não misture os dois grupos: o WhatsApp não exibe.',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', required: true, description: 'Texto principal.' },
      { name: 'footer', type: 'string', description: 'Rodapé em cinza.' },
      { name: 'header', type: 'object', description: headerDescription },
      {
        name: 'buttons',
        type: 'object[]',
        required: true,
        description:
          '{ type: "reply", id, text } | { type: "url", text, url } | { type: "call", text, phone } | { type: "copy", text, code }',
      },
    ],
    example: {
      body: {
        type: 'interactive',
        to: '5511988887777',
        header: { title: 'Pagamento' },
        text: 'Total: R$ 149,90. Pague com Pix ou acesse o boleto.',
        footer: 'Vence em 3 dias',
        buttons: [
          { type: 'copy', text: 'Copiar código Pix', code: '00020126580014BR.GOV.BCB.PIX...' },
          { type: 'url', text: 'Ver boleto', url: 'https://exemplo.com/boleto/1234' },
          { type: 'call', text: 'Falar com atendente', phone: '5511933334444' },
        ],
      },
    },
  },
  {
    type: 'list',
    title: 'Lista',
    description:
      'Botão que abre uma lista de opções em seções (até 10 itens no total). A escolha volta com o id do item.',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', required: true, description: 'Texto principal.' },
      {
        name: 'buttonText',
        type: 'string',
        required: true,
        description: 'Texto do botão que abre a lista (até 20 caracteres).',
      },
      { name: 'title', type: 'string', description: 'Título acima do texto.' },
      { name: 'footer', type: 'string', description: 'Rodapé em cinza.' },
      {
        name: 'sections',
        type: 'object[]',
        required: true,
        description:
          '{ title?, rows: [{ id, title (até 24), description? (até 72) }] }. Ids não podem repetir.',
      },
    ],
    example: {
      body: {
        type: 'list',
        to: '5511988887777',
        title: 'Cardápio',
        text: 'Escolha o seu lanche de hoje 🍔',
        buttonText: 'Ver opções',
        sections: [
          {
            title: 'Lanches',
            rows: [
              { id: 'x-burger', title: 'X-Burger', description: 'Pão, carne, queijo · R$ 25' },
              { id: 'x-salada', title: 'X-Salada', description: 'Com alface e tomate · R$ 28' },
            ],
          },
          {
            title: 'Bebidas',
            rows: [{ id: 'refri', title: 'Refrigerante', description: 'Lata · R$ 6' }],
          },
        ],
      },
    },
  },
  {
    type: 'carousel',
    title: 'Carrossel',
    description:
      'Até 10 cartões deslizáveis, cada um com imagem ou vídeo, texto e até 3 botões (mesmos tipos de "interactive").',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', description: 'Texto acima do carrossel.' },
      { name: 'footer', type: 'string', description: 'Rodapé.' },
      {
        name: 'cards',
        type: 'object[]',
        required: true,
        description:
          '{ image | video: { url | base64 }, title?, body?, footer?, buttons: [...] }. Cada cartão precisa de imagem ou vídeo.',
      },
    ],
    example: {
      body: {
        type: 'carousel',
        to: '5511988887777',
        text: 'Ofertas da semana',
        cards: [
          {
            image: { url: 'https://exemplo.com/tenis.jpg' },
            title: 'Tênis Runner',
            body: 'De R$ 399 por R$ 299',
            buttons: [{ type: 'url', text: 'Comprar', url: 'https://exemplo.com/tenis' }],
          },
          {
            image: { url: 'https://exemplo.com/mochila.jpg' },
            title: 'Mochila Trail',
            body: 'De R$ 249 por R$ 189',
            buttons: [{ type: 'url', text: 'Comprar', url: 'https://exemplo.com/mochila' }],
          },
        ],
      },
    },
  },
  {
    type: 'event',
    title: 'Evento',
    description:
      'Convite de evento com data, local e link de chamada opcionais. Os participantes confirmam presença no WhatsApp.',
    fields: [
      ...commonFields,
      { name: 'name', type: 'string', required: true, description: 'Nome do evento.' },
      { name: 'description', type: 'string', description: 'Descrição.' },
      {
        name: 'startDate',
        type: 'string',
        required: true,
        description: 'Início em ISO 8601, ex.: 2026-12-20T19:00:00-03:00',
      },
      { name: 'endDate', type: 'string', description: 'Fim em ISO 8601 (depois do início).' },
      {
        name: 'location',
        type: 'object',
        description: '{ latitude, longitude, name?, address? }',
      },
      { name: 'call', type: 'string', description: '"audio" ou "video": cria um link de chamada.' },
      { name: 'extraGuestsAllowed', type: 'boolean', description: 'Permite levar acompanhantes.' },
    ],
    example: {
      body: {
        type: 'event',
        to: GROUP,
        name: 'Confraternização de fim de ano',
        description: 'Traga um amigo secreto de até R$ 50 🎁',
        startDate: '2026-12-20T19:00:00-03:00',
        endDate: '2026-12-20T23:00:00-03:00',
        location: {
          latitude: -23.561414,
          longitude: -46.655881,
          name: 'Restaurante Central',
          address: 'Av. Paulista, 1000',
        },
      },
    },
  },
  {
    type: 'album',
    title: 'Álbum',
    description: '2 a 30 fotos e vídeos agrupados numa só mensagem, cada um com legenda opcional.',
    fields: [
      toField,
      { name: 'quotedId', type: 'string', description: 'Responde (cita) esta mensagem.' },
      {
        name: 'items',
        type: 'object[]',
        required: true,
        description: '{ type: "image" | "video", media: { url | base64, mimetype? }, caption? }',
      },
    ],
    example: {
      body: {
        type: 'album',
        to: '5511988887777',
        items: [
          { type: 'image', media: { url: 'https://exemplo.com/sala.jpg' }, caption: 'Sala' },
          { type: 'image', media: { url: 'https://exemplo.com/cozinha.jpg' }, caption: 'Cozinha' },
          { type: 'video', media: { url: 'https://exemplo.com/tour.mp4' } },
        ],
      },
    },
  },
  {
    type: 'pin',
    title: 'Fixar',
    description: 'Fixa uma mensagem no topo do chat por 24 h, 7 dias ou 30 dias; ou desafixa.',
    fields: [
      toField,
      { name: 'messageId', type: 'string', required: true, description: 'ID da mensagem.' },
      {
        name: 'duration',
        type: 'number',
        description: '86400 (24 h), 604800 (7 dias) ou 2592000 (30 dias). Padrão: 7 dias.',
      },
      { name: 'unpin', type: 'boolean', description: 'true para desafixar.' },
    ],
    example: {
      body: { type: 'pin', to: GROUP, messageId: '3EB0C431C26A1D9F5E21', duration: 86400 },
    },
  },
]

/* --------------------------------- Seções --------------------------------- */

export const sections: Section[] = [
  {
    id: 'connections',
    title: 'Conexões',
    icon: 'i-lucide-smartphone',
    description:
      'Cada conexão é um número de WhatsApp pareado. Crie, pareie por QR code ou por código, e controle o ciclo de vida.',
    endpoints: [
      {
        id: 'connections-create',
        method: 'POST',
        path: '/connections',
        title: 'Criar conexão',
        description:
          'Cria uma conexão nova e começa o pareamento. Sem `phone`, devolve o QR code para escanear. Com `phone`, devolve o código de 8 caracteres para digitar no celular.',
        body: [
          {
            name: 'phone',
            type: 'string',
            description:
              'Número com DDI da conta que vai ser conectada. Gera código de pareamento em vez de QR.',
          },
          {
            name: 'wait',
            type: 'boolean',
            description: 'Espera o primeiro QR code antes de responder (até 20 s). Padrão: true.',
          },
          {
            name: 'keepDeletedMessages',
            type: 'boolean',
            description:
              'Manter mensagem deletada: guarda o conteúdo de mensagens apagadas para todos (só marca como apagada). Padrão: true.',
          },
          {
            name: 'keepDataOnLogout',
            type: 'boolean',
            description:
              'Manter dados ao deslogar: contatos, chats, mensagens e mídias continuam salvos depois do logout. Padrão: true.',
          },
          {
            name: 'skipMediaTypes',
            type: '("image" | "video" | "audio" | "document" | "sticker")[]',
            description:
              'Não baixar mídias: tipos que não são baixados para o servidor (a mensagem é salva com media.status "skipped"). Padrão: [] (baixa tudo).',
          },
          {
            name: 'importHistory',
            type: 'boolean',
            description:
              'Coletar histórico antigo: ao parear, importa as mensagens que já estão no celular. false salva só as mensagens a partir da conexão (chats e contatos são importados). Padrão: true.',
          },
          {
            name: 'recordCalls',
            type: 'boolean',
            description:
              'Gravar ligações: grava em disco as ligações feitas ou atendidas pela interface — áudio em WAV estéreo (você à esquerda, o contato à direita) e, nas ligações de vídeo, um MP4 H.264 de cada lado. Avise a outra pessoa (LGPD). Padrão: false.',
          },
          {
            name: 'analyzeCallRecordings',
            type: 'boolean',
            description:
              'Analisar gravações com IA: ao salvar uma gravação, a IA da conexão transcreve e escreve um resumo (evento call.analyzed). Precisa de recordCalls e do provedor de IA. Padrão: false.',
          },
        ],
        example: { body: { phone: '5511999990000', importHistory: false } },
        response: {
          status: 201,
          body: {
            data: {
              ...connection,
              status: 'qr',
              phone: null,
              pushName: null,
              active: true,
              qr: '2@Rk3sQ0a1...,Zx9w...,AbC...',
              qrImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...',
              pairingCode: 'ABCD-EFGH',
            },
          },
        },
        notes: [
          'No celular: Configurações → Dispositivos conectados → Conectar dispositivo → Conectar com número de telefone, e digite o pairingCode.',
          'O QR code expira em segundos e é renovado sozinho: busque o atual em GET /connections/{key}/qr.',
          'Se o código de pareamento falhar, a conexão é criada assim mesmo e a resposta traz um campo "error".',
        ],
      },
      {
        id: 'connections-list',
        method: 'GET',
        path: '/connections',
        title: 'Listar conexões',
        description: 'Todas as conexões, da mais nova para a mais antiga.',
        example: {},
        response: { status: 200, body: { data: [connection] } },
      },
      {
        id: 'connections-show',
        method: 'GET',
        path: '/connections/{key}',
        title: 'Detalhes da conexão',
        description: 'Status, QR atual (se houver) e números do que já foi salvo.',
        pathParams: [keyParam],
        example: {},
        response: {
          status: 200,
          body: {
            data: {
              ...connection,
              stats: {
                individual: 182,
                group: 24,
                community: 2,
                newsletter: 3,
                status: 1,
                messages: 15873,
                contacts: 311,
                calls: 12,
                labels: 4,
                blocked: 2,
                requests: 0,
                pendingMedia: 6,
              },
            },
          },
        },
        notes: [
          'Status possíveis: connecting, qr, open, closed, replaced (aberta em outro lugar), logged_out.',
        ],
      },
      {
        id: 'connections-update',
        method: 'PATCH',
        path: '/connections/{key}',
        title: 'Alterar configurações',
        description:
          'Liga ou desliga as flags de retenção da conexão. Só os campos enviados mudam; valem a partir de agora.',
        pathParams: [keyParam],
        body: [
          {
            name: 'keepDeletedMessages',
            type: 'boolean',
            description:
              'Manter mensagem deletada. Desligada, ao apagar para todos o texto, a mídia e a enquete são descartados e fica só o aviso.',
          },
          {
            name: 'keepDataOnLogout',
            type: 'boolean',
            description:
              'Manter dados ao deslogar. Desligada, o logout (pela tela, pela API ou pelo celular) apaga todos os dados, mas a conexão continua e pode ser pareada de novo.',
          },
          {
            name: 'skipMediaTypes',
            type: '("image" | "video" | "audio" | "document" | "sticker")[]',
            description:
              'Não baixar mídias: tipos que não são baixados para o servidor (a mensagem é salva com media.status "skipped"). Padrão: [] (baixa tudo).',
          },
          {
            name: 'importHistory',
            type: 'boolean',
            description:
              'Coletar histórico antigo. Vale para o próximo pareamento (o histórico só é enviado pelo celular ao parear).',
          },
          {
            name: 'recordCalls',
            type: 'boolean',
            description:
              'Gravar ligações: grava em disco as ligações feitas ou atendidas pela interface — áudio em WAV estéreo (você à esquerda, o contato à direita) e, nas ligações de vídeo, um MP4 H.264 de cada lado. Avise a outra pessoa (LGPD). Padrão: false.',
          },
          {
            name: 'analyzeCallRecordings',
            type: 'boolean',
            description:
              'Analisar gravações com IA: ao salvar uma gravação, a IA da conexão transcreve e escreve um resumo (evento call.analyzed). Precisa de recordCalls e do provedor de IA. Padrão: false.',
          },
        ],
        example: { body: { keepDeletedMessages: false, skipMediaTypes: ['video', 'sticker'] } },
        response: {
          status: 200,
          body: {
            data: {
              ...connection,
              keepDeletedMessages: false,
              skipMediaTypes: ['video', 'sticker'],
            },
          },
        },
      },
      {
        id: 'connections-qr',
        method: 'GET',
        path: '/connections/{key}/qr',
        title: 'QR code atual',
        description: 'O QR code vigente em texto e como imagem (data URL), ou direto como PNG.',
        pathParams: [keyParam],
        query: [
          { name: 'format', type: '"png"', description: 'Responde a imagem PNG em vez de JSON.' },
          {
            name: 'wait',
            type: '1',
            description: 'Se ainda não houver QR, espera o próximo (até 20 s).',
          },
        ],
        example: { query: 'wait=1' },
        response: {
          status: 200,
          body: {
            data: {
              key: KEY,
              status: 'qr',
              qr: '2@Rk3sQ0a1...,Zx9w...,AbC...',
              qrImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...',
            },
          },
        },
        notes: ['Com ?format=png a resposta é a imagem (image/png), pronta para um <img>.'],
      },
      {
        id: 'connections-pairing',
        method: 'POST',
        path: '/connections/{key}/pairing-code',
        title: 'Código de pareamento',
        description: 'Gera um novo código para parear digitando no celular, em vez de escanear.',
        pathParams: [keyParam],
        body: [
          {
            name: 'phone',
            type: 'string',
            required: true,
            description: 'Número com DDI da conta.',
          },
        ],
        example: { body: { phone: '5511999990000' } },
        response: { status: 200, body: { data: { key: KEY, pairingCode: 'ABCD-EFGH' } } },
      },
      {
        id: 'connections-reconnect',
        method: 'POST',
        path: '/connections/{key}/reconnect',
        title: 'Reconectar',
        description:
          'Reabre o socket. Se a conexão estava deslogada, gera um QR code novo para parear de novo.',
        pathParams: [keyParam],
        example: {},
        response: { status: 200, body: { data: { ...connection, status: 'connecting' } } },
      },
      {
        id: 'connections-close',
        method: 'POST',
        path: '/connections/{key}/close',
        title: 'Fechar',
        description:
          'Fecha o socket sem desparear. A conexão volta sozinha quando o servidor reiniciar, ou com /reconnect.',
        pathParams: [keyParam],
        example: {},
        response: {
          status: 200,
          body: { data: { ...connection, status: 'closed', active: false } },
        },
      },
      {
        id: 'connections-logout',
        method: 'POST',
        path: '/connections/{key}/logout',
        title: 'Deslogar',
        description:
          'Desconecta o aparelho. Contatos, chats, mensagens e mídias continuam salvos, a não ser que keepDataOnLogout esteja desligada (aí tudo é apagado e só a conexão fica).',
        pathParams: [keyParam],
        example: {},
        response: {
          status: 200,
          body: {
            data: {
              ...connection,
              status: 'logged_out',
              active: false,
              loggedOutAt: '2026-12-14T15:00:00.000Z',
            },
          },
        },
      },
      {
        id: 'connections-delete',
        method: 'DELETE',
        path: '/connections/{key}',
        title: 'Excluir',
        description:
          'Desconecta e apaga a conexão com todos os dados (banco e mídias em disco). Não pode ser desfeito.',
        pathParams: [keyParam],
        example: {},
        response: { status: 204, note: 'Sem corpo.' },
      },
      {
        id: 'connections-check',
        method: 'POST',
        path: '/connections/{key}/numbers/check',
        title: 'Verificar números',
        description: 'Diz quais números têm WhatsApp e devolve o JID correto de cada um.',
        pathParams: [keyParam],
        body: [
          {
            name: 'numbers',
            type: 'string[]',
            required: true,
            description: '1 a 50 números com DDI.',
          },
        ],
        example: { body: { numbers: ['5511988887777', '5511900000000'] } },
        response: {
          status: 200,
          body: {
            data: [
              { number: '5511988887777', exists: true, jid: JID },
              { number: '5511900000000', exists: false, jid: null },
            ],
          },
        },
      },
      {
        id: 'connections-presence',
        method: 'POST',
        path: '/connections/{key}/presence',
        title: 'Presença',
        description:
          'Mostra "digitando…", "gravando áudio…" num chat, ou a conta como online/offline.',
        pathParams: [keyParam],
        body: [
          {
            name: 'presence',
            type: 'string',
            required: true,
            description: 'available, unavailable, composing, recording ou paused.',
          },
          {
            name: 'to',
            type: 'string',
            description: 'Chat (número ou JID). Obrigatório para composing/recording.',
          },
        ],
        example: { body: { presence: 'composing', to: '5511988887777' } },
        response: { status: 200, body: { data: { presence: 'composing', to: JID } } },
      },
    ],
  },
  {
    id: 'messages',
    title: 'Mensagens',
    icon: 'i-lucide-send',
    description:
      'Um único endpoint envia todos os tipos: o campo `type` escolhe o formato. Mídias podem ir por URL, base64 ou upload multipart.',
    endpoints: [
      {
        id: 'messages-send',
        method: 'POST',
        path: '/connections/{key}/messages',
        title: 'Enviar mensagem',
        description:
          'Envia a mensagem e responde assim que o WhatsApp aceita. O status muda depois (entregue, lida) e aparece na listagem de mensagens.',
        pathParams: [keyParam],
        example: messageVariants[0].example,
        response: { status: 201, body: sentMessage('text') },
        variants: messageVariants,
        notes: [
          'A conexão precisa estar com status "open"; senão a resposta é 409 connection_not_open.',
          'Envie JSON (Content-Type: application/json) ou multipart/form-data quando subir arquivo no campo file.',
          'Limite de arquivo: 100 MB.',
          'Botões, listas e carrossel aparecem nos apps de celular. O WhatsApp Web e o Desktop podem mostrar só o texto ou pedir para abrir no celular, e o WhatsApp pode mudar esse comportamento sem aviso: teste antes de depender deles.',
        ],
      },
      {
        id: 'messages-list',
        method: 'GET',
        path: '/connections/{key}/chats/{jid}/messages',
        title: 'Listar mensagens de um chat',
        description:
          'Mensagens salvas, da mais antiga para a mais nova, com reações, enquetes, quem leu (grupos) e link da mídia.',
        pathParams: [keyParam, jidParam],
        query: [
          {
            name: 'limit',
            type: 'number',
            description: 'Quantas mensagens (1 a 200). Padrão: 50.',
          },
        ],
        example: { params: { jid: GROUP }, query: 'limit=20' },
        response: {
          status: 200,
          body: {
            data: [
              {
                id: '0194c3b0-11aa-7f00-8d3e-5c0a6b2f4e10',
                messageId: '3EB0A1B2C3D4E5F6',
                fromMe: false,
                sender: 'Maria Souza',
                senderJid: JID,
                type: 'imageMessage',
                text: 'Foto da entrega',
                status: null,
                sentAt: '2026-12-14T12:40:03.000Z',
                editedAt: null,
                deletedAt: null,
                quoted: null,
                media: {
                  type: 'image',
                  mime: 'image/jpeg',
                  fileName: null,
                  size: 184322,
                  status: 'downloaded',
                  error: null,
                  url: '/api/v1/media/0194c3b0-11aa-7f00-8d3e-5c0a6b2f4e10',
                },
                views: null,
                reply: null,
                reactionCounts: null,
                reactions: [{ emoji: '❤️', sender: 'Você' }],
                receipts: [],
                poll: null,
              },
              {
                id: '0194c3b1-22bb-7a10-9e4f-6d1b7c3a5f21',
                messageId: '3EB0C431C26A1D9F5E21',
                fromMe: true,
                sender: 'Você',
                senderJid: null,
                type: 'pollCreationMessageV3',
                text: 'Qual o melhor dia para a reunião?',
                status: 3,
                sentAt: '2026-12-14T12:45:10.000Z',
                editedAt: null,
                deletedAt: null,
                quoted: null,
                media: null,
                views: null,
                reply: null,
                reactionCounts: null,
                reactions: [],
                receipts: [
                  {
                    name: 'Maria Souza',
                    deliveredAt: '2026-12-14T12:45:11.000Z',
                    readAt: '2026-12-14T12:46:00.000Z',
                    playedAt: null,
                  },
                ],
                poll: {
                  options: [
                    { name: 'Segunda', votes: 0, voters: [] },
                    { name: 'Quarta', votes: 1, voters: ['Maria Souza'] },
                    { name: 'Sexta', votes: 0, voters: [] },
                  ],
                  totalVoters: 1,
                },
              },
              {
                id: '0194c3b2-33cc-7b20-8f50-7e2c8d4b6a32',
                messageId: '3EB0D7E8F9A0B1C2',
                fromMe: false,
                sender: 'Maria Souza',
                senderJid: JID,
                type: 'buttonsResponseMessage',
                text: 'Retirar na loja',
                status: null,
                sentAt: '2026-12-14T12:50:21.000Z',
                editedAt: null,
                deletedAt: null,
                quoted: {
                  sender: 'Você',
                  text: 'Seu pedido #1234 está pronto. Como prefere receber?',
                },
                media: null,
                views: null,
                reply: {
                  kind: 'buttons',
                  id: 'retirada',
                  text: 'Retirar na loja',
                  quotedId: '3EB0C431C26A1D9F5E21',
                },
                reactionCounts: null,
                reactions: [],
                receipts: [],
                poll: null,
              },
            ],
            meta: { limit: 20, hasMore: true },
          },
        },
        notes: [
          'status: 0 erro, 1 pendente, 2 enviada, 3 entregue, 4 lida, 5 ouvida.',
          'reply: quando a mensagem é a resposta a botões, lista ou mensagem interativa, traz o id da opção escolhida (kind, id, text) e o quotedId da mensagem original. Use o id para decidir o próximo passo do bot.',
          'media.status: pending (baixando), downloaded, skipped (grande demais ou histórico), failed.',
        ],
      },
      {
        id: 'messages-search',
        method: 'GET',
        path: '/connections/{key}/messages/search',
        title: 'Buscar mensagens',
        description:
          'Busca textual em todas as mensagens da conexão (ou de um chat), pelo índice tsvector em português. Resultados mais relevantes primeiro.',
        pathParams: [keyParam],
        query: [
          {
            name: 'q',
            type: 'string',
            required: true,
            description:
              'Termos da busca (2 a 200 caracteres). Aceita "frase exata", -excluir e or. Plural e conjugação são considerados ("boletos" acha "boleto").',
          },
          { name: 'chatJid', type: 'string', description: 'Limita a busca a um chat.' },
          {
            name: 'limit',
            type: 'number',
            description: 'Máximo de resultados (1–200). Padrão: 50.',
          },
        ],
        example: { query: 'q=segunda%20via%20boleto' },
        response: {
          status: 200,
          body: {
            data: [
              {
                id: '0194c3b0-11aa-7f00-8d3e-5c0a6b2f4e10',
                messageId: '3EB0C431C26A1D9F5E21',
                chatJid: JID,
                chatName: 'Maria Souza',
                fromMe: false,
                sender: 'Maria Souza',
                type: 'conversation',
                snippet: 'Oi, preciso da «segunda» «via» do «boleto» de dezembro',
                rank: 0.0991,
                sentAt: '2026-12-14T13:20:05.000Z',
              },
            ],
            meta: { q: 'segunda via boleto', limit: 50 },
          },
        },
        notes: ['snippet: trecho da mensagem com os termos encontrados entre « e ».'],
      },
      {
        id: 'messages-read',
        method: 'POST',
        path: '/connections/{key}/chats/{jid}/read',
        title: 'Marcar chat como lido',
        description: 'Envia a confirmação de leitura das mensagens não lidas e zera o contador.',
        pathParams: [keyParam, jidParam],
        example: { params: { jid: JID } },
        response: { status: 200, body: { data: { chatJid: JID, read: true } } },
      },
      {
        id: 'media-download',
        method: 'GET',
        path: '/media/{id}',
        title: 'Baixar mídia',
        description:
          'Arquivo de uma mensagem já baixado para o servidor (o `media.url` da listagem).',
        pathParams: [
          { name: 'id', type: 'uuid', required: true, description: 'O `id` da mensagem.' },
        ],
        query: [
          {
            name: 'download',
            type: '1',
            description: 'Força o download (Content-Disposition: attachment).',
          },
        ],
        example: { params: { id: '0194c3b0-11aa-7f00-8d3e-5c0a6b2f4e10' } },
        response: {
          status: 200,
          note: 'O arquivo, com o Content-Type original. Aceita Range (streaming).',
        },
      },
    ],
  },
  {
    id: 'chats',
    title: 'Chats',
    icon: 'i-lucide-messages-square',
    description: 'Conversas, grupos, comunidades e canais salvos de uma conexão.',
    endpoints: [
      {
        id: 'chats-list',
        method: 'GET',
        path: '/connections/{key}/chats',
        title: 'Listar chats',
        description: 'Até 300 chats, fixados primeiro e depois pela última mensagem.',
        pathParams: [keyParam],
        query: [
          {
            name: 'type',
            type: 'string',
            description: 'all, individual, group, community, newsletter ou status.',
          },
          { name: 'search', type: 'string', description: 'Busca por nome ou número.' },
        ],
        example: { query: 'type=group' },
        response: {
          status: 200,
          body: {
            data: [
              {
                jid: GROUP,
                type: 'group',
                name: 'Equipe Comercial',
                unreadCount: 3,
                archived: false,
                pinned: true,
                muted: false,
                lastMessageAt: '2026-12-14T12:45:10.000Z',
                communityJid: null,
                lastMessage: {
                  text: 'Qual o melhor dia para a reunião?',
                  type: 'pollCreationMessageV3',
                  mediaType: null,
                  fromMe: true,
                },
              },
            ],
          },
        },
      },
      {
        id: 'chats-show',
        method: 'GET',
        path: '/connections/{key}/chats/{jid}',
        title: 'Detalhes do chat',
        description:
          'Dados do chat com participantes, configurações do grupo, comunidade e etiquetas.',
        pathParams: [keyParam, jidParam],
        example: { params: { jid: GROUP } },
        response: {
          status: 200,
          body: {
            data: {
              jid: GROUP,
              type: 'group',
              name: 'Equipe Comercial',
              unreadCount: 3,
              description: 'Avisos e metas do time',
              group: {
                isCommunity: false,
                adminsOnlySend: false,
                adminsOnlyEdit: true,
                size: 18,
                createdAt: '2025-03-02T10:00:00.000Z',
              },
              newsletter: null,
              participants: [
                { jid: '5511999990000@s.whatsapp.net', name: 'Atendimento', role: 'superadmin' },
                { jid: JID, name: 'Maria Souza', role: 'member' },
              ],
              community: null,
              communityGroups: [],
              labels: [{ id: '3', name: 'Clientes VIP', color: 4 }],
            },
          },
        },
      },
      {
        id: 'chats-update',
        method: 'PATCH',
        path: '/connections/{key}/chats/{jid}',
        title: 'Utilização de IA',
        description:
          'Liga ou desliga a IA no chat: com ela ligada, cada mensagem recebida é respondida automaticamente pelo provedor de IA da conexão.',
        pathParams: [keyParam, jidParam],
        body: [
          {
            name: 'aiEnabled',
            type: 'boolean',
            required: true,
            description: 'true liga, false desliga.',
          },
        ],
        example: { params: { jid: JID }, body: { aiEnabled: true } },
        response: {
          status: 200,
          body: { data: { jid: JID, type: 'individual', name: 'Maria Souza', aiEnabled: true } },
        },
        notes: [
          'Precisa de um provedor configurado em PUT /connections/{key}/ai.',
          'Só conversas individuais e grupos são respondidos. Mensagens seguidas (em ~4 s) recebem uma resposta só.',
        ],
      },
    ],
  },
  {
    id: 'ai',
    title: 'Inteligência artificial',
    icon: 'i-lucide-bot',
    description:
      'Provedor de IA de cada conexão: Claude (Anthropic), ChatGPT (OpenAI), qualquer API no formato da OpenAI ou uma IA local por HOST e PORT. Usado nos chats com "Utilização de IA" ligada.',
    endpoints: [
      {
        id: 'ai-show',
        method: 'GET',
        path: '/connections/{key}/ai',
        title: 'Ver provedor',
        description:
          'Configuração atual, ou null. A chave da API nunca é devolvida (só hasApiKey).',
        pathParams: [keyParam],
        example: {},
        response: {
          status: 200,
          body: {
            data: {
              provider: 'anthropic',
              model: 'claude-opus-5-5',
              hasApiKey: true,
              baseUrl: null,
              host: null,
              port: null,
              systemPrompt: 'Você é o atendente da Loja Exemplo...',
              contextMessages: 20,
              maxTokens: 1024,
              transcriptionModel: null,
              transcriptionBaseUrl: null,
              hasTranscriptionApiKey: false,
              callAnalysisPrompt: null,
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
          },
        },
      },
      {
        id: 'ai-update',
        method: 'PUT',
        path: '/connections/{key}/ai',
        title: 'Configurar provedor',
        description: 'Cria ou substitui o provedor de IA da conexão.',
        pathParams: [keyParam],
        body: [
          {
            name: 'provider',
            type: '"anthropic" | "openai" | "compatible" | "local"',
            required: true,
            description:
              'anthropic: Claude. openai: ChatGPT. compatible: outra API no formato da OpenAI (baseUrl). local: IA local no formato da OpenAI (host + port).',
          },
          { name: 'model', type: 'string', required: true, description: 'Nome do modelo.' },
          {
            name: 'apiKey',
            type: 'string | null',
            description:
              'Obrigatória para anthropic e openai. Ausente mantém a salva; null apaga. Guardada criptografada.',
          },
          {
            name: 'baseUrl',
            type: 'string',
            description:
              'compatible: URL base terminando em /v1 (ex.: https://openrouter.ai/api/v1).',
          },
          {
            name: 'host',
            type: 'string',
            description: 'local: endereço do servidor (ex.: 192.168.0.10).',
          },
          {
            name: 'port',
            type: 'number',
            description: 'local: porta (Ollama 11434, LM Studio 1234).',
          },
          {
            name: 'systemPrompt',
            type: 'string | null',
            description: 'Instruções para a IA. Vazio usa uma instrução padrão em português.',
          },
          {
            name: 'contextMessages',
            type: 'number',
            description: 'Mensagens anteriores enviadas como contexto (1–100). Padrão: 20.',
          },
          {
            name: 'maxTokens',
            type: 'number',
            description: 'Limite de tokens da resposta (64–16000). Padrão: 1024.',
          },
          {
            name: 'transcriptionBaseUrl',
            type: 'string | null',
            description:
              'Análise de ligações: URL base de um endpoint /audio/transcriptions no formato da OpenAI. Vazio usa a do provedor; obrigatória com Anthropic (que não transcreve áudio).',
          },
          {
            name: 'transcriptionModel',
            type: 'string | null',
            description: 'Modelo de transcrição. Padrão: whisper-1.',
          },
          {
            name: 'transcriptionApiKey',
            type: 'string | null',
            description:
              'Chave da transcrição (criptografada). Vazio mantém a salva; null apaga. Com URL própria, a chave do provedor nunca é enviada para ela.',
          },
          {
            name: 'callAnalysisPrompt',
            type: 'string | null',
            description:
              'Instruções próprias para a análise das ligações. Vazio usa resumo, assuntos, tom, pedidos, próximos passos e resultado.',
          },
        ],
        example: {
          body: { provider: 'local', model: 'llama3.1', host: '192.168.0.10', port: 11434 },
        },
        response: {
          status: 200,
          body: {
            data: {
              provider: 'local',
              model: 'llama3.1',
              hasApiKey: false,
              baseUrl: null,
              host: '192.168.0.10',
              port: 11434,
              systemPrompt: null,
              contextMessages: 20,
              maxTokens: 1024,
              transcriptionModel: null,
              transcriptionBaseUrl: null,
              hasTranscriptionApiKey: false,
              callAnalysisPrompt: null,
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
          },
        },
        notes: [
          'IA local: chamamos http://HOST:PORT/v1/chat/completions. O servidor precisa ser alcançável a partir deste servidor.',
        ],
      },
      {
        id: 'ai-test',
        method: 'POST',
        path: '/connections/{key}/ai/test',
        title: 'Testar provedor',
        description: 'Manda uma mensagem curta à IA configurada e devolve a resposta.',
        pathParams: [keyParam],
        example: {},
        response: { status: 200, body: { data: { reply: 'ok' } } },
      },
      {
        id: 'ai-delete',
        method: 'DELETE',
        path: '/connections/{key}/ai',
        title: 'Remover provedor',
        description: 'Apaga a configuração e desliga a IA em todos os chats da conexão.',
        pathParams: [keyParam],
        example: {},
        response: { status: 204, note: 'Sem corpo.' },
      },
    ],
  },
  {
    id: 'calls',
    title: 'Ligações de voz e vídeo',
    description:
      'Faça, atenda e encerre ligações. Estas rotas devolvem um token; com ele o seu sistema abre o WebSocket da chamada para enviar e receber o áudio e o vídeo (veja "WebSocket das ligações" abaixo). Chamadas recebidas chegam pelo Pub/Sub (call.incoming) ou pela listagem.',
    icon: 'i-lucide-phone',
    endpoints: [
      {
        id: 'calls-place',
        method: 'POST',
        path: '/connections/{key}/calls',
        title: 'Ligar',
        description:
          'Liga para um contato. Abra o WebSocket com o socketUrl devolvido em até 20 s: sem cliente ligado à mídia, a chamada é encerrada.',
        pathParams: [keyParam],
        body: [
          {
            ...toField,
            description:
              'Número com DDI (ex.: 5511988887777) ou JID do contato. Ligações em grupo não são suportadas.',
          },
          { name: 'video', type: 'boolean', description: 'Ligação de vídeo. Padrão: false.' },
        ],
        example: { body: { to: '5511988887777', video: false } },
        response: { status: 201, body: { data: callGrant } },
        notes: [
          'O token vale 60 s e só uma vez. Para reabrir o WebSocket (ex.: caiu a rede), peça outro em /token.',
        ],
      },
      {
        id: 'calls-list',
        method: 'GET',
        path: '/connections/{key}/calls',
        title: 'Chamadas tocando e em andamento',
        description:
          'Chamadas recebidas esperando resposta (ringing) e chamadas no ar (active). Recebidas não atendidas somem depois de 90 s.',
        pathParams: [keyParam],
        example: {},
        response: {
          status: 200,
          body: {
            data: {
              enabled: true,
              ringing: [
                {
                  id: 'A1B2C3D4E5F60718293A4B5C6D7E8F90',
                  key: KEY,
                  peerJid: JID,
                  peerName: 'Maria',
                  isVideo: true,
                  isGroup: false,
                  at: '2026-12-16T14:00:00.000Z',
                },
              ],
              active: [callInfo],
            },
          },
        },
      },
      {
        id: 'calls-show',
        method: 'GET',
        path: '/connections/{key}/calls/{callId}',
        title: 'Estado da chamada',
        description: 'Uma chamada em andamento. Encerradas respondem 404 call_not_found.',
        pathParams: [keyParam, callIdParam],
        example: { params: { callId: CALL_ID } },
        response: { status: 200, body: { data: callInfo } },
      },
      {
        id: 'calls-answer',
        method: 'POST',
        path: '/connections/{key}/calls/{callId}/answer',
        title: 'Atender',
        description: 'Atende uma chamada que está tocando e devolve o token do WebSocket.',
        pathParams: [keyParam, callIdParam],
        body: [
          {
            name: 'video',
            type: 'boolean',
            description: 'Liga a câmera ao atender (só em chamadas de vídeo). Padrão: false.',
          },
        ],
        example: { params: { callId: CALL_ID }, body: { video: true } },
        response: {
          status: 200,
          body: {
            data: {
              ...callGrant,
              call: { ...callInfo, direction: 'incoming', isVideo: true, sendingVideo: true },
            },
          },
        },
      },
      {
        id: 'calls-reject',
        method: 'POST',
        path: '/connections/{key}/calls/{callId}/reject',
        title: 'Recusar',
        description: 'Recusa, em todos os aparelhos da conta, uma chamada que está tocando.',
        pathParams: [keyParam, callIdParam],
        example: { params: { callId: CALL_ID } },
        response: { status: 200, body: { data: { rejected: true } } },
      },
      {
        id: 'calls-hangup',
        method: 'POST',
        path: '/connections/{key}/calls/{callId}/hangup',
        title: 'Desligar',
        description:
          'Encerra uma chamada em andamento. Também dá para desligar pelo próprio WebSocket.',
        pathParams: [keyParam, callIdParam],
        example: { params: { callId: CALL_ID } },
        response: { status: 200, body: { data: { ended: true } } },
      },
      {
        id: 'calls-token',
        method: 'POST',
        path: '/connections/{key}/calls/{callId}/token',
        title: 'Novo token do WebSocket',
        description:
          'Gera outro token para (re)abrir o WebSocket de uma chamada em andamento. Uma conexão nova substitui a anterior.',
        pathParams: [keyParam, callIdParam],
        example: { params: { callId: CALL_ID } },
        response: { status: 200, body: { data: callGrant } },
      },
    ],
  },
]

/* ----------------------- WebSocket das ligações ----------------------- */

export const CALL_SOCKET_PATH = '/calls/ws'

export const callSocketControl: { direction: string; message: string; description: string }[] = [
  {
    direction: 'cliente → servidor',
    message: '{ "type": "mute", "muted": true }',
    description: 'Silencia (ou volta) o seu microfone.',
  },
  {
    direction: 'cliente → servidor',
    message: '{ "type": "camera", "on": true }',
    description: 'Liga ou desliga o seu vídeo (também transforma uma ligação de voz em vídeo).',
  },
  {
    direction: 'cliente → servidor',
    message: '{ "type": "accept-video" }',
    description: 'Aceita o pedido do contato para passar a ligação para vídeo.',
  },
  {
    direction: 'cliente → servidor',
    message: '{ "type": "keyframe" }',
    description: 'Pede um keyframe do vídeo do contato (ex.: o decodificador perdeu imagens).',
  },
  {
    direction: 'cliente → servidor',
    message: '{ "type": "hangup" }',
    description: 'Desliga a chamada.',
  },
  {
    direction: 'servidor → cliente',
    message: '{ "type": "call", "call": { ... } }',
    description:
      'Estado da chamada (mesmo formato de GET /calls/{callId}). Vem ao conectar e a cada mudança.',
  },
  {
    direction: 'servidor → cliente',
    message: '{ "type": "keyframe" }',
    description: 'Envie um keyframe (com SPS/PPS) no próximo quadro de vídeo.',
  },
  {
    direction: 'servidor → cliente',
    message: '{ "type": "video-upgrade-request" }',
    description: 'O contato quer passar para vídeo: responda com accept-video ou ignore.',
  },
  {
    direction: 'servidor → cliente',
    message: '{ "type": "peer-video", "state": "enabled" }',
    description: 'O contato ligou, pausou ou desligou a câmera.',
  },
  {
    direction: 'servidor → cliente',
    message: '{ "type": "error", "message": "..." }',
    description: 'Um comando falhou. A chamada continua.',
  },
  {
    direction: 'servidor → cliente',
    message: '{ "type": "ended", "reason": "peer", "detail": null, "durationSeconds": 42 }',
    description: 'A chamada acabou; o servidor fecha o WebSocket em seguida (código 1000).',
  },
]

export const callSocketCloseCodes: { code: number; description: string }[] = [
  { code: 1000, description: 'Chamada encerrada.' },
  { code: 4000, description: 'Outro cliente abriu o WebSocket desta chamada e assumiu.' },
  { code: 4001, description: 'Token inválido, vencido, já usado, ou a chamada já acabou.' },
]

export function callSocketNodeExample(baseUrl: string) {
  return [
    `import WebSocket from 'ws'`,
    ``,
    `const API = '${baseUrl}'`,
    `const headers = { Authorization: \`Bearer \${process.env.API_KEY}\`, 'Content-Type': 'application/json' }`,
    ``,
    `// 1. Liga (ou atende: POST /connections/{key}/calls/{callId}/answer)`,
    `const response = await fetch(\`\${API}/connections/${KEY}/calls\`, {`,
    `  method: 'POST',`,
    `  headers,`,
    `  body: JSON.stringify({ to: '5511988887777' }),`,
    `})`,
    `const { data } = await response.json()`,
    ``,
    `// 2. Abre a mídia em até 20 s`,
    `const ws = new WebSocket(data.socketUrl)`,
    ``,
    `ws.on('message', (message, isBinary) => {`,
    `  if (!isBinary) {`,
    `    const event = JSON.parse(message.toString())`,
    `    if (event.type === 'call') console.log('status:', event.call.status)`,
    `    if (event.type === 'ended') console.log('fim:', event.reason, event.durationSeconds)`,
    `    return`,
    `  }`,
    `  if (message[0] === 1) {`,
    `    const pcm = message.subarray(1) // 960 amostras s16le, 16 kHz, mono (60 ms)`,
    `    // ...toque, grave ou mande para a sua IA de voz`,
    `  }`,
    `})`,
    ``,
    `// 3. Envia o seu áudio: um quadro de 60 ms por mensagem, no ritmo real`,
    `function sendAudio(pcm /* Int16Array(960) */) {`,
    `  const frame = Buffer.alloc(1 + 1920)`,
    `  frame[0] = 1`,
    `  Buffer.from(pcm.buffer, pcm.byteOffset, 1920).copy(frame, 1)`,
    `  if (ws.readyState === WebSocket.OPEN) ws.send(frame)`,
    `}`,
    ``,
    `// Desligar: ws.send(JSON.stringify({ type: 'hangup' }))`,
  ].join('\n')
}

export function callSocketAuthExample(baseUrl: string) {
  const ws = baseUrl.replace(/^http/, 'ws')
  return [
    `# Com o token das rotas de ligação (funciona até no navegador)`,
    `${ws}${CALL_SOCKET_PATH}?token=<token>`,
    ``,
    `# Ou direto com a chave da API, de servidor para servidor`,
    `${ws}${CALL_SOCKET_PATH}?callId=<callId>&key=<key>`,
    `Authorization: Bearer <API_KEY>`,
  ].join('\n')
}

/* --------------------------------- Erros ---------------------------------- */

export const errorCodes: { code: string; status: number; description: string }[] = [
  { code: 'unauthorized', status: 401, description: 'Chave da API ausente ou inválida.' },
  { code: 'api_disabled', status: 503, description: 'API_KEY não está definida no servidor.' },
  { code: 'validation_error', status: 422, description: 'Campos inválidos; veja `details`.' },
  { code: 'invalid_message_type', status: 400, description: 'Valor de `type` não suportado.' },
  {
    code: 'invalid_request',
    status: 400,
    description: 'Pedido incoerente (ex.: mídia sem origem).',
  },
  { code: 'connection_not_found', status: 404, description: 'Não existe conexão com essa key.' },
  {
    code: 'connection_locked',
    status: 409,
    description: 'A conexão está aberta em outra instância do servidor.',
  },
  {
    code: 'connection_not_open',
    status: 409,
    description: 'A conexão não está aberta para enviar.',
  },
  {
    code: 'already_paired',
    status: 409,
    description: 'A conexão já está pareada com um aparelho.',
  },
  {
    code: 'number_not_on_whatsapp',
    status: 404,
    description: 'O número de destino não tem WhatsApp.',
  },
  {
    code: 'message_not_found',
    status: 404,
    description: 'Mensagem não encontrada no chat informado.',
  },
  { code: 'chat_not_found', status: 404, description: 'Chat não encontrado.' },
  { code: 'qr_not_available', status: 404, description: 'Não há QR code no momento.' },
  { code: 'media_not_found', status: 404, description: 'Mídia não baixada ou arquivo ausente.' },
  {
    code: 'call_not_found',
    status: 404,
    description: 'Chamada não está tocando nem em andamento nesta conexão.',
  },
  {
    code: 'calls_disabled',
    status: 503,
    description: 'Ligações desligadas no servidor (WHATSAPP_CALLS_ENABLED=false).',
  },
  { code: 'route_not_found', status: 404, description: 'Rota inexistente.' },
  { code: 'timeout', status: 504, description: 'O WhatsApp não respondeu a tempo.' },
  { code: 'internal_error', status: 500, description: 'Erro inesperado no servidor.' },
]

/* ---------------------------- Geração de código ---------------------------- */

const fillPath = (path: string, params: Record<string, string> = {}) =>
  path
    .replace('{key}', params.key ?? KEY)
    .replace('{jid}', encodeURIComponent(params.jid ?? JID))
    .replace('{id}', params.id ?? '')
    .replace('{callId}', params.callId ?? CALL_ID)

export function exampleUrl(baseUrl: string, endpoint: Endpoint, example: Example) {
  const query = example.query ? `?${example.query}` : ''
  return `${baseUrl}${fillPath(endpoint.path, example.params)}${query}`
}

export function curlExample(baseUrl: string, endpoint: Endpoint, example: Example) {
  const lines = [`curl -X ${endpoint.method} "${exampleUrl(baseUrl, endpoint, example)}"`]
  lines.push(`  -H "Authorization: Bearer $API_KEY"`)
  if (example.form) {
    for (const [name, value] of Object.entries(example.form)) {
      lines.push(`  -F "${name}=${value}"`)
    }
  } else if (example.body) {
    lines.push(`  -H "Content-Type: application/json"`)
    const json = JSON.stringify(example.body, null, 2).replaceAll("'", "'\\''")
    lines.push(`  -d '${json}'`)
  }
  return lines.join(' \\\n')
}

export function fetchExample(baseUrl: string, endpoint: Endpoint, example: Example) {
  const url = exampleUrl(baseUrl, endpoint, example)
  const indent = (text: string) => text.replaceAll('\n', '\n  ')

  if (example.form) {
    const appends = Object.entries(example.form)
      .map(([name, value]) =>
        value.startsWith('@')
          ? `form.append('${name}', arquivo) // File/Blob, ex.: input.files[0]`
          : `form.append('${name}', ${JSON.stringify(value)})`
      )
      .join('\n')
    return `const form = new FormData()
${appends}

const response = await fetch('${url}', {
  method: '${endpoint.method}',
  headers: { Authorization: \`Bearer \${API_KEY}\` },
  body: form,
})
const data = await response.json()`
  }

  const headers = example.body
    ? `{
    Authorization: \`Bearer \${API_KEY}\`,
    'Content-Type': 'application/json',
  }`
    : '{ Authorization: `Bearer ${API_KEY}` }'
  const body = example.body
    ? `\n  body: JSON.stringify(${indent(JSON.stringify(example.body, null, 2))}),`
    : ''
  const parse =
    endpoint.response.status === 204
      ? '// 204: sem corpo'
      : endpoint.response.body === undefined
        ? 'const blob = await response.blob()'
        : 'const data = await response.json()'

  return `const response = await fetch('${url}', {
  method: '${endpoint.method}',
  headers: ${headers},${body}
})
${parse}`
}

/* -------------------------------------------------------------------------- */
/* Tempo real (Redis Pub/Sub)                                                 */
/* -------------------------------------------------------------------------- */

export type PubSubEvent = { event: string; description: string; data: string }

export const pubsubEvents: { group: string; events: PubSubEvent[] }[] = [
  {
    group: 'Conexão',
    events: [
      {
        event: 'connection.update',
        description: 'Status mudou (qr, connecting, open, closed, logged_out, replaced).',
        data: '{ status, previous, jid, phone, pushName, reconnect }',
      },
      {
        event: 'connection.qr',
        description: 'Novo QR code para parear (troca a cada ~20 s).',
        data: '{ qr }',
      },
      {
        event: 'connection.reconnecting',
        description: 'A conexão caiu e a reconexão automática foi agendada.',
        data: '{ attempt, delayMs, nextAttemptAt, reason }',
      },
    ],
  },
  {
    group: 'Mensagens',
    events: [
      {
        event: 'messages.upsert',
        description:
          'Mensagens novas, recebidas ou enviadas (inclusive pelo celular). Respostas a botões e listas trazem `reply`.',
        data: '[{ messageId, chatJid, chatType, fromMe, senderJid, pushName, type, text, status, quotedId, sentAt, media, pollOptions, reply, upsertType, raw }]',
      },
      {
        event: 'messages.update',
        description:
          'Status (1 pendente → 4 lida, 5 ouvida), apagada, editada ou votos de enquete.',
        data: '[{ chatJid, messageId, fromMe, status?, deleted?, editedText?, pollVotes? }]',
      },
      {
        event: 'messages.delete',
        description: 'Mensagens removidas, ou a conversa inteira limpa (`all: true`).',
        data: '{ all, chatJid } | { all, keys: [{ chatJid, messageId, fromMe }] }',
      },
      {
        event: 'messages.reaction',
        description: 'Reação adicionada, trocada ou removida.',
        data: '[{ chatJid, messageId, senderJid, emoji, removed }]',
      },
      {
        event: 'messages.receipt',
        description: 'Recibo por pessoa (grupos): entregue, lida, reproduzida.',
        data: '[{ chatJid, messageId, userJid, deliveredAt, readAt, playedAt }]',
      },
      {
        event: 'media.downloaded',
        description: 'A mídia foi salva em disco e já pode ser baixada pela API.',
        data: '{ id, messageId, chatJid, mediaType, mimetype, fileName, size, status, url }',
      },
      {
        event: 'media.failed',
        description:
          'O download falhou depois de todas as tentativas, ou foi ignorado pelo tamanho.',
        data: '{ id, messageId, chatJid, mediaType, status, error }',
      },
    ],
  },
  {
    group: 'Chats e contatos',
    events: [
      {
        event: 'chats.upsert / chats.update',
        description: 'Chat criado ou alterado. Só vêm os campos que mudaram.',
        data: '[{ jid, type, name?, unreadCount?, archived?, pinned?, muteEndTime?, readOnly?, conversationTimestamp? }]',
      },
      { event: 'chats.delete', description: 'Chats apagados.', data: '[jid]' },
      {
        event: 'contacts.upsert / contacts.update',
        description: 'Contato novo ou alterado.',
        data: '[{ jid, lid, phoneNumber, name, notify, verifiedName, imgUrl }]',
      },
      {
        event: 'presence.update',
        description: 'Digitando, gravando, online ou offline (não fica salvo).',
        data: '{ chatJid, presences: [{ jid, presence, lastSeen }] }',
      },
      {
        event: 'blocklist.update',
        description: 'Contatos bloqueados ou desbloqueados.',
        data: '{ type: "add" | "remove" | "set", jids }',
      },
      {
        event: 'call',
        description: 'Chamada recebida, aceita, recusada ou encerrada.',
        data: '[{ id, chatJid, from, groupJid, isVideo, isGroup, status, offline, date }]',
      },
    ],
  },
  {
    group: 'Ligações pela API e pela interface',
    events: [
      {
        event: 'call.incoming',
        description: 'Chamada tocando que pode ser atendida pela API (POST .../calls/{id}/answer).',
        data: '{ id, from, callerPn, name, isVideo, isGroup, groupJid }',
      },
      {
        event: 'call.state',
        description: 'A chamada atendida ou feita aqui mudou de status (ringing, active...).',
        data: '{ id, status, direction, peer }',
      },
      {
        event: 'call.ended',
        description: 'A chamada atendida ou feita aqui terminou.',
        data: '{ id, direction, peer, reason, detail, durationSeconds }',
      },
      {
        event: 'call.recorded',
        description: 'A gravação da chamada foi salva (conexões com recordCalls).',
        data: '{ id, direction, peer, durationSeconds, size, video }',
      },
    ],
  },
  {
    group: 'Grupos, etiquetas e canais',
    events: [
      {
        event: 'groups.upsert / groups.update',
        description: 'Grupo ou comunidade criado ou alterado (metadados do WhatsApp).',
        data: '[{ id, subject, desc, owner, announce, restrict, ... }]',
      },
      {
        event: 'groups.participants',
        description: 'Participantes adicionados, removidos, promovidos ou rebaixados.',
        data: '{ groupJid, action, author, participants: [{ jid, phoneNumber, admin }] }',
      },
      {
        event: 'groups.join_request',
        description: 'Pedido para entrar no grupo (criado, aprovado, recusado).',
        data: '{ groupJid, participantJid, participantPn, action, method, author }',
      },
      {
        event: 'labels.edit / labels.association',
        description: 'Etiqueta (WhatsApp Business) criada ou alterada, ou aplicada a um chat.',
        data: '{ id, name, color, ... } | { action, type, chatId, labelId, messageId? }',
      },
      {
        event: 'newsletter.view / newsletter.reaction',
        description: 'Visualizações e reações em mensagens de canais.',
        data: '{ id, server_id, ... }',
      },
      {
        event: 'history.sync',
        description: 'Um lote do histórico chegou (só os totais; os dados vão para o banco).',
        data: '{ chats, contacts, messages, syncType, progress, isLatest }',
      },
    ],
  },
]

export const pubsubEnvelopeExample = JSON.stringify(
  {
    id: '0194c3b0-12aa-7f00-8c3e-5b6a7d8e9f01',
    event: 'messages.upsert',
    sessionKey: KEY,
    timestamp: '2026-12-14T13:20:05.412Z',
    data: [
      {
        messageId: '3EB0C431D5A7B2F1E9A4',
        chatJid: JID,
        chatType: 'user',
        fromMe: false,
        senderJid: JID,
        pushName: 'Maria',
        type: 'conversation',
        text: 'Oi! Vocês abrem amanhã?',
        status: null,
        quotedId: null,
        sentAt: '2026-12-14T13:20:04.000Z',
        media: null,
        pollOptions: null,
        reply: null,
        upsertType: 'notify',
        raw: { key: { remoteJid: JID, fromMe: false, id: '3EB0C431D5A7B2F1E9A4' }, message: {} },
      },
    ],
  },
  null,
  2
)

export function pubsubCliExample(prefix: string) {
  return [
    `# Tudo, de todas as conexões`,
    `redis-cli SUBSCRIBE ${prefix}:events`,
    ``,
    `# Tudo de uma conexão`,
    `redis-cli PSUBSCRIBE "${prefix}:${KEY}:*"`,
    ``,
    `# Só mensagens novas, de qualquer conexão`,
    `redis-cli PSUBSCRIBE "${prefix}:*:messages.upsert"`,
  ].join('\n')
}

export function pubsubNodeExample(prefix: string) {
  return [
    `import Redis from 'ioredis'`,
    ``,
    `// Uma conexão em modo inscrição não pode rodar outros comandos.`,
    `const sub = new Redis(process.env.REDIS_URL)`,
    ``,
    `await sub.psubscribe('${prefix}:*:messages.upsert', '${prefix}:*:connection.update')`,
    ``,
    `sub.on('pmessage', (_pattern, channel, payload) => {`,
    `  const { event, sessionKey, data } = JSON.parse(payload)`,
    ``,
    `  if (event === 'messages.upsert') {`,
    `    for (const message of data) {`,
    `      if (!message.fromMe) console.log(sessionKey, message.chatJid, message.text)`,
    `    }`,
    `  }`,
    `  if (event === 'connection.update') console.log(sessionKey, 'agora está', data.status)`,
    `})`,
  ].join('\n')
}
