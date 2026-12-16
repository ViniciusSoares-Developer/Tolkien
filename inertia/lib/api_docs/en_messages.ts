/**
 * API docs in English: shared fields and the message types of
 * POST /connections/{key}/messages. Used by `en.ts`.
 */
import { EXAMPLE_GROUP as GROUP, type Field, type MessageVariant } from './types'

export const toField: Field = {
  name: 'to',
  type: 'string',
  required: true,
  description:
    'Recipient: number with country code (digits only, e.g. 5511988887777) or JID (group, channel, contact). Numbers are checked on WhatsApp, which also resolves the Brazilian ninth digit.',
}

const commonFields: Field[] = [
  toField,
  {
    name: 'quotedId',
    type: 'string',
    description: 'ID of a message in the same chat to reply to (quote).',
  },
  {
    name: 'mentions',
    type: 'string[]',
    description: 'Mentioned numbers or JIDs. Write @5511988887777 in the text for it to show.',
  },
  {
    name: 'delayMs',
    type: 'number',
    description:
      'Shows "typing…" (or "recording…" for audio) for this long before sending. Max. 15000.',
  },
]

const mediaFields: Field[] = [
  {
    name: 'media.url',
    type: 'string',
    description: 'Public URL (http/https) of the file. The server downloads and sends it.',
  },
  {
    name: 'media.base64',
    type: 'string',
    description: 'File in base64, with or without the data:<mime>;base64, prefix',
  },
  {
    name: 'media.mimetype',
    type: 'string',
    description: 'File type. If omitted, it is inferred from the extension or the data URL.',
  },
  {
    name: 'media.fileName',
    type: 'string',
    description: 'File name (used to infer the type).',
  },
  {
    name: 'file',
    type: 'file',
    description: 'Alternative with multipart/form-data: send the file in this field.',
  },
]

const headerDescription =
  'Optional: { title } or a media { image | video | document: { url | base64, mimetype?, fileName? } } shown at the top.'

