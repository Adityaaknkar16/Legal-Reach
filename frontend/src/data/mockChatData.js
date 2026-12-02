/**
 * Toggle this flag to `true` to preview the rebuilt chat UI with mock data
 * without needing a running backend, or append `?mock=true` to `/chat`.
 */
export const USE_MOCK_CHAT = false;

const createSampleWavDataUri = (seconds = 3) => {
  const sampleRate = 8000;
  const numSamples = sampleRate * seconds;
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);

  for (let i = 0; i < numSamples; i += 1) {
    const env = Math.sin((Math.PI * i) / numSamples);
    const wave = Math.sin((2 * Math.PI * 330 * i) / sampleRate) * 0.35;
    view.setUint8(44 + i, Math.max(0, Math.min(255, Math.floor(128 + wave * env * 60))));
  }

  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${btoa(binary)}`;
};

const sampleAudio = createSampleWavDataUri(4);
const now = Date.now();
const min = 60 * 1000;
const day = 24 * 60 * min;

export const MOCK_CONVERSATIONS = [
  {
    _id: 'mock-lawyer-1',
    name: 'Adv. Meera Kulkarni',
    role: 'lawyer',
    specialization: 'Property & Civil Litigation',
    profilePic: '',
    online: true,
    pinned: true,
    unreadCount: 0,
    isTyping: false,
    lastSeen: 'Online',
    lastMessage: {
      _id: 'm1-last',
      senderId: 'mock-lawyer-1',
      type: 'text',
      text: 'Please review the attached title deed summary.',
      status: 'read',
      createdAt: new Date(now - 4 * min).toISOString()
    }
  },
  {
    _id: 'mock-lawyer-2',
    name: 'Adv. Rohan Deshmukh',
    role: 'lawyer',
    specialization: 'Corporate Law',
    profilePic: '',
    online: true,
    pinned: false,
    unreadCount: 2,
    isTyping: true,
    lastSeen: 'Online',
    lastMessage: {
      _id: 'm2-last',
      senderId: 'mock-lawyer-2',
      type: 'text',
      text: 'NDA clause 4 needs revision before signing.',
      status: 'delivered',
      createdAt: new Date(now - 22 * min).toISOString()
    }
  },
  {
    _id: 'mock-lawyer-3',
    name: 'Adv. Ananya Iyer',
    role: 'lawyer',
    specialization: 'Family Law',
    profilePic: '',
    online: false,
    pinned: false,
    unreadCount: 3,
    isTyping: false,
    lastSeen: 'Last seen 1h ago',
    lastMessage: {
      _id: 'm3-last',
      senderId: 'mock-lawyer-3',
      type: 'text',
      text: 'Mediation slot confirmed for Friday 11:00 AM.',
      status: 'delivered',
      createdAt: new Date(now - 3 * 60 * min).toISOString()
    }
  }
];

export const MOCK_MESSAGES_BY_PEER = {
  'mock-lawyer-1': [
    {
      _id: 'm-101',
      conversationId: 'conv-1',
      senderId: 'mock-lawyer-1',
      type: 'text',
      text: 'Good morning! I finished reviewing your property registration papers.',
      status: 'read',
      createdAt: new Date(now - day - 40 * min).toISOString()
    },
    {
      _id: 'm-102',
      conversationId: 'conv-1',
      senderId: 'me',
      type: 'text',
      text: 'Thank you Counsel. Could you share the key findings and fee breakdown?',
      status: 'read',
      createdAt: new Date(now - day - 32 * min).toISOString()
    },
    {
      _id: 'm-103',
      conversationId: 'conv-1',
      senderId: 'mock-lawyer-1',
      type: 'summary',
      text: 'Here is your Consultation Summary:',
      stats: [
        { label: 'Case Type', value: 'Title Deed', icon: 'scale' },
        { label: 'Consult Fee', value: 'Rs. 2,500', icon: 'wallet' },
        { label: 'Next Date', value: '14 Dec', icon: 'calendar' }
      ],
      status: 'read',
      createdAt: new Date(now - 50 * min).toISOString()
    },
    {
      _id: 'm-104',
      conversationId: 'conv-1',
      senderId: 'mock-lawyer-1',
      type: 'attachments',
      text: 'Here are the documents:',
      attachments: [
        {
          url: 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=600&q=80',
          name: 'Property_Survey_Map.jpg',
          mimeType: 'image/jpeg'
        },
        {
          url: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=600&q=80',
          name: 'Signed_Affidavit_Page1.jpg',
          mimeType: 'image/jpeg'
        },
        {
          url: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=600&q=80',
          name: 'Draft_Agreement.pdf',
          mimeType: 'application/pdf'
        },
        {
          url: 'https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&w=600&q=80',
          name: 'Index_II_Extract.pdf',
          mimeType: 'application/pdf'
        },
        {
          url: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=600&q=80',
          name: 'Stamp_Duty_Receipt.jpg',
          mimeType: 'image/jpeg'
        }
      ],
      status: 'read',
      createdAt: new Date(now - 25 * min).toISOString()
    },
    {
      _id: 'm-105',
      conversationId: 'conv-1',
      senderId: 'me',
      type: 'voice',
      text: 'Voice note',
      audioUrl: sampleAudio,
      duration: 4,
      status: 'read',
      createdAt: new Date(now - 14 * min).toISOString()
    },
    {
      _id: 'm-106',
      conversationId: 'conv-1',
      senderId: 'mock-lawyer-1',
      type: 'appointment',
      text: 'Consultation slot requested for final deed signing.',
      appointmentData: {
        appointmentId: 'mock-appt-1',
        title: 'Deed Verification & Signing Review',
        date: '2026-12-14',
        time: '11:00 AM',
        status: 'pending'
      },
      status: 'read',
      createdAt: new Date(now - 6 * min).toISOString()
    }
  ],
  'mock-lawyer-2': [
    {
      _id: 'm-201',
      conversationId: 'conv-2',
      senderId: 'mock-lawyer-2',
      type: 'text',
      text: 'NDA clause 4 needs revision before signing.',
      status: 'delivered',
      createdAt: new Date(now - 22 * min).toISOString()
    }
  ],
  'mock-lawyer-3': [
    {
      _id: 'm-301',
      conversationId: 'conv-3',
      senderId: 'mock-lawyer-3',
      type: 'text',
      text: 'Mediation slot confirmed for Friday 11:00 AM.',
      status: 'delivered',
      createdAt: new Date(now - 3 * 60 * min).toISOString()
    }
  ]
};
