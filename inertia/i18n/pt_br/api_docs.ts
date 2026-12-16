import type { Translation } from '../index'
import type en from '../en/api_docs'

const apiDocs: Translation<typeof en> = {
  apiDocs: {
    title: 'API REST',
    nav: {
      gettingStarted: 'Começando',
      auth: 'Autenticação',
      errors: 'Erros',
      realtime: 'Tempo real (Pub/Sub)',
      callSocket: 'WebSocket das ligações',
    },
    intro: {
      title: 'API do WhatsApp',
      description:
        'Crie conexões, envie todos os tipos de mensagem e leia chats e mensagens por HTTP. As requisições e respostas são JSON (mídias também podem subir em multipart/form-data).',
      disabledTitle: 'A API está desligada',
      disabledDescription:
        'Defina API_KEY no .env e reinicie o servidor. Até lá, toda requisição recebe 503 api_disabled.',
      baseUrl: 'URL base',
      active: 'Ativa',
      off: 'Desligada',
      version: 'Versão',
      versionDescription: 'v1 · todas as datas em ISO 8601 (UTC)',
      quickStart: 'Início rápido',
      quickStartKey: 'sua-chave',
      quickStartCreate: '# 1. Crie a conexão (devolve a key e o QR code)',
      quickStartQr: '# 2. Mostre o QR para escanear no celular',
      quickStartSend: '# 3. Quando o status for "open", envie uma mensagem',
      quickStartText: 'Olá!',
    },
    auth: {
      description:
        'Envie a chave definida em `API_KEY` no `.env` em todas as requisições, de uma das formas abaixo. Ela dá acesso total à API: guarde no servidor, nunca no navegador ou no app do cliente.',
      header: 'Cabeçalho (recomendado)',
      alternative: 'Alternativa',
    },
    errors: {
      description:
        'Toda falha responde com o status HTTP adequado e o mesmo formato. Use o `code` para tratar o erro; a `message` é para pessoas.',
      example: 'Exemplo: 422',
      exampleMessage: 'Dados inválidos',
      when: 'Quando',
    },
    realtime: {
      title: 'Tempo real (Redis Pub/Sub)',
      description:
        'Tudo o que acontece no WhatsApp é publicado no Redis do servidor assim que é salvo, para outros sistemas reagirem na hora sem consultar a API. Inscreva-se no mesmo Redis (`REDIS_HOST`/`REDIS_PORT`). O Pub/Sub não guarda nada: só recebe quem estiver inscrito no momento; para o que passou, use a API.',
      disabledTitle: 'Pub/Sub desligado',
      disabledDescription: 'Defina WHATSAPP_PUBSUB_ENABLED=true no .env e reinicie o servidor.',
      channel: 'Canal',
      receives: 'O que recebe',
      allEvents: 'Todos os eventos de todas as conexões.',
      eventPlaceholder: 'evento',
      oneEvent: 'Um evento de uma conexão. Use PSUBSCRIBE com `*` no lugar da key ou do evento.',
      envelope: 'Formato de toda mensagem',
    },
    callSocket: {
      description:
        'O áudio e o vídeo de uma chamada passam por um WebSocket em `/api/v1/calls/ws`. Ligue ou atenda pelas rotas de ligação e abra o `socketUrl` devolvido. É o servidor quem fala com o WhatsApp: o seu sistema só manda e recebe a mídia. Um cliente por chamada; se ninguém estiver ligado por 20 s, a chamada é encerrada.',
      connect: 'Conectar',
      binaryMessage: 'Mensagem binária',
      format: 'Formato',
      audio: 'Áudio (byte 0 = 1)',
      audioFormat:
        'Bytes 1–1920: 960 amostras PCM s16le, mono, 16 kHz (60 ms). Nos dois sentidos. Envie um quadro a cada 60 ms; tamanhos diferentes são ignorados.',
      video: 'Vídeo (byte 0 = 2)',
      videoFormat:
        'Byte 1: flags (bit 0 = keyframe). Bytes 2–5: timestamp 90 kHz (uint32 big endian). Byte 6: rotação em quartos de volta (0–3). Bytes 7…: uma imagem H.264 Constrained Baseline em Annex-B, 15 fps.',
      control: 'Mensagens de texto (JSON de controle)',
      closing: 'Fechamento',
      when: 'Quando',
      refused:
        'Recusado antes de abrir (chave inválida, chamada inexistente), com o corpo de erro da API.',
    },
    endpoint: {
      pathParams: 'Parâmetros do caminho',
      query: 'Query string',
      body: 'Corpo (JSON)',
      messageTypes: 'Tipos de mensagem (campo {field})',
      fields: 'Campos',
      example: 'Exemplo',
      response: 'Resposta',
      required: 'obrigatório',
    },
    code: {
      fileVar: 'arquivo',
      fileComment: 'File/Blob, ex.: input.files[0]',
      noBody: '204: sem corpo',
    },
  },
}

export default apiDocs