export const messageVariants: MessageVariant[] = [
  {
    type: 'text',
    title: 'Text',
    description: 'Text message, with mentions and link preview.',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', required: true, description: 'Message content.' },
      {
        name: 'linkPreview',
        type: 'boolean',
        description: 'false turns off the preview of the first link. Default: true.',
      },
    ],
    example: {
      body: {
        type: 'text',
        to: '5511988887777',
        text: 'Hi! Your order #1234 is out for delivery 🚚',
        delayMs: 1500,
      },
    },
  },
  {
    type: 'image',
    title: 'Image',
    description: 'JPEG, PNG or WebP, with an optional caption.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'caption', type: 'string', description: 'Caption.' },
      { name: 'viewOnce', type: 'boolean', description: 'View once.' },
    ],
    example: {
      body: {
        type: 'image',
        to: '5511988887777',
        media: { url: 'https://example.com/product.jpg' },
        caption: 'Check out the new product',
      },
    },
  },
  {
    type: 'video',
    title: 'Video',
    description: 'MP4 (H.264/AAC). Can be sent as a GIF or a round video note.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'caption', type: 'string', description: 'Caption.' },
      { name: 'gifPlayback', type: 'boolean', description: 'Shows as a GIF (muted, looping).' },
      { name: 'ptv', type: 'boolean', description: 'Video note (circle).' },
      { name: 'viewOnce', type: 'boolean', description: 'View once.' },
    ],
    example: {
      form: {
        type: 'video',
        to: '5511988887777',
        caption: 'Installation tutorial',
        file: '@tutorial.mp4',
      },
    },
  },
  {
    type: 'audio',
    title: 'Audio',
    description:
      'Audio file or voice message. To play as voice on the phone, send OGG with the Opus codec and ptt: true.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'ptt', type: 'boolean', description: 'Sends as a voice message.' },
      { name: 'viewOnce', type: 'boolean', description: 'View once.' },
    ],
    example: {
      body: {
        type: 'audio',
        to: '5511988887777',
        media: { url: 'https://example.com/note.ogg' },
        ptt: true,
      },
    },
  },
  {
    type: 'document',
    title: 'Document',
    description: 'Any file (PDF, spreadsheet, ZIP...). Also sends images without compression.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'fileName', type: 'string', description: 'Name shown on WhatsApp.' },
      { name: 'caption', type: 'string', description: 'Caption.' },
    ],
    example: {
      body: {
        type: 'document',
        to: '5511988887777',
        media: { base64: 'JVBERi0xLjQKJ...', mimetype: 'application/pdf' },
        fileName: 'invoice-december.pdf',
        caption: 'Here is the invoice',
      },
    },
  },
  {
    type: 'file',
    title: 'File',
    description:
      'Same as "document": sends any file without compression. Good for direct multipart uploads.',
    fields: [
      ...commonFields,
      ...mediaFields,
      { name: 'fileName', type: 'string', description: 'Name shown on WhatsApp.' },
      { name: 'caption', type: 'string', description: 'Caption.' },
    ],
    example: {
      form: {
        type: 'file',
        to: '5511988887777',
        caption: 'Monthly report',
        file: '@report.xlsx',
      },
    },
  },
  {
    type: 'sticker',
    title: 'Sticker',
    description: '512×512 WebP image (static or animated).',
    fields: [toField, ...mediaFields],
    example: {
      body: {
        type: 'sticker',
        to: '5511988887777',
        media: { url: 'https://example.com/sticker.webp' },
      },
    },
  },
  {
    type: 'location',
    title: 'Location',
    description: 'Point on the map with optional name and address.',
    fields: [
      ...commonFields,
      { name: 'latitude', type: 'number', required: true, description: 'Between -90 and 90.' },
      { name: 'longitude', type: 'number', required: true, description: 'Between -180 and 180.' },
      { name: 'name', type: 'string', description: 'Place name.' },
      { name: 'address', type: 'string', description: 'Address.' },
    ],
    example: {
      body: {
        type: 'location',
        to: '5511988887777',
        latitude: -23.561414,
        longitude: -46.655881,
        name: 'Paulista Store',
        address: 'Av. Paulista, 1000 - São Paulo/SP',
      },
    },
  },
  {
    type: 'contact',
    title: 'Contact',
    description: 'One or more contact cards (vCard).',
    fields: [
      ...commonFields,
      {
        name: 'contacts',
        type: 'object[]',
        required: true,
        description: 'List (1 to 20) of { name, phone, organization?, email? }.',
      },
    ],
    example: {
      body: {
        type: 'contact',
        to: '5511988887777',
        contacts: [{ name: 'Tech Support', phone: '5511933334444', organization: 'Tolkien' }],
      },
    },
  },
  {
    type: 'poll',
    title: 'Poll',
    description: 'Poll with 2 to 12 options. Votes show up in the message list.',
    fields: [
      ...commonFields,
      { name: 'name', type: 'string', required: true, description: 'Question.' },
      {
        name: 'options',
        type: 'string[]',
        required: true,
        description: '2 to 12 options, no repeats.',
      },
      { name: 'multiple', type: 'boolean', description: 'Allows picking several options.' },
    ],
    example: {
      body: {
        type: 'poll',
        to: GROUP,
        name: 'Which day is best for the meeting?',
        options: ['Monday', 'Wednesday', 'Friday'],
        multiple: false,
      },
    },
  },
  {
    type: 'reaction',
    title: 'Reaction',
    description: 'Reacts to a message with an emoji. Send an empty emoji ("") to remove it.',
    fields: [
      toField,
      { name: 'messageId', type: 'string', required: true, description: 'Message ID.' },
      { name: 'emoji', type: 'string', required: true, description: 'Emoji, or "" to remove.' },
    ],
    example: {
      body: { type: 'reaction', to: '5511988887777', messageId: '3EB0A1B2C3D4E5F6', emoji: '👍' },
    },
  },
  {
    type: 'edit',
    title: 'Edit',
    description: 'Edits the text or caption of a message sent by the account (up to 15 min).',
    fields: [
      toField,
      { name: 'messageId', type: 'string', required: true, description: 'ID of the sent message.' },
      { name: 'text', type: 'string', required: true, description: 'New text.' },
    ],
    example: {
      body: {
        type: 'edit',
        to: '5511988887777',
        messageId: '3EB0C431C26A1D9F5E21',
        text: 'Hi! Your order #1235 is out for delivery 🚚',
      },
    },
  },
  {
    type: 'delete',
    title: 'Delete',
    description:
      "Deletes the message for everyone (your own, or others' in groups where you are an admin).",
    fields: [
      toField,
      { name: 'messageId', type: 'string', required: true, description: 'Message ID.' },
    ],
    example: { body: { type: 'delete', to: '5511988887777', messageId: '3EB0C431C26A1D9F5E21' } },
  },
  {
    type: 'forward',
    title: 'Forward',
    description: 'Forwards a saved message from one chat to another.',
    fields: [
      toField,
      {
        name: 'from',
        type: 'string',
        required: true,
        description: 'Source chat (number or JID).',
      },
      {
        name: 'messageId',
        type: 'string',
        required: true,
        description: 'ID of the original message.',
      },
    ],
    example: {
      body: { type: 'forward', to: GROUP, from: '5511988887777', messageId: '3EB0A1B2C3D4E5F6' },
    },
  },
  {
    type: 'buttons',
    title: 'Buttons',
    description:
      'Text with up to 3 quick reply buttons. When the person taps one, a message arrives with the button id (see "reply" in the message list).',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', required: true, description: 'Main text.' },
      { name: 'footer', type: 'string', description: 'Grey footer (up to 60 characters).' },
      { name: 'header', type: 'object', description: headerDescription },
      {
        name: 'buttons',
        type: 'object[]',
        required: true,
        description: '1 to 3 buttons { id, text }. The id comes back in the reply.',
      },
    ],
    example: {
      body: {
        type: 'buttons',
        to: '5511988887777',
        text: 'Your order #1234 is ready. How would you like to receive it?',
        footer: 'Tolkien Store',
        buttons: [
          { id: 'delivery', text: 'Delivery' },
          { id: 'pickup', text: 'Pick up in store' },
        ],
      },
    },
  },
  {
    type: 'interactive',
    title: 'Interactive buttons',
    description:
      'Native buttons: up to 10 quick replies ("reply") OR up to 3 actions ("url" opens a link, "call" places a call, "copy" copies a code, such as a Pix key or coupon). Do not mix the two groups: WhatsApp will not show them.',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', required: true, description: 'Main text.' },
      { name: 'footer', type: 'string', description: 'Grey footer.' },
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
        header: { title: 'Payment' },
        text: 'Total: $149.90. Pay with the code or open the invoice.',
        footer: 'Due in 3 days',
        buttons: [
          { type: 'copy', text: 'Copy payment code', code: '00020126580014BR.GOV.BCB.PIX...' },
          { type: 'url', text: 'View invoice', url: 'https://example.com/invoice/1234' },
          { type: 'call', text: 'Talk to an agent', phone: '5511933334444' },
        ],
      },
    },
  },
  {
    type: 'list',
    title: 'List',
    description:
      'Button that opens a list of options in sections (up to 10 items in total). The choice comes back with the item id.',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', required: true, description: 'Main text.' },
      {
        name: 'buttonText',
        type: 'string',
        required: true,
        description: 'Text of the button that opens the list (up to 20 characters).',
      },
      { name: 'title', type: 'string', description: 'Title above the text.' },
      { name: 'footer', type: 'string', description: 'Grey footer.' },
      {
        name: 'sections',
        type: 'object[]',
        required: true,
        description:
          '{ title?, rows: [{ id, title (up to 24), description? (up to 72) }] }. Ids cannot repeat.',
      },
    ],
    example: {
      body: {
        type: 'list',
        to: '5511988887777',
        title: 'Menu',
        text: "Pick today's sandwich 🍔",
        buttonText: 'See options',
        sections: [
          {
            title: 'Sandwiches',
            rows: [
              { id: 'cheeseburger', title: 'Cheeseburger', description: 'Bun, beef, cheese · $5' },
              {
                id: 'salad-burger',
                title: 'Salad burger',
                description: 'With lettuce and tomato · $6',
              },
            ],
          },
          {
            title: 'Drinks',
            rows: [{ id: 'soda', title: 'Soda', description: 'Can · $2' }],
          },
        ],
      },
    },
  },
  {
    type: 'carousel',
    title: 'Carousel',
    description:
      'Up to 10 swipeable cards, each with an image or video, text and up to 3 buttons (same types as "interactive").',
    fields: [
      ...commonFields,
      { name: 'text', type: 'string', description: 'Text above the carousel.' },
      { name: 'footer', type: 'string', description: 'Footer.' },
      {
        name: 'cards',
        type: 'object[]',
        required: true,
        description:
          '{ image | video: { url | base64 }, title?, body?, footer?, buttons: [...] }. Each card needs an image or a video.',
      },
    ],
    example: {
      body: {
        type: 'carousel',
        to: '5511988887777',
        text: 'Deals of the week',
        cards: [
          {
            image: { url: 'https://example.com/sneakers.jpg' },
            title: 'Runner sneakers',
            body: 'From $79 to $59',
            buttons: [{ type: 'url', text: 'Buy', url: 'https://example.com/sneakers' }],
          },
          {
            image: { url: 'https://example.com/backpack.jpg' },
            title: 'Trail backpack',
            body: 'From $49 to $37',
            buttons: [{ type: 'url', text: 'Buy', url: 'https://example.com/backpack' }],
          },
        ],
      },
    },
  },
  {
    type: 'event',
    title: 'Event',
    description:
      'Event invite with optional date, place and call link. Participants RSVP on WhatsApp.',
    fields: [
      ...commonFields,
      { name: 'name', type: 'string', required: true, description: 'Event name.' },
      { name: 'description', type: 'string', description: 'Description.' },
      {
        name: 'startDate',
        type: 'string',
        required: true,
        description: 'Start in ISO 8601, e.g. 2026-12-20T19:00:00-03:00',
      },
      { name: 'endDate', type: 'string', description: 'End in ISO 8601 (after the start).' },
      {
        name: 'location',
        type: 'object',
        description: '{ latitude, longitude, name?, address? }',
      },
      { name: 'call', type: 'string', description: '"audio" or "video": creates a call link.' },
      { name: 'extraGuestsAllowed', type: 'boolean', description: 'Allows bringing guests.' },
    ],
    example: {
      body: {
        type: 'event',
        to: GROUP,
        name: 'Year-end party',
        description: 'Bring a secret Santa gift of up to $10 🎁',
        startDate: '2026-12-20T19:00:00-03:00',
        endDate: '2026-12-20T23:00:00-03:00',
        location: {
          latitude: -23.561414,
          longitude: -46.655881,
          name: 'Central Restaurant',
          address: 'Av. Paulista, 1000',
        },
      },
    },
  },
  {
    type: 'album',
    title: 'Album',
    description:
      '2 to 30 photos and videos grouped in a single message, each with an optional caption.',
    fields: [
      toField,
      { name: 'quotedId', type: 'string', description: 'Replies to (quotes) this message.' },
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
          {
            type: 'image',
            media: { url: 'https://example.com/living-room.jpg' },
            caption: 'Living room',
          },
          { type: 'image', media: { url: 'https://example.com/kitchen.jpg' }, caption: 'Kitchen' },
          { type: 'video', media: { url: 'https://example.com/tour.mp4' } },
        ],
      },
    },
  },
  {
    type: 'pin',
    title: 'Pin',
    description: 'Pins a message to the top of the chat for 24 h, 7 days or 30 days; or unpins it.',
    fields: [
      toField,
      { name: 'messageId', type: 'string', required: true, description: 'Message ID.' },
      {
        name: 'duration',
        type: 'number',
        description: '86400 (24 h), 604800 (7 days) or 2592000 (30 days). Default: 7 days.',
      },
      { name: 'unpin', type: 'boolean', description: 'true to unpin.' },
    ],
    example: {
      body: { type: 'pin', to: GROUP, messageId: '3EB0C431C26A1D9F5E21', duration: 86400 },
    },
  },
]
