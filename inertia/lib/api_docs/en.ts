/**
 * API docs content in English (the main language).
 * The cURL and JavaScript examples are generated from `example`.
 */
import {
  CALL_SOCKET_PATH,
  EXAMPLE_CALL_ID as CALL_ID,
  EXAMPLE_GROUP as GROUP,
  EXAMPLE_JID as JID,
  EXAMPLE_KEY as KEY,
  type ApiDocsContent,
  type Field,
  type Section,
  type SocketControl,
} from './types'
import { messageVariants, toField } from './en_messages'

const keyParam: Field = {
  name: 'key',
  type: 'string',
  required: true,
  description: 'Connection key, returned when it is created.',
}
const jidParam: Field = {
  name: 'jid',
  type: 'string',
  required: true,
  description: 'Chat JID (e.g. 5511988887777@s.whatsapp.net or ...@g.us).',
}

const messageIdParam: Field = {
  name: 'messageId',
  type: 'string',
  required: true,
  description: 'WhatsApp message ID (the messageId from the message list).',
}

const connection = {
  key: KEY,
  status: 'open',
  phone: '5511999990000',
  pushName: 'Support',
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
  /** Filled while the connection recovers from a drop. */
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

const callIdParam: Field = {
  name: 'callId',
  type: 'string',
  required: true,
  description: 'Call ID (from the list, from the call.incoming event or from when you called).',
}
const callInfo = {
  id: CALL_ID,
  key: KEY,
  direction: 'outgoing',
  peerJid: JID,
  peerName: 'Mary',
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
  socketUrl: 'wss://your-server/api/v1/calls/ws?token=q8m1Zr0b7rW3k9yXv2cP4tLh6nS5dJfA',
}

const recordCallsDescription =
  'Record calls: saves to disk the calls placed or answered through the interface — audio as stereo WAV (you on the left, the contact on the right) and, in video calls, an H.264 MP4 of each side. Tell the other person (privacy laws such as GDPR/LGPD). Default: false.'
const analyzeDescription =
  "Analyze recordings with AI: when a recording is saved, the connection's AI transcribes it and writes a summary (call.analyzed event). Requires recordCalls and the AI provider. Default: false."
const skipMediaDescription =
  'Don\'t download media: types that are not downloaded to the server (the message is saved with media.status "skipped"). Default: [] (downloads everything).'

/* --------------------------------- Sections -------------------------------- */

const sections: Section[] = [
  {
    id: 'connections',
    title: 'Connections',
    icon: 'i-lucide-smartphone',
    description:
      'Each connection is a paired WhatsApp number. Create it, pair it by QR code or by code, and control its life cycle.',
    endpoints: [
      {
        id: 'connections-create',
        method: 'POST',
        path: '/connections',
        title: 'Create connection',
        description:
          'Creates a new connection and starts pairing. Without `phone`, returns the QR code to scan. With `phone`, returns the 8-character code to type on the phone.',
        body: [
          {
            name: 'phone',
            type: 'string',
            description:
              'Number with country code of the account being connected. Generates a pairing code instead of a QR.',
          },
          {
            name: 'wait',
            type: 'boolean',
            description:
              'Waits for the first QR code before responding (up to 20 s). Default: true.',
          },
          {
            name: 'keepDeletedMessages',
            type: 'boolean',
            description:
              'Keep deleted messages: keeps the content of messages deleted for everyone (only marks them as deleted). Default: true.',
          },
          {
            name: 'keepDataOnLogout',
            type: 'boolean',
            description:
              'Keep data on logout: contacts, chats, messages and media stay saved after logout. Default: true.',
          },
          {
            name: 'skipMediaTypes',
            type: '("image" | "video" | "audio" | "document" | "sticker")[]',
            description: skipMediaDescription,
          },
          {
            name: 'importHistory',
            type: 'boolean',
            description:
              'Collect old history: when pairing, imports the messages already on the phone. false saves only messages from the moment it connects (chats and contacts are imported). Default: true.',
          },
          { name: 'recordCalls', type: 'boolean', description: recordCallsDescription },
          { name: 'analyzeCallRecordings', type: 'boolean', description: analyzeDescription },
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
          'On the phone: Settings → Linked devices → Link a device → Link with phone number instead, and type the pairingCode.',
          'The QR code expires in seconds and renews itself: fetch the current one at GET /connections/{key}/qr.',
          'If the pairing code fails, the connection is created anyway and the response includes an "error" field.',
        ],
      },
      {
        id: 'connections-list',
        method: 'GET',
        path: '/connections',
        title: 'List connections',
        description: 'All connections, newest first.',
        example: {},
        response: { status: 200, body: { data: [connection] } },
      },
      {
        id: 'connections-show',
        method: 'GET',
        path: '/connections/{key}',
        title: 'Connection details',
        description: 'Status, current QR (if any) and counts of what has been saved.',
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
          'Possible statuses: connecting, qr, open, closed, replaced (open elsewhere), logged_out.',
        ],
      },
      {
        id: 'connections-update',
        method: 'PATCH',
        path: '/connections/{key}',
        title: 'Change settings',
        description:
          "Turns the connection's retention flags on or off. Only the fields sent change; they apply from now on.",
        pathParams: [keyParam],
        body: [
          {
            name: 'keepDeletedMessages',
            type: 'boolean',
            description:
              'Keep deleted messages. When off, deleting for everyone discards the text, media and poll and only the notice remains.',
          },
          {
            name: 'keepDataOnLogout',
            type: 'boolean',
            description:
              'Keep data on logout. When off, logging out (in the panel, through the API or on the phone) deletes all data, but the connection remains and can be paired again.',
          },
          {
            name: 'skipMediaTypes',
            type: '("image" | "video" | "audio" | "document" | "sticker")[]',
            description: skipMediaDescription,
          },
          {
            name: 'importHistory',
            type: 'boolean',
            description:
              'Collect old history. Applies to the next pairing (the phone only sends the history when pairing).',
          },
          { name: 'recordCalls', type: 'boolean', description: recordCallsDescription },
          { name: 'analyzeCallRecordings', type: 'boolean', description: analyzeDescription },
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
        title: 'Current QR code',
        description: 'The current QR code as text and as an image (data URL), or directly as PNG.',
        pathParams: [keyParam],
        query: [
          {
            name: 'format',
            type: '"png"',
            description: 'Responds with the PNG image instead of JSON.',
          },
          {
            name: 'wait',
            type: '1',
            description: 'If there is no QR yet, waits for the next one (up to 20 s).',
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
        notes: ['With ?format=png the response is the image (image/png), ready for an <img>.'],
      },
      {
        id: 'connections-pairing',
        method: 'POST',
        path: '/connections/{key}/pairing-code',
        title: 'Pairing code',
        description: 'Generates a new code to pair by typing on the phone, instead of scanning.',
        pathParams: [keyParam],
        body: [
          {
            name: 'phone',
            type: 'string',
            required: true,
            description: "Account's number with country code.",
          },
        ],
        example: { body: { phone: '5511999990000' } },
        response: { status: 200, body: { data: { key: KEY, pairingCode: 'ABCD-EFGH' } } },
      },
      {
        id: 'connections-reconnect',
        method: 'POST',
        path: '/connections/{key}/reconnect',
        title: 'Reconnect',
        description:
          'Reopens the socket. If the connection was logged out, generates a new QR code to pair again.',
        pathParams: [keyParam],
        example: {},
        response: { status: 200, body: { data: { ...connection, status: 'connecting' } } },
      },
      {
        id: 'connections-close',
        method: 'POST',
        path: '/connections/{key}/close',
        title: 'Close',
        description:
          'Closes the socket without unpairing. The connection comes back on its own when the server restarts, or with /reconnect.',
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
        title: 'Log out',
        description:
          'Disconnects the device. Contacts, chats, messages and media stay saved, unless keepDataOnLogout is off (then everything is deleted and only the connection remains).',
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
        title: 'Delete',
        description:
          'Disconnects and deletes the connection with all its data (database and media on disk). Cannot be undone.',
        pathParams: [keyParam],
        example: {},
        response: { status: 204, note: 'No body.' },
      },
      {
        id: 'connections-check',
        method: 'POST',
        path: '/connections/{key}/numbers/check',
        title: 'Check numbers',
        description: 'Tells which numbers have WhatsApp and returns the correct JID of each one.',
        pathParams: [keyParam],
        body: [
          {
            name: 'numbers',
            type: 'string[]',
            required: true,
            description: '1 to 50 numbers with country code.',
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
        title: 'Presence',
        description:
          'Shows "typing…" or "recording audio…" in a chat, or the account as online/offline.',
        pathParams: [keyParam],
        body: [
          {
            name: 'presence',
            type: 'string',
            required: true,
            description: 'available, unavailable, composing, recording or paused.',
          },
          {
            name: 'to',
            type: 'string',
            description: 'Chat (number or JID). Required for composing/recording.',
          },
        ],
        example: { body: { presence: 'composing', to: '5511988887777' } },
        response: { status: 200, body: { data: { presence: 'composing', to: JID } } },
      },
    ],
  },
  {
    id: 'messages',
    title: 'Messages',
    icon: 'i-lucide-send',
    description:
      'A single endpoint sends every type: the `type` field picks the format. Media can go by URL, base64 or multipart upload.',
    endpoints: [
      {
        id: 'messages-send',
        method: 'POST',
        path: '/connections/{key}/messages',
        title: 'Send message',
        description:
          'Sends the message and responds as soon as WhatsApp accepts it. The status changes later (delivered, read) and shows up in the message list.',
        pathParams: [keyParam],
        example: messageVariants[0].example,
        response: { status: 201, body: sentMessage('text') },
        variants: messageVariants,
        notes: [
          'The connection must have status "open"; otherwise the response is 409 connection_not_open.',
          'Send JSON (Content-Type: application/json) or multipart/form-data when uploading a file in the file field.',
          'File limit: 100 MB.',
          'Buttons, lists and carousels show up in the phone apps. WhatsApp Web and Desktop may show only the text or ask to open it on the phone, and WhatsApp may change this behavior without notice: test before relying on them.',
        ],
      },
      {
        id: 'messages-list',
        method: 'GET',
        path: '/connections/{key}/chats/{jid}/messages',
        title: 'List messages of a chat',
        description:
          'Saved messages, oldest to newest, with reactions, polls, who read them (groups) and the media link.',
        pathParams: [keyParam, jidParam],
        query: [
          {
            name: 'limit',
            type: 'number',
            description: 'How many messages (1 to 200). Default: 50.',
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
                sender: 'Mary Smith',
                senderJid: JID,
                type: 'imageMessage',
                text: 'Delivery photo',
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
                reactions: [{ emoji: '❤️', sender: 'You' }],
                receipts: [],
                poll: null,
              },
              {
                id: '0194c3b1-22bb-7a10-9e4f-6d1b7c3a5f21',
                messageId: '3EB0C431C26A1D9F5E21',
                fromMe: true,
                sender: 'You',
                senderJid: null,
                type: 'pollCreationMessageV3',
                text: 'Which day is best for the meeting?',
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
                    name: 'Mary Smith',
                    deliveredAt: '2026-12-14T12:45:11.000Z',
                    readAt: '2026-12-14T12:46:00.000Z',
                    playedAt: null,
                  },
                ],
                poll: {
                  options: [
                    { name: 'Monday', votes: 0, voters: [] },
                    { name: 'Wednesday', votes: 1, voters: ['Mary Smith'] },
                    { name: 'Friday', votes: 0, voters: [] },
                  ],
                  totalVoters: 1,
                },
              },
              {
                id: '0194c3b2-33cc-7b20-8f50-7e2c8d4b6a32',
                messageId: '3EB0D7E8F9A0B1C2',
                fromMe: false,
                sender: 'Mary Smith',
                senderJid: JID,
                type: 'buttonsResponseMessage',
                text: 'Pick up in store',
                status: null,
                sentAt: '2026-12-14T12:50:21.000Z',
                editedAt: null,
                deletedAt: null,
                quoted: {
                  sender: 'You',
                  text: 'Your order #1234 is ready. How would you like to receive it?',
                },
                media: null,
                views: null,
                reply: {
                  kind: 'buttons',
                  id: 'pickup',
                  text: 'Pick up in store',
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
          'status: 0 error, 1 pending, 2 sent, 3 delivered, 4 read, 5 played.',
          "reply: when the message is a reply to buttons, a list or an interactive message, it carries the id of the chosen option (kind, id, text) and the original message's quotedId. Use the id to decide the bot's next step.",
          'media.status: pending (downloading), downloaded, skipped (too large or history), failed.',
          'sender is "You" for messages sent by the account (follows the request language).',
          'transcript: text of the audio after POST .../transcribe (null = not transcribed; "" = no speech).',
        ],
      },
      {
        id: 'messages-search',
        method: 'GET',
        path: '/connections/{key}/messages/search',
        title: 'Search messages',
        description:
          'Full-text search in all messages of the connection (or of one chat), using the Portuguese tsvector index. Most relevant results first.',
        pathParams: [keyParam],
        query: [
          {
            name: 'q',
            type: 'string',
            required: true,
            description:
              'Search terms (2 to 200 characters). Accepts "exact phrase", -exclude and or. Plurals are considered ("boletos" finds "boleto"); verb forms and prefixes are not.',
          },
          { name: 'chatJid', type: 'string', description: 'Limits the search to one chat.' },
          {
            name: 'limit',
            type: 'number',
            description: 'Maximum results (1–200). Default: 50.',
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
                chatName: 'Mary Smith',
                fromMe: false,
                sender: 'Mary Smith',
                type: 'conversation',
                snippet: 'Oi, preciso da «segunda» «via» do «boleto» de dezembro',
                rank: 1,
                sentAt: '2026-12-14T13:20:05.000Z',
              },
            ],
            meta: { q: 'segunda via boleto', limit: 50 },
          },
        },
        notes: [
          'snippet: excerpt of the message with the matched terms between « and ».',
          'Results are the most recent matching messages, ordered by rank (relevance).',
        ],
      },
      {
        id: 'messages-read',
        method: 'POST',
        path: '/connections/{key}/chats/{jid}/read',
        title: 'Mark chat as read',
        description: 'Sends the read receipt for unread messages and resets the counter.',
        pathParams: [keyParam, jidParam],
        example: { params: { jid: JID } },
        response: { status: 200, body: { data: { chatJid: JID, read: true } } },
      },
      {
        id: 'messages-transcribe',
        method: 'POST',
        path: '/connections/{key}/chats/{jid}/messages/{messageId}/transcribe',
        title: 'Transcribe audio',
        description:
          "Transcribes an audio message with the connection's AI provider (endpoint /audio/transcriptions in the OpenAI format; the language is detected automatically). The text is saved in the message and shows up as `transcript` in the message list.",
        pathParams: [keyParam, jidParam, messageIdParam],
        body: [
          {
            name: 'force',
            type: 'boolean',
            description: 'Transcribes again even if a transcript is already saved. Default: false.',
          },
        ],
        example: { params: { jid: JID, messageId: '3EB0A1B2C3D4E5F6' }, body: {} },
        response: {
          status: 200,
          body: {
            data: {
              messageId: '3EB0A1B2C3D4E5F6',
              chatJid: JID,
              transcript: 'Hi! Can you send me the invoice for December?',
              cached: false,
            },
          },
        },
        notes: [
          'Requires an AI provider (PUT /connections/{key}/ai). With Anthropic, set transcriptionBaseUrl, because Claude does not transcribe audio.',
          'The audio must already be downloaded to the server (media.status "downloaded") and be at most 25 MB.',
          'cached: true means the saved transcript was returned without calling the AI. An empty transcript means no speech was detected.',
        ],
      },
      {
        id: 'messages-translate',
        method: 'POST',
        path: '/connections/{key}/chats/{jid}/messages/{messageId}/translate',
        title: 'Translate message',
        description:
          "Translates the message text into another language with the connection's AI provider. Audio messages use the transcript (transcribe first). The translation is not saved in the message; it is cached for 7 days.",
        pathParams: [keyParam, jidParam, messageIdParam],
        body: [
          {
            name: 'language',
            type: 'string',
            required: true,
            description: 'Target language: a code (es, en, pt-BR, zh-Hant…) or a name ("Spanish").',
          },
        ],
        example: {
          params: { jid: JID, messageId: '3EB0C431C26A1D9F5E21' },
          body: { language: 'es' },
        },
        response: {
          status: 200,
          body: {
            data: {
              messageId: '3EB0C431C26A1D9F5E21',
              chatJid: JID,
              language: 'es',
              languageName: 'Spanish',
              source: 'text',
              text: '¡Hola! ¿Abren mañana?',
            },
          },
        },
        notes: [
          'source: "text" when the message text was translated, "transcript" when it was the audio transcript.',
          'AI provider failures respond 502 ai_error with the reason in message.',
        ],
      },
      {
        id: 'media-download',
        method: 'GET',
        path: '/media/{id}',
        title: 'Download media',
        description:
          'File of a message already downloaded to the server (the `media.url` from the list).',
        pathParams: [
          { name: 'id', type: 'uuid', required: true, description: 'The message `id`.' },
        ],
        query: [
          {
            name: 'download',
            type: '1',
            description: 'Forces the download (Content-Disposition: attachment).',
          },
        ],
        example: { params: { id: '0194c3b0-11aa-7f00-8d3e-5c0a6b2f4e10' } },
        response: {
          status: 200,
          note: 'The file, with the original Content-Type. Supports Range (streaming).',
        },
      },
    ],
  },
  {
    id: 'chats',
    title: 'Chats',
    icon: 'i-lucide-messages-square',
    description: 'Saved chats, groups, communities and channels of a connection.',
    endpoints: [
      {
        id: 'chats-list',
        method: 'GET',
        path: '/connections/{key}/chats',
        title: 'List chats',
        description: 'Up to 300 chats, pinned first and then by last message.',
        pathParams: [keyParam],
        query: [
          {
            name: 'type',
            type: 'string',
            description: 'all, individual, group, community, newsletter or status.',
          },
          { name: 'search', type: 'string', description: 'Search by name or number.' },
        ],
        example: { query: 'type=group' },
        response: {
          status: 200,
          body: {
            data: [
              {
                jid: GROUP,
                type: 'group',
                name: 'Sales Team',
                unreadCount: 3,
                archived: false,
                pinned: true,
                muted: false,
                lastMessageAt: '2026-12-14T12:45:10.000Z',
                communityJid: null,
                lastMessage: {
                  text: 'Which day is best for the meeting?',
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
        title: 'Chat details',
        description: 'Chat data with participants, group settings, community and labels.',
        pathParams: [keyParam, jidParam],
        example: { params: { jid: GROUP } },
        response: {
          status: 200,
          body: {
            data: {
              jid: GROUP,
              type: 'group',
              name: 'Sales Team',
              unreadCount: 3,
              description: 'Team announcements and goals',
              group: {
                isCommunity: false,
                adminsOnlySend: false,
                adminsOnlyEdit: true,
                size: 18,
                createdAt: '2025-03-02T10:00:00.000Z',
              },
              newsletter: null,
              participants: [
                { jid: '5511999990000@s.whatsapp.net', name: 'Support', role: 'superadmin' },
                { jid: JID, name: 'Mary Smith', role: 'member' },
              ],
              community: null,
              communityGroups: [],
              labels: [{ id: '3', name: 'VIP customers', color: 4 }],
            },
          },
        },
      },
      {
        id: 'chats-update',
        method: 'PATCH',
        path: '/connections/{key}/chats/{jid}',
        title: 'AI usage',
        description:
          "Turns AI on or off in the chat: when on, every message received is answered automatically by the connection's AI provider.",
        pathParams: [keyParam, jidParam],
        body: [
          {
            name: 'aiEnabled',
            type: 'boolean',
            required: true,
            description: 'true turns it on, false turns it off.',
          },
        ],
        example: { params: { jid: JID }, body: { aiEnabled: true } },
        response: {
          status: 200,
          body: { data: { jid: JID, type: 'individual', name: 'Mary Smith', aiEnabled: true } },
        },
        notes: [
          'Requires a provider set up in PUT /connections/{key}/ai.',
          'Only individual chats and groups are answered. Messages in quick succession (within ~4 s) get a single reply.',
        ],
      },
    ],
  },
  {
    id: 'ai',
    title: 'Artificial intelligence',
    icon: 'i-lucide-bot',
    description:
      'AI provider of each connection: Claude (Anthropic), ChatGPT (OpenAI), any API in the OpenAI format or a local AI by HOST and PORT. Used in chats with "AI usage" on.',
    endpoints: [
      {
        id: 'ai-show',
        method: 'GET',
        path: '/connections/{key}/ai',
        title: 'View provider',
        description: 'Current settings, or null. The API key is never returned (only hasApiKey).',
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
              systemPrompt: 'You are the assistant of Example Store...',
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
        title: 'Set up provider',
        description: "Creates or replaces the connection's AI provider.",
        pathParams: [keyParam],
        body: [
          {
            name: 'provider',
            type: '"anthropic" | "openai" | "compatible" | "local"',
            required: true,
            description:
              'anthropic: Claude. openai: ChatGPT. compatible: another API in the OpenAI format (baseUrl). local: local AI in the OpenAI format (host + port).',
          },
          { name: 'model', type: 'string', required: true, description: 'Model name.' },
          {
            name: 'apiKey',
            type: 'string | null',
            description:
              'Required for anthropic and openai. Missing keeps the saved one; null deletes it. Stored encrypted.',
          },
          {
            name: 'baseUrl',
            type: 'string',
            description: 'compatible: base URL ending in /v1 (e.g. https://openrouter.ai/api/v1).',
          },
          {
            name: 'host',
            type: 'string',
            description: 'local: server address (e.g. 192.168.0.10).',
          },
          {
            name: 'port',
            type: 'number',
            description: 'local: port (Ollama 11434, LM Studio 1234).',
          },
          {
            name: 'systemPrompt',
            type: 'string | null',
            description:
              "Instructions for the AI. Empty uses a default instruction that replies in the contact's language.",
          },
          {
            name: 'contextMessages',
            type: 'number',
            description: 'Previous messages sent as context (1–100). Default: 20.',
          },
          {
            name: 'maxTokens',
            type: 'number',
            description: 'Reply token limit (64–16000). Default: 1024.',
          },
          {
            name: 'transcriptionBaseUrl',
            type: 'string | null',
            description:
              "Call analysis: base URL of an /audio/transcriptions endpoint in the OpenAI format. Empty uses the provider's; required with Anthropic (which does not transcribe audio).",
          },
          {
            name: 'transcriptionModel',
            type: 'string | null',
            description: 'Transcription model. Default: whisper-1.',
          },
          {
            name: 'transcriptionApiKey',
            type: 'string | null',
            description:
              "Transcription key (encrypted). Empty keeps the saved one; null deletes it. With a custom URL, the provider's key is never sent to it.",
          },
          {
            name: 'callAnalysisPrompt',
            type: 'string | null',
            description:
              'Custom instructions for call analysis. Empty uses summary, topics, tone, requests, next steps and outcome.',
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
          'Local AI: we call http://HOST:PORT/v1/chat/completions. The server must be reachable from this server.',
        ],
      },
      {
        id: 'ai-test',
        method: 'POST',
        path: '/connections/{key}/ai/test',
        title: 'Test provider',
        description: 'Sends a short message to the configured AI and returns the reply.',
        pathParams: [keyParam],
        example: {},
        response: { status: 200, body: { data: { reply: 'ok' } } },
      },
      {
        id: 'ai-delete',
        method: 'DELETE',
        path: '/connections/{key}/ai',
        title: 'Remove provider',
        description: 'Deletes the settings and turns AI off in every chat of the connection.',
        pathParams: [keyParam],
        example: {},
        response: { status: 204, note: 'No body.' },
      },
    ],
  },
  {
    id: 'calls',
    title: 'Voice and video calls',
    description:
      'Place, answer and end calls. These routes return a token; with it your system opens the call WebSocket to send and receive audio and video (see "Call WebSocket" below). Incoming calls arrive through Pub/Sub (call.incoming) or the list.',
    icon: 'i-lucide-phone',
    endpoints: [
      {
        id: 'calls-place',
        method: 'POST',
        path: '/connections/{key}/calls',
        title: 'Call',
        description:
          'Calls a contact. Open the WebSocket with the returned socketUrl within 20 s: with no client attached to the media, the call is ended.',
        pathParams: [keyParam],
        body: [
          {
            ...toField,
            description:
              'Number with country code (e.g. 5511988887777) or contact JID. Group calls are not supported.',
          },
          { name: 'video', type: 'boolean', description: 'Video call. Default: false.' },
        ],
        example: { body: { to: '5511988887777', video: false } },
        response: { status: 201, body: { data: callGrant } },
        notes: [
          'The token is valid for 60 s and only once. To reopen the WebSocket (e.g. the network dropped), ask for another one at /token.',
        ],
      },
      {
        id: 'calls-list',
        method: 'GET',
        path: '/connections/{key}/calls',
        title: 'Ringing and ongoing calls',
        description:
          'Incoming calls waiting for an answer (ringing) and calls on the air (active). Unanswered incoming calls disappear after 90 s.',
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
                  peerName: 'Mary',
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
        title: 'Call state',
        description: 'An ongoing call. Ended calls respond 404 call_not_found.',
        pathParams: [keyParam, callIdParam],
        example: { params: { callId: CALL_ID } },
        response: { status: 200, body: { data: callInfo } },
      },
      {
        id: 'calls-answer',
        method: 'POST',
        path: '/connections/{key}/calls/{callId}/answer',
        title: 'Answer',
        description: 'Answers a ringing call and returns the WebSocket token.',
        pathParams: [keyParam, callIdParam],
        body: [
          {
            name: 'video',
            type: 'boolean',
            description: 'Turns the camera on when answering (video calls only). Default: false.',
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
        title: 'Decline',
        description: "Declines a ringing call on all of the account's devices.",
        pathParams: [keyParam, callIdParam],
        example: { params: { callId: CALL_ID } },
        response: { status: 200, body: { data: { rejected: true } } },
      },
      {
        id: 'calls-hangup',
        method: 'POST',
        path: '/connections/{key}/calls/{callId}/hangup',
        title: 'Hang up',
        description: 'Ends an ongoing call. You can also hang up through the WebSocket itself.',
        pathParams: [keyParam, callIdParam],
        example: { params: { callId: CALL_ID } },
        response: { status: 200, body: { data: { ended: true } } },
      },
      {
        id: 'calls-token',
        method: 'POST',
        path: '/connections/{key}/calls/{callId}/token',
        title: 'New WebSocket token',
        description:
          'Generates another token to (re)open the WebSocket of an ongoing call. A new connection replaces the previous one.',
        pathParams: [keyParam, callIdParam],
        example: { params: { callId: CALL_ID } },
        response: { status: 200, body: { data: callGrant } },
      },
    ],
  },
]

/* ------------------------------ Call WebSocket ------------------------------ */

const callSocketControl: SocketControl[] = [
  {
    direction: 'client → server',
    message: '{ "type": "mute", "muted": true }',
    description: 'Mutes (or unmutes) your microphone.',
  },
  {
    direction: 'client → server',
    message: '{ "type": "camera", "on": true }',
    description: 'Turns your video on or off (also turns a voice call into video).',
  },
  {
    direction: 'client → server',
    message: '{ "type": "accept-video" }',
    description: "Accepts the contact's request to switch the call to video.",
  },
  {
    direction: 'client → server',
    message: '{ "type": "keyframe" }',
    description: "Asks for a keyframe of the contact's video (e.g. the decoder lost frames).",
  },
  {
    direction: 'client → server',
    message: '{ "type": "hangup" }',
    description: 'Hangs up the call.',
  },
  {
    direction: 'server → client',
    message: '{ "type": "call", "call": { ... } }',
    description:
      'Call state (same format as GET /calls/{callId}). Sent on connect and on every change.',
  },
  {
    direction: 'server → client',
    message: '{ "type": "keyframe" }',
    description: 'Send a keyframe (with SPS/PPS) in the next video frame.',
  },
  {
    direction: 'server → client',
    message: '{ "type": "video-upgrade-request" }',
    description: 'The contact wants to switch to video: reply with accept-video or ignore it.',
  },
  {
    direction: 'server → client',
    message: '{ "type": "peer-video", "state": "enabled" }',
    description: 'The contact turned on, paused or turned off the camera.',
  },
  {
    direction: 'server → client',
    message: '{ "type": "error", "message": "..." }',
    description: 'A command failed. The call goes on.',
  },
  {
    direction: 'server → client',
    message: '{ "type": "ended", "reason": "peer", "detail": null, "durationSeconds": 42 }',
    description: 'The call is over; the server closes the WebSocket right after (code 1000).',
  },
]

const callSocketCloseCodes = [
  { code: 1000, description: 'Call ended.' },
  { code: 4000, description: "Another client opened this call's WebSocket and took over." },
  {
    code: 4001,
    description: 'Invalid, expired or already used token, or the call is already over.',
  },
]

function callSocketNodeExample(baseUrl: string) {
  return [
    `import WebSocket from 'ws'`,
    ``,
    `const API = '${baseUrl}'`,
    `const headers = { Authorization: \`Bearer \${process.env.API_KEY}\`, 'Content-Type': 'application/json' }`,
    ``,
    `// 1. Call (or answer: POST /connections/{key}/calls/{callId}/answer)`,
    `const response = await fetch(\`\${API}/connections/${KEY}/calls\`, {`,
    `  method: 'POST',`,
    `  headers,`,
    `  body: JSON.stringify({ to: '5511988887777' }),`,
    `})`,
    `const { data } = await response.json()`,
    ``,
    `// 2. Open the media within 20 s`,
    `const ws = new WebSocket(data.socketUrl)`,
    ``,
    `ws.on('message', (message, isBinary) => {`,
    `  if (!isBinary) {`,
    `    const event = JSON.parse(message.toString())`,
    `    if (event.type === 'call') console.log('status:', event.call.status)`,
    `    if (event.type === 'ended') console.log('end:', event.reason, event.durationSeconds)`,
    `    return`,
    `  }`,
    `  if (message[0] === 1) {`,
    `    const pcm = message.subarray(1) // 960 s16le samples, 16 kHz, mono (60 ms)`,
    `    // ...play, record or send it to your voice AI`,
    `  }`,
    `})`,
    ``,
    `// 3. Send your audio: one 60 ms frame per message, in real time`,
    `function sendAudio(pcm /* Int16Array(960) */) {`,
    `  const frame = Buffer.alloc(1 + 1920)`,
    `  frame[0] = 1`,
    `  Buffer.from(pcm.buffer, pcm.byteOffset, 1920).copy(frame, 1)`,
    `  if (ws.readyState === WebSocket.OPEN) ws.send(frame)`,
    `}`,
    ``,
    `// Hang up: ws.send(JSON.stringify({ type: 'hangup' }))`,
  ].join('\n')
}

function callSocketAuthExample(baseUrl: string) {
  const ws = baseUrl.replace(/^http/, 'ws')
  return [
    `# With the token from the call routes (works even in the browser)`,
    `${ws}${CALL_SOCKET_PATH}?token=<token>`,
    ``,
    `# Or directly with the API key, server to server`,
    `${ws}${CALL_SOCKET_PATH}?callId=<callId>&key=<key>`,
    `Authorization: Bearer <API_KEY>`,
  ].join('\n')
}

/* --------------------------------- Errors --------------------------------- */

const errorCodes = [
  { code: 'unauthorized', status: 401, description: 'Missing or invalid API key.' },
  { code: 'api_disabled', status: 503, description: 'API_KEY is not set on the server.' },
  { code: 'validation_error', status: 422, description: 'Invalid fields; see `details`.' },
  { code: 'invalid_message_type', status: 400, description: 'Unsupported `type` value.' },
  {
    code: 'invalid_request',
    status: 400,
    description: 'Inconsistent request (e.g. media without a source).',
  },
  { code: 'invalid_locale', status: 400, description: 'Unsupported language (POST /locale).' },
  {
    code: 'connection_not_found',
    status: 404,
    description: 'There is no connection with that key.',
  },
  {
    code: 'connection_locked',
    status: 409,
    description: 'The connection is open on another server instance.',
  },
  {
    code: 'connection_not_open',
    status: 409,
    description: 'The connection is not open for sending.',
  },
  {
    code: 'already_paired',
    status: 409,
    description: 'The connection is already paired with a device.',
  },
  {
    code: 'number_not_on_whatsapp',
    status: 404,
    description: 'The recipient number does not have WhatsApp.',
  },
  {
    code: 'message_not_found',
    status: 404,
    description: 'Message not found in the given chat.',
  },
  { code: 'chat_not_found', status: 404, description: 'Chat not found.' },
  { code: 'qr_not_available', status: 404, description: 'There is no QR code at the moment.' },
  { code: 'media_not_found', status: 404, description: 'Media not downloaded or file missing.' },
  {
    code: 'call_not_found',
    status: 404,
    description: 'The call is neither ringing nor ongoing on this connection.',
  },
  {
    code: 'calls_disabled',
    status: 503,
    description: 'Calls are disabled on the server (WHATSAPP_CALLS_ENABLED=false).',
  },
  {
    code: 'media_not_downloaded',
    status: 409,
    description: 'The audio has not been downloaded to the server yet.',
  },
  { code: 'ai_error', status: 502, description: 'The AI provider refused or failed; see message.' },
  { code: 'route_not_found', status: 404, description: 'Route does not exist.' },
  { code: 'timeout', status: 504, description: 'WhatsApp did not respond in time.' },
  { code: 'internal_error', status: 500, description: 'Unexpected server error.' },
]

/* ------------------------- Real time (Redis Pub/Sub) ------------------------ */

const pubsubEvents: ApiDocsContent['pubsubEvents'] = [
  {
    group: 'Connection',
    events: [
      {
        event: 'connection.update',
        description: 'Status changed (qr, connecting, open, closed, logged_out, replaced).',
        data: '{ status, previous, jid, phone, pushName, reconnect }',
      },
      {
        event: 'connection.qr',
        description: 'New QR code to pair (changes every ~20 s).',
        data: '{ qr }',
      },
      {
        event: 'connection.reconnecting',
        description: 'The connection dropped and automatic reconnection was scheduled.',
        data: '{ attempt, delayMs, nextAttemptAt, reason }',
      },
    ],
  },
  {
    group: 'Messages',
    events: [
      {
        event: 'messages.upsert',
        description:
          'New messages, received or sent (including from the phone). Replies to buttons and lists carry `reply`.',
        data: '[{ messageId, chatJid, chatType, fromMe, senderJid, pushName, type, text, status, quotedId, sentAt, media, pollOptions, reply, upsertType, raw }]',
      },
      {
        event: 'messages.update',
        description: 'Status (1 pending → 4 read, 5 played), deleted, edited or poll votes.',
        data: '[{ chatJid, messageId, fromMe, status?, deleted?, editedText?, pollVotes? }]',
      },
      {
        event: 'messages.delete',
        description: 'Messages removed, or the whole chat cleared (`all: true`).',
        data: '{ all, chatJid } | { all, keys: [{ chatJid, messageId, fromMe }] }',
      },
      {
        event: 'messages.reaction',
        description: 'Reaction added, changed or removed.',
        data: '[{ chatJid, messageId, senderJid, emoji, removed }]',
      },
      {
        event: 'messages.receipt',
        description: 'Per-person receipt (groups): delivered, read, played.',
        data: '[{ chatJid, messageId, userJid, deliveredAt, readAt, playedAt }]',
      },
      {
        event: 'media.downloaded',
        description: 'The media was saved to disk and can now be downloaded through the API.',
        data: '{ id, messageId, chatJid, mediaType, mimetype, fileName, size, status, url }',
      },
      {
        event: 'media.failed',
        description: 'The download failed after all attempts, or was skipped because of its size.',
        data: '{ id, messageId, chatJid, mediaType, status, error }',
      },
    ],
  },
  {
    group: 'Chats and contacts',
    events: [
      {
        event: 'chats.upsert / chats.update',
        description: 'Chat created or changed. Only the changed fields are sent.',
        data: '[{ jid, type, name?, unreadCount?, archived?, pinned?, muteEndTime?, readOnly?, conversationTimestamp? }]',
      },
      { event: 'chats.delete', description: 'Chats deleted.', data: '[jid]' },
      {
        event: 'contacts.upsert / contacts.update',
        description: 'New or changed contact.',
        data: '[{ jid, lid, phoneNumber, name, notify, verifiedName, imgUrl }]',
      },
      {
        event: 'presence.update',
        description: 'Typing, recording, online or offline (not saved).',
        data: '{ chatJid, presences: [{ jid, presence, lastSeen }] }',
      },
      {
        event: 'blocklist.update',
        description: 'Contacts blocked or unblocked.',
        data: '{ type: "add" | "remove" | "set", jids }',
      },
      {
        event: 'call',
        description: 'Call received, accepted, declined or ended.',
        data: '[{ id, chatJid, from, groupJid, isVideo, isGroup, status, offline, date }]',
      },
    ],
  },
  {
    group: 'Calls through the API and the interface',
    events: [
      {
        event: 'call.incoming',
        description:
          'Ringing call that can be answered through the API (POST .../calls/{id}/answer).',
        data: '{ id, from, callerPn, name, isVideo, isGroup, groupJid }',
      },
      {
        event: 'call.state',
        description: 'A call answered or placed here changed status (ringing, active...).',
        data: '{ id, status, direction, peer }',
      },
      {
        event: 'call.ended',
        description: 'A call answered or placed here ended.',
        data: '{ id, direction, peer, reason, detail, durationSeconds }',
      },
      {
        event: 'call.recorded',
        description: 'The call recording was saved (connections with recordCalls).',
        data: '{ id, direction, peer, durationSeconds, size, video }',
      },
    ],
  },
  {
    group: 'Groups, labels and channels',
    events: [
      {
        event: 'groups.upsert / groups.update',
        description: 'Group or community created or changed (WhatsApp metadata).',
        data: '[{ id, subject, desc, owner, announce, restrict, ... }]',
      },
      {
        event: 'groups.participants',
        description: 'Participants added, removed, promoted or demoted.',
        data: '{ groupJid, action, author, participants: [{ jid, phoneNumber, admin }] }',
      },
      {
        event: 'groups.join_request',
        description: 'Request to join the group (created, approved, declined).',
        data: '{ groupJid, participantJid, participantPn, action, method, author }',
      },
      {
        event: 'labels.edit / labels.association',
        description: 'Label (WhatsApp Business) created or changed, or applied to a chat.',
        data: '{ id, name, color, ... } | { action, type, chatId, labelId, messageId? }',
      },
      {
        event: 'newsletter.view / newsletter.reaction',
        description: 'Views and reactions on channel messages.',
        data: '{ id, server_id, ... }',
      },
      {
        event: 'history.sync',
        description: 'A batch of history arrived (totals only; the data goes to the database).',
        data: '{ chats, contacts, messages, syncType, progress, isLatest }',
      },
    ],
  },
]

const pubsubEnvelopeExample = JSON.stringify(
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
        pushName: 'Mary',
        type: 'conversation',
        text: 'Hi! Are you open tomorrow?',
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

function pubsubCliExample(prefix: string) {
  return [
    `# Everything, from every connection`,
    `redis-cli SUBSCRIBE ${prefix}:events`,
    ``,
    `# Everything from one connection`,
    `redis-cli PSUBSCRIBE "${prefix}:${KEY}:*"`,
    ``,
    `# Only new messages, from any connection`,
    `redis-cli PSUBSCRIBE "${prefix}:*:messages.upsert"`,
  ].join('\n')
}

function pubsubNodeExample(prefix: string) {
  return [
    `import Redis from 'ioredis'`,
    ``,
    `// A connection in subscriber mode cannot run other commands.`,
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
    `  if (event === 'connection.update') console.log(sessionKey, 'is now', data.status)`,
    `})`,
  ].join('\n')
}

const content: ApiDocsContent = {
  sections,
  errorCodes,
  callSocketControl,
  callSocketCloseCodes,
  callSocketNodeExample,
  callSocketAuthExample,
  pubsubEvents,
  pubsubEnvelopeExample,
  pubsubCliExample,
  pubsubNodeExample,
}

export default content
