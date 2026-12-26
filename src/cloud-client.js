import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Normalize 127.0.0.1 -> localhost so OAuth popup domains match cleanly.
const standaloneUrl = new URL(window.location.href);
if (standaloneUrl.hostname === '127.0.0.1') {
  standaloneUrl.hostname = 'localhost';
  window.location.replace(standaloneUrl.toString());
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

function handleFirestoreError(error, operationType, path) {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u ? u.uid : null,
      email: u ? u.email : null,
      emailVerified: u ? u.emailVerified : null,
      isAnonymous: u ? u.isAnonymous : null,
      tenantId: u ? u.tenantId : null,
      providerInfo: u && u.providerData
        ? u.providerData.map((p) => ({ providerId: p.providerId, email: p.email }))
        : [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function cleanCommanderName(rawName) {
  const base = (rawName || 'Elf Commander').replace(/[^a-zA-Z0-9 _.-]/g, '').trim();
  return (base || 'Elf Commander').slice(0, 32);
}

function isEmbeddedFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

let activeDuelPc = null;
let activeDuelDc = null;
let activeDuelUnsub = null;
let activeDuelRoomCode = null;
let activeDuelRole = null;

function cleanupDuelSession() {
  if (activeDuelUnsub) {
    try { activeDuelUnsub(); } catch (_) {}
    activeDuelUnsub = null;
  }
  if (activeDuelDc) {
    try { activeDuelDc.close(); } catch (_) {}
    activeDuelDc = null;
  }
  if (activeDuelPc) {
    try { activeDuelPc.close(); } catch (_) {}
    activeDuelPc = null;
  }
  activeDuelRoomCode = null;
  activeDuelRole = null;
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function sanitizeTimeline(timeline) {
  if (!Array.isArray(timeline)) return [];
  const valid = [];
  for (let i = 0; i < timeline.length && valid.length < 40; i++) {
    const entry = String(timeline[i] || '').trim().slice(0, 32);
    if (/^[0-9]{1,4}:[a-z_]+(:[a-z_]+)?$/.test(entry)) {
      valid.push(entry);
    }
  }
  return valid;
}

function sanitizeSavePayload(uid, displayName, saveData) {
  const up = (saveData && saveData.upgrades) || {};
  const prefs = (saveData && saveData.prefs) || {};
  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));
  const rawStars = Array.isArray(saveData && saveData.stageStars) ? saveData.stageStars : [0, 0, 0, 0, 0];
  const stageStars = [0, 1, 2, 3, 4].map((i) => clampInt(rawStars[i], 0, 3));
  const rawMilestones = Array.isArray(saveData && saveData.claimedMilestones) ? saveData.claimedMilestones : [];
  const claimedMilestones = rawMilestones
    .filter((m) => typeof m === 'string' && /^[a-z0-9_-]{1,32}$/.test(m))
    .slice(0, 32);
  const rawDailyDate = typeof (saveData && saveData.dailyDate) === 'string'
    ? saveData.dailyDate.trim()
    : '';

  return {
    ownerId: uid,
    displayName: cleanCommanderName(displayName).slice(0, 40),
    stars: clampInt(saveData && saveData.stars, 0, 999999),
    unlockedStage: clampInt(saveData && saveData.unlockedStage, 0, 4),
    stageStars,
    claimedMilestones,
    bestEndlessWave: clampInt(saveData && saveData.bestEndlessWave, 0, 999),
    bestDailyScore: clampInt(saveData && saveData.bestDailyScore, 0, 999999),
    dailyDate: rawDailyDate.length > 0 ? rawDailyDate.slice(0, 16) : getTodayKey(),
    ghostWins: clampInt(saveData && saveData.ghostWins, 0, 99999),
    duelWins: clampInt(saveData && saveData.duelWins, 0, 99999),
    upgrades: {
      economy: clampInt(up.economy, 0, 5),
      damage: clampInt(up.damage, 0, 5),
      health: clampInt(up.health, 0, 5),
      popoff: clampInt(up.popoff, 0, 5),
      citadel: clampInt(up.citadel, 0, 5),
    },
    prefs: {
      sfx: prefs.sfx !== false,
      music: Boolean(prefs.music),
      nightSky: prefs.nightSky === null || prefs.nightSky === undefined ? null : Boolean(prefs.nightSky),
      shake: prefs.shake !== false,
      muted: Boolean(prefs.muted),
    },
    updatedAt: serverTimestamp(),
  };
}

const cloudApi = {
  isEmbeddedFrame,
  getStandaloneUrl: () => standaloneUrl.toString(),
  getTodayKey,

  getCurrentUser() {
    const u = auth.currentUser;
    if (!u) return null;
    return {
      uid: u.uid,
      displayName: cleanCommanderName(u.displayName || (u.email ? u.email.split('@')[0] : 'Commander')),
      email: u.email || '',
      photoURL: u.photoURL || '',
    };
  },

  onAuthChange(cb) {
    return onAuthStateChanged(auth, (u) => {
      if (!u) {
        cleanupDuelSession();
        cb(null);
        return;
      }
      cb({
        uid: u.uid,
        displayName: cleanCommanderName(u.displayName || (u.email ? u.email.split('@')[0] : 'Commander')),
        email: u.email || '',
        photoURL: u.photoURL || '',
      });
    });
  },

  async signIn() {
    if (auth.currentUser) return this.getCurrentUser();
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const u = cred.user;
      return {
        uid: u.uid,
        displayName: cleanCommanderName(u.displayName || (u.email ? u.email.split('@')[0] : 'Commander')),
        email: u.email || '',
        photoURL: u.photoURL || '',
      };
    } catch (err) {
      const code = err && err.code ? err.code : '';
      const needsBrowserTab =
        isEmbeddedFrame() ||
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain';
      const wrapped = new Error(err instanceof Error ? err.message : String(err));
      wrapped.code = code;
      wrapped.needsBrowserTab = needsBrowserTab;
      throw wrapped;
    }
  },

  async signOutUser() {
    cleanupDuelSession();
    await signOut(auth);
  },

  async loadCloudSave() {
    const u = auth.currentUser;
    if (!u) return null;
    const path = `playerSaves/${u.uid}`;
    try {
      const snap = await getDoc(doc(db, 'playerSaves', u.uid));
      return snap.exists() ? snap.data() : null;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  },

  async saveCloudSave(saveData, promptSignIn = false) {
    if (!auth.currentUser) {
      if (!promptSignIn) return false;
      await this.signIn();
    }
    const u = auth.currentUser;
    if (!u) return false;
    const path = `playerSaves/${u.uid}`;
    const payload = sanitizeSavePayload(u.uid, u.displayName || u.email?.split('@')[0], saveData);
    try {
      await setDoc(doc(db, 'playerSaves', u.uid), payload, { merge: false });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async publishGhostEntry({ mode, stageIdx, powerRating, bestWave, score, durationSec, timeline }) {
    if (!auth.currentUser) {
      await this.signIn();
    }
    const u = auth.currentUser;
    if (!u) return null;
    const safeMode = mode === 'endless' || mode === 'daily' ? mode : 'ghost';
    const dailyKey = safeMode === 'daily' ? getTodayKey() : 'all';
    const docId = safeMode === 'daily'
      ? `${u.uid}_daily_${dailyKey}`
      : `${u.uid}_${safeMode}`;
    const path = `ghostArmies/${docId}`;
    const ref = doc(db, 'ghostArmies', docId);

    const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));
    const payload = {
      ownerId: u.uid,
      commanderName: cleanCommanderName(u.displayName || u.email?.split('@')[0]),
      isPublic: true,
      mode: safeMode,
      stageIdx: clampInt(stageIdx, 0, 4),
      powerRating: clampInt(powerRating, 10, 5000),
      bestWave: clampInt(bestWave, 0, 999),
      score: clampInt(score, 0, 999999),
      dailyKey,
      durationSec: clampInt(durationSec, 1, 7200),
      timeline: sanitizeTimeline(timeline),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        const prev = existing.data();
        const prevScore = Number(prev.score) || 0;
        const prevWave = Number(prev.bestWave) || 0;
        const keepBestScore = safeMode === 'endless'
          ? Math.max(prevScore, payload.score)
          : (safeMode === 'daily' ? Math.max(prevScore, payload.score) : payload.score);
        const keepBestWave = Math.max(prevWave, payload.bestWave);
        await updateDoc(ref, {
          commanderName: payload.commanderName,
          stageIdx: payload.stageIdx,
          powerRating: payload.powerRating,
          bestWave: keepBestWave,
          score: keepBestScore,
          durationSec: payload.durationSec,
          timeline: payload.timeline.length ? payload.timeline : (prev.timeline || []),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, payload);
      }
      return { id: docId, ...payload };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async listGhostArmies(mode = 'ghost', maxItems = 15) {
    if (!auth.currentUser) return [];
    const safeMode = mode === 'endless' || mode === 'daily' ? mode : 'ghost';
    const path = 'ghostArmies';
    try {
      const colRef = collection(db, 'ghostArmies');
      const constraints = [
        where('isPublic', '==', true),
        where('mode', '==', safeMode),
      ];
      if (safeMode === 'daily') {
        constraints.push(where('dailyKey', '==', getTodayKey()));
      }
      constraints.push(limit(Math.min(30, maxItems)));
      const q = query(colRef, ...constraints);
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      rows.sort((a, b) => {
        if (safeMode === 'endless') return (b.bestWave || 0) - (a.bestWave || 0) || (b.score || 0) - (a.score || 0);
        return (b.score || 0) - (a.score || 0);
      });
      return rows.slice(0, maxItems);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  // =========================================================================
  // LIVE 1V1 FRIEND DUELS VIA WEBRTC P2P (FIRESTORE SIGNALING ONLY)
  // =========================================================================
  async createDuelRoom({ onStatus, onMessage, onOpen, onClose }) {
    if (!auth.currentUser) {
      await this.signIn();
    }
    const u = auth.currentUser;
    if (!u) return null;
    cleanupDuelSession();

    const roomCode = generateRoomCode();
    const seed = Math.floor(100000 + Math.random() * 899999);
    const roomRef = doc(db, 'duelRooms', roomCode);
    const path = `duelRooms/${roomCode}`;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    activeDuelPc = pc;
    activeDuelRoomCode = roomCode;
    activeDuelRole = 'host';

    const dc = pc.createDataChannel('snowbrawl-duel', { ordered: true });
    activeDuelDc = dc;

    const wireDc = (channel) => {
      channel.onopen = () => {
        onStatus?.('Live P2P Duel Connected!');
        onOpen?.({ roomCode, role: 'host', seed });
      };
      channel.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          onMessage?.(msg);
        } catch (_) {}
      };
      channel.onclose = () => {
        onClose?.();
      };
    };
    wireDc(dc);

    const localCandidates = [];
    let candFlushTimer = null;
    let roomCreated = false;
    const flushHostCandidates = () => {
      if (!roomCreated || !localCandidates.length) return;
      clearTimeout(candFlushTimer);
      candFlushTimer = setTimeout(async () => {
        if (activeDuelRoomCode !== roomCode) return;
        try {
          await updateDoc(roomRef, {
            hostCandidates: localCandidates.slice(0, 25),
            updatedAt: serverTimestamp(),
          });
        } catch (_) {}
      }, 250);
    };
    pc.onicecandidate = (ev) => {
      if (!ev.candidate || localCandidates.length >= 25) return;
      localCandidates.push(JSON.stringify(ev.candidate.toJSON()));
      flushHostCandidates();
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    try {
      await setDoc(roomRef, {
        roomCode,
        hostId: u.uid,
        hostName: cleanCommanderName(u.displayName || u.email?.split('@')[0]),
        guestId: '',
        guestName: '',
        status: 'waiting',
        seed,
        offerSdp: JSON.stringify(offer).slice(0, 14000),
        answerSdp: '',
        hostCandidates: [],
        guestCandidates: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      cleanupDuelSession();
      handleFirestoreError(err, OperationType.CREATE, path);
    }

    roomCreated = true;
    flushHostCandidates();
    onStatus?.(`Room ${roomCode} ready — waiting for friend...`);

    const addedRemote = new Set();
    let remoteAnswerApplied = false;

    activeDuelUnsub = onSnapshot(
      roomRef,
      async (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (data.answerSdp && !remoteAnswerApplied) {
          remoteAnswerApplied = true;
          onStatus?.(`${data.guestName || 'Challenger'} joined — linking P2P...`);
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(data.answerSdp)));
          } catch (e) {
            console.error('Failed setting remote answer', e);
          }
        }
        if (Array.isArray(data.guestCandidates)) {
          for (const raw of data.guestCandidates) {
            if (addedRemote.has(raw)) continue;
            addedRemote.add(raw);
            try {
              await pc.addIceCandidate(new RTCIceCandidate(JSON.parse(raw)));
            } catch (_) {}
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );

    return { roomCode, seed, role: 'host' };
  },

  async joinDuelRoom(rawCode, { onStatus, onMessage, onOpen, onClose }) {
    if (!auth.currentUser) {
      await this.signIn();
    }
    const u = auth.currentUser;
    if (!u) return null;
    cleanupDuelSession();

    const roomCode = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (roomCode.length !== 6) throw new Error('Enter a valid 6-character duel code.');

    const roomRef = doc(db, 'duelRooms', roomCode);
    const path = `duelRooms/${roomCode}`;
    let snap;
    try {
      snap = await getDoc(roomRef);
    } catch (err) {
      if (err && err.code === 'permission-denied') {
        throw new Error(`Room "${roomCode}" already has two commanders.`);
      }
      handleFirestoreError(err, OperationType.GET, path);
    }
    if (!snap.exists()) throw new Error(`Duel room "${roomCode}" not found.`);

    const room = snap.data();
    if (room.status !== 'waiting') {
      throw new Error(`Room "${roomCode}" already has two commanders.`);
    }
    if (room.hostId === u.uid) {
      throw new Error('You are already hosting this room—share the code with a friend or open in another account.');
    }

    const pc = new RTCPeerConnection(RTC_CONFIG);
    activeDuelPc = pc;
    activeDuelRoomCode = roomCode;
    activeDuelRole = 'guest';

    pc.ondatachannel = (ev) => {
      activeDuelDc = ev.channel;
      ev.channel.onopen = () => {
        onStatus?.(`Connected to ${room.hostName || 'Host'}!`);
        onOpen?.({ roomCode, role: 'guest', seed: room.seed, opponentName: room.hostName || 'Host' });
      };
      ev.channel.onmessage = (mEv) => {
        try {
          onMessage?.(JSON.parse(mEv.data));
        } catch (_) {}
      };
      ev.channel.onclose = () => {
        onClose?.();
      };
    };

    const localCandidates = [];
    let candFlushTimer = null;
    let seatClaimed = false;
    const flushGuestCandidates = () => {
      if (!seatClaimed || !localCandidates.length) return;
      clearTimeout(candFlushTimer);
      candFlushTimer = setTimeout(async () => {
        if (activeDuelRoomCode !== roomCode) return;
        try {
          await updateDoc(roomRef, {
            guestCandidates: localCandidates.slice(0, 25),
            updatedAt: serverTimestamp(),
          });
        } catch (_) {}
      }, 250);
    };
    pc.onicecandidate = (ev) => {
      if (!ev.candidate || localCandidates.length >= 25) return;
      localCandidates.push(JSON.stringify(ev.candidate.toJSON()));
      flushGuestCandidates();
    };

    await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(room.offerSdp)));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    try {
      await updateDoc(roomRef, {
        guestId: u.uid,
        guestName: cleanCommanderName(u.displayName || u.email?.split('@')[0]),
        status: 'answered',
        answerSdp: JSON.stringify(answer).slice(0, 14000),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      cleanupDuelSession();
      handleFirestoreError(err, OperationType.UPDATE, path);
    }

    seatClaimed = true;
    flushGuestCandidates();
    onStatus?.(`Joining ${room.hostName || 'Host'}'s battle...`);

    const addedRemote = new Set();
    activeDuelUnsub = onSnapshot(
      roomRef,
      async (s) => {
        if (!s.exists()) return;
        const data = s.data();
        if (Array.isArray(data.hostCandidates)) {
          for (const raw of data.hostCandidates) {
            if (addedRemote.has(raw)) continue;
            addedRemote.add(raw);
            try {
              await pc.addIceCandidate(new RTCIceCandidate(JSON.parse(raw)));
            } catch (_) {}
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );

    return { roomCode, seed: room.seed, role: 'guest', opponentName: room.hostName || 'Host' };
  },

  sendDuelMessage(payload) {
    if (!activeDuelDc || activeDuelDc.readyState !== 'open') return false;
    try {
      activeDuelDc.send(JSON.stringify(payload));
      return true;
    } catch (_) {
      return false;
    }
  },

  async closeDuelRoom() {
    const code = activeDuelRoomCode;
    const role = activeDuelRole;
    cleanupDuelSession();
    if (code && role === 'host' && auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'duelRooms', code));
      } catch (_) {}
    }
  },
};

window.SnowbrawlCloud = cloudApi;
window.dispatchEvent(new CustomEvent('snowbrawl-cloud-ready', { detail: cloudApi }));
