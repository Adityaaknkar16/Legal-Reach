import {
  encryptWithPeerIdentity,
  decryptWithPeerIdentity,
  hasWebCrypto,
  importPeerPublicKey
} from './cryptoUtils';

const FRAME_MAGIC_0 = 0x4c; // 'L'
const FRAME_MAGIC_1 = 0x52; // 'R'
const TRAILER_LEN = 15; // 12B IV + 1B headerLen + 2B magic

const attachedSenders = new WeakSet();
const attachedReceivers = new WeakSet();

export const supportsInsertableStreams = () =>
  typeof window !== 'undefined' &&
  hasWebCrypto() &&
  typeof RTCRtpSender !== 'undefined' &&
  typeof RTCRtpSender.prototype?.createEncodedStreams === 'function' &&
  typeof RTCRtpReceiver !== 'undefined' &&
  typeof RTCRtpReceiver.prototype?.createEncodedStreams === 'function' &&
  typeof TransformStream !== 'undefined';

/**
 * Prioritizes VP8 ahead of other video codecs in m=video SDP lines so browsers
 * using WebRTC Insertable Streams frame encryption never hit H.264 NALU packetizer quirks.
 */
export const preferVp8CodecSdp = (sdp) => {
  if (!sdp || typeof sdp !== 'string') return sdp;
  try {
    const lines = sdp.split('\r\n');
    const videoLineIdx = lines.findIndex((line) => line.startsWith('m=video '));
    if (videoLineIdx === -1) return sdp;

    const vp8Pts = [];
    for (const line of lines) {
      const m = line.match(/^a=rtpmap:(\d+)\s+VP8\/90000/i);
      if (m) vp8Pts.push(m[1]);
    }
    if (vp8Pts.length === 0) return sdp;

    const preferredSet = new Set(vp8Pts);
    for (const line of lines) {
      const rtx = line.match(/^a=fmtp:(\d+)\s+apt=(\d+)/i);
      if (rtx && vp8Pts.includes(rtx[2])) {
        preferredSet.add(rtx[1]);
      }
    }

    const parts = lines[videoLineIdx].split(' ');
    if (parts.length <= 4) return sdp;

    const header = parts.slice(0, 3);
    const pts = parts.slice(3);
    const prioritized = [...pts.filter((pt) => preferredSet.has(pt)), ...pts.filter((pt) => !preferredSet.has(pt))];
    lines[videoLineIdx] = [...header, ...prioritized].join(' ');
    return lines.join('\r\n');
  } catch {
    return sdp;
  }
};

export const generateEphemeralCallKeyPair = async () => {
  if (!hasWebCrypto()) return null;
  const keyPair = await window.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );
  const rawPub = await window.crypto.subtle.exportKey('jwk', keyPair.publicKey);
  return {
    privateKey: keyPair.privateKey,
    publicJwk: { kty: 'EC', crv: 'P-256', x: rawPub.x, y: rawPub.y, ext: true }
  };
};

/**
 * Derives Authenticated Forward-Secret call keys by combining ephemeral per-call ECDH
 * and long-term identity ECDH (when both peers have identity keys).
 */
