/** Connection detail page (/whatsapp/:key). */
export default {
  connection: {
    title: 'Connection',
    pairAgain: 'Pair again',
    reconnect: 'Reconnect',
    moreActions: 'More actions',
    logoutDevice: 'Log out device',
    createdOn: 'Created on {date}',
    youPrefix: 'You: {text}',
    aiOn: 'AI on',
    searchPlaceholder: 'Search chats and messages',
    messagesWith: 'Messages with “{q}”',
    noMessagesFound:
      'No messages found. Search understands plurals and word forms (“invoices” finds “invoice”); use quotes for an exact phrase and -word to exclude.',
    retention: 'Data retention',
    callsCard: 'Calls',

    confirm: {
      logout: {
        title: 'Log out the device?',
        description: 'The history stays saved, but you will need to scan the QR code again.',
        label: 'Log out',
      },
      logoutWipe: {
        title: 'Log out the device and delete the data?',
        description:
          '“Keep data on logout” is off: messages, contacts, groups and media of this connection will be deleted. This cannot be undone.',
        label: 'Log out and delete',
      },
      purge: {
        title: 'Delete the connection and all its data?',
        description:
          'Messages, contacts, groups and media of this connection will be deleted. This cannot be undone.',
        label: 'Delete everything',
      },
    },

    settings: {
      importHistory: {
        label: 'Collect old history',
        description:
          'When pairing, imports the old messages that are on the phone. When off, only messages from the moment it connects are saved (chats and contacts are still imported). Applies to the next pairing.',
      },
      keepDeletedMessages: {
        label: 'Keep deleted messages',
        description:
          'When someone deletes a message for everyone, the text and media stay saved (marked as deleted). When off, only the “Message deleted” notice remains.',
      },
      keepDataOnLogout: {
        label: 'Keep data on logout',
        description:
          'When logging out (here, through the API or on the phone), contacts, chats, messages and media stay saved. When off, everything is deleted and only the connection remains.',
      },
      recordCalls: {
        label: 'Record calls',
        description:
          'Records the calls placed or answered on this screen and saves them to disk on the server: the audio (you on one channel, the contact on the other) and, in video calls, the picture of each side. Calls answered on the phone are not recorded.',
      },
      analyzeCallRecordings: {
        label: 'Analyze recordings with AI',
        description:
          "When a recording is saved, the AI transcribes the audio and writes a summary with topics, tone, requests and next steps. Uses the connection's AI provider and the transcription set up in it.",
      },
      analyzeNeedsRecording: 'Only works with “Record calls” on.',
      analyzeNeedsAi: 'Set up the AI provider below for the analyses to run.',
    },

    skipMedia: {
      label: "Don't download media",
      description:
        'Check the types that should not be downloaded to the server. The message stays saved (with caption and file name), only the file is not downloaded. Applies to upcoming media and to the ones still in the queue.',
    },
    mediaKinds: {
      image: 'Images',
      video: 'Videos',
      audio: 'Audio',
      document: 'Documents',
      sticker: 'Stickers',
    },

    recordingNotice: {
      title: 'Let people know before recording',
      description:
        "Recording a conversation involves personal data (privacy laws such as GDPR and LGPD). Tell the other person at the start of the call and use the recordings only for the stated purpose. Recordings are kept in the server's media folder and are deleted with the connection data.",
    },

    ai: {
      title: 'Artificial intelligence',
      test: 'Test',
      edit: 'Edit',
      configure: 'Set up',
      model: 'model',
      contextSummary: 'last {n} messages as context.',
      usageBefore: 'Turn on',
      usage: 'AI usage',
      usageAfter: 'in each chat the AI should reply to.',
      none: 'No provider set up. Set up Claude, ChatGPT, another compatible API or a local AI to automatically reply to chats with “AI usage” on.',
      modalTitle: 'AI provider',
      modalDescription: 'Used in chats with “AI usage” on.',
      provider: 'Provider',
      modelLabel: 'Model',
      providers: {
        anthropic: { label: 'Claude (Anthropic)', description: 'Anthropic API.' },
        openai: { label: 'ChatGPT (OpenAI)', description: 'OpenAI API.' },
        compatible: {
          label: 'Other compatible API',
          description: 'Any API in the OpenAI format (OpenRouter, Groq, DeepSeek…).',
        },
        local: {
          label: 'Local AI',
          description: 'Server on your network in the OpenAI format (Ollama, LM Studio, vLLM…).',
        },
      },
      modelHints: {
        openai: 'Model name at OpenAI',
        compatible: 'Model name at the provider',
        local: 'e.g. llama3.1 (Ollama)',
      },
      baseUrl: 'API base URL',
      baseUrlHint: 'ends with /v1',
      localHintBefore: 'We call',
      localHintAfter: 'Ollama uses port 11434; LM Studio, 1234.',
      apiKey: 'API key',
      optional: 'optional',
      keySaved: 'A key is already saved. Leave empty to keep it.',
      systemPrompt: 'Instructions for the AI',
      systemPromptHelp:
        "Who the AI is, what it may answer and its tone. Empty uses a default instruction that replies in the contact's language.",
      contextMessages: 'Context messages',
      maxTokens: 'Reply token limit',
      analysisSection: 'Call analysis',
      transcriptionBefore: 'The recording is transcribed at an',
      transcriptionAfter:
        'endpoint in the OpenAI format (OpenAI, Groq, local Whisper server…) and the text is analyzed by the model above.',
      transcriptionAnthropic: 'Anthropic does not transcribe audio: enter the transcription URL.',
      transcriptionDefault: "Empty uses the provider's address and key.",
      transcriptionUrl: 'Transcription URL',
      transcriptionModel: 'Transcription model',
      transcriptionModelHint: 'default: whisper-1',
      transcriptionKey: 'Transcription key',
      transcriptionKeyHelp: "With a custom URL, the provider's key is not sent to it.",
      analysisPrompt: 'Instructions for the analysis',
      analysisPromptHelp:
        'What the AI should extract from each call. Empty uses summary, topics, tone, requests, next steps and outcome.',
    },

    stats: {
      contacts: 'Contacts',
      messages: 'Messages',
      pendingMedia: 'Media in queue',
    },

    tabs: {
      chats: 'Chats',
      calls: 'Calls',
      labels: 'Labels',
      blocked: 'Blocked',
      requests: 'Join requests',
    },

    filters: {
      all: 'All',
      individual: 'Chats',
      group: 'Groups',
      community: 'Communities',
      newsletter: 'Channels',
      status: 'Status',
    },

    qr: {
      alt: 'QR code to connect WhatsApp',
      generating: 'Generating QR code…',
      title: 'Connect WhatsApp',
      refreshHint: 'The code renews itself every few seconds.',
      step1: 'Open WhatsApp on your phone.',
      step2: 'Tap More options (or Settings) and then Linked devices.',
      step3: 'Tap Link a device and point the camera at this code.',
    },

    reconnecting: {
      title: 'Reconnecting automatically',
      scheduled:
        'The connection dropped. Attempt {attempt}, the next one at {date}. Waits grow little by little, up to 5 minutes.',
      running: 'The connection dropped. Attempt {attempt} in progress…',
    },

    loggedOut: {
      title: 'Connection logged out',
      descriptionKept:
        'Logged out on {date}. The history is still saved; use “Pair again” to read a new QR code.',
      descriptionWiped:
        'Logged out on {date}. The connection data was deleted; use “Pair again” to read a new QR code.',
    },

    chats: {
      noResults: 'No chats found',
      noResultsHint: 'Try another filter or search.',
      empty: 'No chats synced yet',
      emptyHint: 'Chats show up here as soon as WhatsApp syncs.',
    },

    calls: {
      call: 'Call',
      outgoing: 'Outgoing',
      incoming: 'Incoming',
      video: 'Video',
      voice: 'Voice',
      inGroup: 'in {group}',
      recording: 'Recording',
      callVoice: 'Call (voice)',
      callVideo: 'Call (video)',
      empty: 'No calls recorded',
    },

    labels: {
      fallback: 'Label {id}',
      counts: '{chats} chats · {messages} messages',
      empty: 'No labels',
      emptyHint: 'Labels only exist on WhatsApp Business.',
    },

    blocked: {
      empty: 'No blocked contacts',
    },

    requests: {
      empty: 'No join requests',
      methods: {
        invite_link: 'Invite link',
        linked_group_join: 'Through the community',
        non_admin_add: 'Added by a member',
      },
      status: {
        created: 'Pending',
        revoked: 'Cancelled',
        rejected: 'Declined',
      },
    },

    recording: {
      title: 'Recording',
      audioFile: 'Audio (WAV)',
      peerFile: "Contact's video (MP4)",
      localFile: 'Your video (MP4)',
      callWith: 'Call with {name}',
      placedOn: 'Placed on {date}',
      receivedOn: 'Received on {date}',
      failed: 'The recording failed',
      failedHint: 'The file could not be saved. Check the server logs.',
      videoHint:
        "Contact's video with yours in the corner; the sound comes from the audio recording.",
      stereoHint: 'Stereo audio: you on the left channel, the contact on the right.',
      confirmDelete: 'Delete it',
      delete: 'Delete recording',
    },

    analysis: {
      title: 'Analysis',
      aiTitle: 'AI analysis',
      queuedHint: 'The transcription may take a few minutes.',
      running: 'The recording is being transcribed and analyzed. This window updates on its own.',
      notYet: 'This recording has not been analyzed yet.',
      transcript: 'Transcript',
      again: 'Analyze again',
      start: 'Analyze with AI',
      status: {
        pending: 'Analysis queued',
        processing: 'Analyzing…',
        done: 'Analyzed',
        failed: 'Analysis failed',
      },
    },
  },
}
