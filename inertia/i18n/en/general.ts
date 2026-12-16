/** Shared words, navigation, public pages, login and error pages. */
export default {
  common: {
    language: 'Language',
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    remove: 'Remove',
    copy: 'Copy',
    copied: 'Copied',
    search: 'Search',
    loading: 'Loading…',
    all: 'All',
    back: 'Back',
    download: 'Download',
  },

  nav: {
    home: 'Home',
    logs: 'Logs',
    logout: 'Sign out',
    openPanel: 'Open panel',
    signIn: 'Sign in',
  },

  auth: {
    brandTitle: 'All your WhatsApp connections in one place.',
    brandDescription: 'Chats, groups, communities and channels synced and safely stored.',
    signIn: 'Sign in',
    intro: 'Enter the access key defined in the environment.',
    accessKey: 'Access key',
    accessKeyHelp: 'Set in APP_ACCESS_KEY in the .env file',
  },

  dashboard: {
    welcome: 'Welcome to Tolkien',
    pickStart: 'Choose where to start.',
    connectionsTitle: 'WhatsApp connections',
    connectionsDescription: 'See the connected numbers, the status of each one and the chats.',
    newConnectionTitle: 'New connection',
    newConnectionDescription: 'Connect another number by scanning the QR code with your phone.',
  },

  home: {
    heroTitle: 'Your WhatsApp, organized and saved.',
    heroDescription:
      'Manage several WhatsApp connections, follow chats in real time and keep the whole history in your own database.',
    sectionTitle: 'Everything that happens on WhatsApp, recorded',
    sectionDescription:
      'From the QR code to the downloaded file, every event is saved and available in the panel.',
    features: {
      multi: {
        title: 'Multiple connections',
        description:
          'Connect as many numbers as you want by scanning the QR code. Each one is isolated.',
      },
      history: {
        title: 'Saved history',
        description: 'Messages, contacts, groups, communities and channels stored in PostgreSQL.',
      },
      media: {
        title: 'Media on disk',
        description: 'Photos, videos, audio and documents downloaded automatically.',
      },
      receipts: {
        title: 'Who read it',
        description: 'See who received, read or listened to each message sent in groups.',
      },
      realtime: {
        title: 'Real time',
        description: 'Screens update on their own when messages arrive or statuses change.',
      },
      secure: {
        title: 'Secure',
        description: 'Credentials encrypted with AES-256-GCM and key-based access.',
      },
    },
  },

  errors: {
    notFoundTitle: 'Page not found',
    notFoundDescription: 'The address you tried to open does not exist or was moved.',
    serverErrorTitle: 'Server error',
    serverErrorHeading: 'Something went wrong',
    serverErrorDescription:
      'The server hit an unexpected error. Try again in a moment; if it keeps happening, check the logs.',
    backHome: 'Back to home',
  },
}