export const deriveCallSessionKeys = async ({
  myEphPriv,
  peerEphPubJwk,
  myIdentityPriv = null,
  peerIdentityPubJwk = null,
  roomId
}) => {
  if (!hasWebCrypto() || !myEphPriv || !peerEphPubJwk) return null;

  const peerEphKey = await importPeerPublicKey(peerEphPubJwk);
  if (!peerEphKey) return null;

  const ephBits = new Uint8Array(
    await window.crypto.subtle.deriveBits({ name: 'ECDH', public: peerEphKey }, myEphPriv, 256)
  );

  let combinedSecret = ephBits;
  if (myIdentityPriv && peerIdentityPubJwk) {
    try {
      const peerIdKey = await importPeerPublicKey(peerIdentityPubJwk);
      if (peerIdKey) {
        const idBits = new Uint8Array(
          await window.crypto.subtle.deriveBits({ name: 'ECDH', public: peerIdKey }, myIdentityPriv, 256)
        );
        const merged = new Uint8Array(ephBits.length + idBits.length);
        merged.set(ephBits, 0);
        merged.set(idBits, ephBits.length);
        combinedSecret = merged;
      }
    } catch {
      // Proceed with ephemeral ECDH bits if identity cross-check unavailable
    }
  }

  const hkdfBase = await window.crypto.subtle.importKey('raw', combinedSecret, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const salt = new TextEncoder().encode(`LegalReach-Call-v1:${roomId || ''}`);

  const mediaKey = await window.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: new TextEncoder().encode('media-frames-aes256gcm')
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  const sasBits = await window.crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: new TextEncoder().encode('sas-verification')
    },
    hkdfBase,
    128
  );

  return {
    mediaKey,
    sasBytes: new Uint8Array(sasBits)
  };
};

export const extractDtlsFingerprint = (sdp) => {
  if (!sdp || typeof sdp !== 'string') return '';
  const match = sdp.match(/^a=fingerprint:[^\s]+\s+([A-Fa-f0-9:]+)/m);
  return match ? match[1].toUpperCase() : '';
};

/**
 * Computes an 8-digit MITM-resistant Safety Code from both peers' DTLS certificate
 * fingerprints (extracted from decrypted SDPs) and the ephemeral call HKDF secret.
 */
export const computeCallSafetyCode = async ({ localSdp, remoteSdp, sasBytes, roomId }) => {
  if (!hasWebCrypto()) return '';
  const fpA = extractDtlsFingerprint(localSdp);
  const fpB = extractDtlsFingerprint(remoteSdp);
  const sortedFps = [fpA, fpB].sort().join('|');
  const sasHex = sasBytes
    ? Array.from(sasBytes).map((b) => b.toString(16).padStart(2, '0')).join('')
    : '';
  const input = `${roomId || ''}:${sortedFps}:${sasHex}`;
  const digest = new Uint8Array(
    await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  );
  const num = ((digest[0] << 24) | (digest[1] << 16) | (digest[2] << 8) | digest[3]) >>> 0;
  const digits = String(num % 100000000).padStart(8, '0');
  return `${digits.slice(0, 4)} · ${digits.slice(4)}`;
};

export const encryptCallSignal = async (myId, peerId, payloadObj, roomId, peerHintObj, token) => {
  return encryptWithPeerIdentity(myId, peerId, payloadObj, `call:${roomId}`, peerHintObj, token);
};

export const decryptCallSignal = async (envelopeStr, myId, peerId, roomId, peerHintObj, token) => {
  const plain = await decryptWithPeerIdentity(envelopeStr, myId, peerId, `call:${roomId}`, peerHintObj, token);
  if (!plain) return null;
  try {
    return JSON.parse(plain);
  } catch {
    return null;
  }
};

export const createMediaE2eeController = () => ({
  active: false,
  mediaKey: null,
  saltPrefix: hasWebCrypto() ? window.crypto.getRandomValues(new Uint8Array(4)) : new Uint8Array(4),
  counter: 1n
});

const buildFrameIv = (controller) => {
  const iv = new Uint8Array(12);
  iv.set(controller.saltPrefix, 0);
  const view = new DataView(iv.buffer);
  view.setBigUint64(4, controller.counter, false);
  controller.counter += 1n;
  return iv;
};

/**
 * Encrypts outgoing audio/video frames per-frame with AES-256-GCM before WebRTC packetization.
 */
