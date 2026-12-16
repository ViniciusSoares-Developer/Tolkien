/**
 * Server messages in English (the main language). Every other locale must
 * have the same keys: see `pt_br.ts`.
 *
 * Placeholders use `{name}` and are filled by `t(key, { name })`.
 */
const en = {
  errors: {
    validation: 'Invalid data',
    internal: 'Internal error',
    generic: 'Error',
    notFound: 'Resource not found',
    invalidMessageType: 'Invalid message type. Use: {types}',
    apiDisabled: 'The API is disabled: set API_KEY in .env',
    apiUnauthorized: 'Missing or invalid API key',
    invalidAccessKey: 'Invalid access key',
    invalidLocale: 'Unsupported language',

    connectionNotFound: 'Connection {key} not found',
    connectionNotOpen: 'Connection is not open',
    messageNotFound: 'Message not found',
    notOnWhatsapp: 'The number {number} is not on WhatsApp',
    alreadyPaired: 'The connection is already paired with a device',
    connectionLocked: 'The connection is already open on another server instance',
    whatsappTimeout: 'WhatsApp did not respond in time. Try again.',
    chatNotFound: 'Chat not found',
    qrConnectionOpen: 'The connection is already open: there is no QR code',
    qrNotAvailable: 'No QR code available. Use /reconnect to generate a new one.',
    invalidPhone: 'Enter the number with country code, digits only (e.g. 5511999998888)',
    noReferenceMessage: 'No message saved in this chat to use as a reference',
    mediaSourceMissing: 'Send the media in `media.url`, `media.base64` or the `file` field',
    listTooManyRows: 'The list accepts at most 10 items in total',
    listDuplicateIds: 'List items must have different "id" values',
    mediaNotFound: 'Media not found',
    mediaFileMissing: 'File not found on disk',

    callNotFound: 'Call not found',
    callNotFoundOrEnded: 'Call not found or already ended',
    callsDisabled: 'Calls are disabled (WHATSAPP_CALLS_ENABLED=false)',
    groupCallsUnsupported: 'Group calls are not supported by the interface yet',
    recordingNotFound: 'This call has no saved recording',
    recordingVideoNotFound: 'No video recorded on this side',
    recordingFileMissing: 'The recording file no longer exists',
    recordingInProgress: 'The call is still being recorded',
    base64Empty: '`media.base64` is empty or invalid',
    headerSingleMedia: 'The header takes a single media: image, video or document',
    buttonsMixed:
      'In {where}, do not mix "reply" buttons with "url"/"call"/"copy": WhatsApp does not display the message',
    buttonsTooMany: 'In {where}, use at most 3 action buttons (url, call, copy)',
    buttonFieldMissing: '{where}[{index}]: the "{type}" button needs "{field}"',
    invalidDate: '"{field}" is not a valid date (use ISO 8601)',
    endBeforeStart: '"endDate" must be after "startDate"',
    albumRejected: 'WhatsApp did not accept the album',
    closedBeforeQr: 'The connection was closed before the QR code',
    logsUnavailable: 'Could not read the logs from MongoDB: {message}',

    aiNotConfigured: 'Set up the AI provider first',
    aiNotConfiguredForChat: "Set up the connection's AI provider before turning AI on in the chat",
    aiNotConfiguredForAnalysis: "Set up the connection's AI provider before analyzing",
    aiApiKeyRequired: "Enter the provider's API key",
    aiAnthropicKeyRequired: 'Enter the Anthropic API key',
    aiOpenAiKeyRequired: 'Enter the OpenAI API key',
    aiRefused: 'The AI refused to answer this conversation',
    aiInvalidAnthropicKey: 'Invalid Anthropic API key',
    aiModelNotFound: 'Model not found at Anthropic: {model}',
    aiRateLimited: 'Anthropic API usage limit reached, try again later',
    aiAnthropicError: 'Anthropic API error ({status}): {message}',
    aiNetwork: 'network',
    aiBaseUrlRequired: 'Enter the API base URL',
    aiLocalHostRequired: 'Enter the HOST and PORT of the local AI',
    aiNoOpenAiFormat: 'Provider without an OpenAI-format API: {provider}',
    aiNoResponse: 'No response from {url}: {message}',
    aiHttpError: 'The AI responded {status}{detail}',
    aiTranscriptionNeedsUrl:
      'Anthropic does not transcribe audio: enter the transcription URL (OpenAI format) in the AI settings',
    aiTranscriptionHttpError: 'Transcription responded {status}{detail}',
  },

  flash: {
    aiChatOn: 'AI turned on in this chat.',
    aiChatOff: 'AI turned off in this chat.',
    messageEmpty: 'Write a message or choose a file',
    sendFailed: 'Failed to send: {message}',
    historyRequested: 'Request sent to the phone. Messages will show up shortly.',
    connectionCreateFailed: 'Could not create the connection: {message}',
    aiSaved: 'AI provider saved.',
    aiRemoved: 'AI provider removed. AI was turned off in every chat.',
    aiTestReply: 'The AI replied: {reply}',
    aiTestEmpty: '(empty reply)',
    aiTestFailed: 'Test failed: {message}',
    settingsSaved: 'Settings saved.',
    reconnecting: 'Reconnecting…',
    connectionClosed: 'Connection closed. It comes back when the server restarts.',
    loggedOutKept: 'Device disconnected. History was kept.',
    loggedOutWiped: 'Device disconnected and connection data deleted.',
    connectionDeleted: 'Connection and all its data deleted.',
    invalidAction: 'Invalid action',
  },

  chat: {
    messageDeleted: 'Message deleted',
    you: 'You',
  },

  calls: {
    noSpeech: 'No speech recognized in the recording.',
    fileAudio: 'call-{id}.wav',
    filePeer: 'call-{id}-contact.mp4',
    fileLocal: 'call-{id}-you.mp4',
  },
}

export default en
