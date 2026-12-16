/**
 * REST API docs page: headings, prose and the generated code examples.
 * Text between `backticks` is shown as inline code (see RichText).
 */
export default {
  apiDocs: {
    title: 'REST API',
    nav: {
      gettingStarted: 'Getting started',
      auth: 'Authentication',
      errors: 'Errors',
      realtime: 'Real time (Pub/Sub)',
      callSocket: 'Call WebSocket',
    },
    intro: {
      title: 'WhatsApp API',
      description:
        'Create connections, send every type of message and read chats and messages over HTTP. Requests and responses are JSON (media can also be uploaded as multipart/form-data).',
      disabledTitle: 'The API is off',
      disabledDescription:
        'Set API_KEY in .env and restart the server. Until then, every request gets 503 api_disabled.',
      baseUrl: 'Base URL',
      active: 'Active',
      off: 'Off',
      version: 'Version',
      versionDescription: 'v1 · all dates in ISO 8601 (UTC)',
      quickStart: 'Quick start',
      quickStartKey: 'your-key',
      quickStartCreate: '# 1. Create the connection (returns the key and the QR code)',
      quickStartQr: '# 2. Show the QR to scan on the phone',
      quickStartSend: '# 3. When the status is "open", send a message',
      quickStartText: 'Hello!',
    },
    auth: {
      description:
        'Send the key set in `API_KEY` in `.env` with every request, in one of the ways below. It gives full access to the API: keep it on the server, never in the browser or in the client app.',
      header: 'Header (recommended)',
      alternative: 'Alternative',
    },
    errors: {
      description:
        'Every failure responds with the proper HTTP status and the same format. Use the `code` to handle the error; the `message` is for people.',
      example: 'Example: 422',
      exampleMessage: 'Invalid data',
      when: 'When',
    },
    realtime: {
      title: 'Real time (Redis Pub/Sub)',
      description:
        "Everything that happens on WhatsApp is published to the server's Redis as soon as it is saved, so other systems can react right away without polling the API. Subscribe to the same Redis (`REDIS_HOST`/`REDIS_PORT`). Pub/Sub stores nothing: only current subscribers receive events; for what has passed, use the API.",
      disabledTitle: 'Pub/Sub is off',
      disabledDescription: 'Set WHATSAPP_PUBSUB_ENABLED=true in .env and restart the server.',
      channel: 'Channel',
      receives: 'What it receives',
      allEvents: 'Every event from every connection.',
      eventPlaceholder: 'event',
      oneEvent:
        'One event from one connection. Use PSUBSCRIBE with `*` in place of the key or the event.',
      envelope: 'Format of every message',
    },
    callSocket: {
      description:
        'The audio and video of a call go through a WebSocket at `/api/v1/calls/ws`. Place or answer through the call routes and open the returned `socketUrl`. The server talks to WhatsApp: your system only sends and receives the media. One client per call; if nobody is attached for 20 s, the call is ended.',
      connect: 'Connect',
      binaryMessage: 'Binary message',
      format: 'Format',
      audio: 'Audio (byte 0 = 1)',
      audioFormat:
        'Bytes 1–1920: 960 PCM s16le samples, mono, 16 kHz (60 ms). Both directions. Send one frame every 60 ms; other sizes are ignored.',
      video: 'Video (byte 0 = 2)',
      videoFormat:
        'Byte 1: flags (bit 0 = keyframe). Bytes 2–5: 90 kHz timestamp (uint32 big endian). Byte 6: rotation in quarter turns (0–3). Bytes 7…: one H.264 Constrained Baseline picture in Annex-B, 15 fps.',
      control: 'Text messages (control JSON)',
      closing: 'Close code',
      when: 'When',
      refused:
        'Refused before opening (invalid key, call does not exist), with the API error body.',
    },
    endpoint: {
      pathParams: 'Path parameters',
      query: 'Query string',
      body: 'Body (JSON)',
      messageTypes: 'Message types ({field} field)',
      fields: 'Fields',
      example: 'Example',
      response: 'Response',
      required: 'required',
    },
    code: {
      fileVar: 'file',
      fileComment: 'File/Blob, e.g. input.files[0]',
      noBody: '204: no body',
    },
  },
}