export const attachSenderFrameEncryption = (sender, controller) => {
  if (!sender || !controller || attachedSenders.has(sender) || typeof sender.createEncodedStreams !== 'function') {
    return false;
  }

  try {
    attachedSenders.add(sender);
    const { readable, writable } = sender.createEncodedStreams();

    const transform = new TransformStream({
      async transform(frame, ctrl) {
        if (!controller.active || !controller.mediaKey || !frame?.data || frame.data.byteLength === 0) {
          ctrl.enqueue(frame);
          return;
        }

        try {
          const raw = new Uint8Array(frame.data);
          const unencryptedBytes =
            frame.type === 'key'
              ? Math.min(10, raw.byteLength)
              : frame.type === 'delta'
                ? Math.min(3, raw.byteLength)
                : Math.min(1, raw.byteLength);

          const header = raw.subarray(0, unencryptedBytes);
          const body = raw.subarray(unencryptedBytes);
          const iv = buildFrameIv(controller);

          const encrypted = new Uint8Array(
            await window.crypto.subtle.encrypt(
              { name: 'AES-GCM', iv, additionalData: header },
              controller.mediaKey,
              body
            )
          );

          const out = new Uint8Array(unencryptedBytes + encrypted.byteLength + TRAILER_LEN);
          out.set(header, 0);
          out.set(encrypted, unencryptedBytes);
          out.set(iv, unencryptedBytes + encrypted.byteLength);
          out[out.byteLength - 3] = unencryptedBytes;
          out[out.byteLength - 2] = FRAME_MAGIC_0;
          out[out.byteLength - 1] = FRAME_MAGIC_1;

          frame.data = out.buffer;
          ctrl.enqueue(frame);
        } catch {
          // Drop malformed frame rather than leaking unencrypted media
        }
      }
    });

    readable.pipeThrough(transform).pipeTo(writable).catch(() => {});
    return true;
  } catch {
    return false;
  }
};

/**
 * Decrypts incoming per-frame AES-256-GCM WebRTC frames after depacketization.
 */
export const attachReceiverFrameDecryption = (receiver, controller) => {
  if (!receiver || !controller || attachedReceivers.has(receiver) || typeof receiver.createEncodedStreams !== 'function') {
    return false;
  }

  try {
    attachedReceivers.add(receiver);
    const { readable, writable } = receiver.createEncodedStreams();

    const transform = new TransformStream({
      async transform(frame, ctrl) {
        if (!controller.active || !controller.mediaKey) {
          ctrl.enqueue(frame);
          return;
        }

        const raw = frame?.data ? new Uint8Array(frame.data) : null;
        if (!raw || raw.byteLength < TRAILER_LEN + 16) {
          return;
        }

        const len = raw.byteLength;
        if (raw[len - 2] !== FRAME_MAGIC_0 || raw[len - 1] !== FRAME_MAGIC_1) {
          return;
        }

        const unencryptedBytes = raw[len - 3];
        if (unencryptedBytes > 16 || len < unencryptedBytes + TRAILER_LEN + 16) {
          return;
        }

        try {
          const header = raw.subarray(0, unencryptedBytes);
          const cipher = raw.subarray(unencryptedBytes, len - TRAILER_LEN);
          const iv = raw.subarray(len - TRAILER_LEN, len - 3);

          const plain = new Uint8Array(
            await window.crypto.subtle.decrypt(
              { name: 'AES-GCM', iv, additionalData: header },
              controller.mediaKey,
              cipher
            )
          );

          const out = new Uint8Array(unencryptedBytes + plain.byteLength);
          out.set(header, 0);
          out.set(plain, unencryptedBytes);
          frame.data = out.buffer;
          ctrl.enqueue(frame);
        } catch {
          // Ignore stale/invalid packets gracefully
        }
      }
    });

    readable.pipeThrough(transform).pipeTo(writable).catch(() => {});
    return true;
  } catch {
    return false;
  }
};

export const wirePeerFrameTransforms = (peer, controller) => {
  const pc = peer?._pc;
  if (!pc || !controller) return;

  pc.getSenders().forEach((sender) => {
    attachSenderFrameEncryption(sender, controller);
  });

  pc.getReceivers().forEach((receiver) => {
    attachReceiverFrameDecryption(receiver, controller);
  });

  pc.addEventListener('track', (event) => {
    if (event?.receiver) {
      attachReceiverFrameDecryption(event.receiver, controller);
    }
  });
};
