import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp, formatChatTime } from '../../context/AppContext';
import { ChatMessage, UserRole } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { ChatMessageRenderer } from '../common/ChatMessageRenderer';
import { 
  MessageSquare, User, ShoppingBag, Send, Paperclip, 
  RefreshCw, AlertCircle, Clock, Image, Video, X, Star,
  ChevronRight, Gamepad2, Check, Home, Maximize2, Minimize2
} from 'lucide-react';
import { compressImage, compressVideo } from '../../lib/mediaUtils';
import { getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, orderBy, limit, serverTimestamp, collectionGroup } from 'firebase/firestore';
import { db, auth } from '../../lib/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signInAnonymously, signInWithPopup, GoogleAuthProvider, signInWithRedirect, getRedirectResult, signOut } from 'firebase/auth';
import { getDeviceHwid, formatTimerHHMMSS } from '../../utils/deviceFingerprint';
import { ShieldCheck, Eye, EyeOff, Lock, Phone, AlertTriangle, Zap } from 'lucide-react';
import { checkStoreOperatingStatus } from '../../utils/storeHours';

export { checkStoreOperatingStatus };

interface CustomerChatProps {
  activeTab?: 'home' | 'profile' | 'settings' | 'chat' | 'catalog' | 'tracking' | 'testimoni' | 'leaderboard' | 'tongcoins';
  setActiveTab?: (tab: 'home' | 'profile' | 'settings' | 'chat' | 'catalog' | 'tracking' | 'testimoni' | 'leaderboard' | 'tongcoins') => void;
  cartTotalItems?: number;
  isFloating?: boolean;
  onClose?: () => void;
}

const renderMessageText = (text: string) => {
  if (!text) return null;

  // 1. Detect Roblox Private Server links or Roblox links
  const robloxLinkRegex = /https?:\/\/(www\.)?roblox\.com\/[^\s]+/gi;
  const links = text.match(robloxLinkRegex);

  // Helper to parse bold formatting: *text* or **text**
  const formatBold = (txt: string): React.ReactNode[] => {
    const parts = txt.split(/(\*\*|\*)/g);
    let isBold = false;
    let currentMarker = '';

    const nodes: React.ReactNode[] = [];
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part === '**' || part === '*') {
        if (isBold && part === currentMarker) {
          isBold = false;
          currentMarker = '';
        } else if (!isBold) {
          isBold = true;
          currentMarker = part;
        }
      } else {
        if (isBold) {
          nodes.push(<strong key={i} className="font-extrabold text-white">{part}</strong>);
        } else {
          // Standard URL rendering fallback for other links
          const urlRegex = /(https?:\/\/[^\s]+)/g;
          const urlTokens = part.split(urlRegex);
          urlTokens.forEach((tok, sIdx) => {
            if (tok.match(urlRegex)) {
              nodes.push(
                <a
                  key={`url-${i}-${sIdx}`}
                  href={tok}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 underline hover:text-blue-300 break-all font-medium inline-flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {tok}
                </a>
              );
            } else {
              nodes.push(tok);
            }
          });
        }
      }
    }
    return nodes;
  };

  // Strip Roblox links from the text so we can display them as a card
  let textWithoutRobloxLinks = text;
  if (links && links.length > 0) {
    links.forEach(link => {
      textWithoutRobloxLinks = textWithoutRobloxLinks.replace(link, '');
    });
  }

  return (
    <div className="space-y-1.5 text-left">
      {textWithoutRobloxLinks.trim() && (
        <div className="whitespace-pre-wrap break-words leading-relaxed space-y-1 font-sans text-xs md:text-sm">
          {textWithoutRobloxLinks.split('\n').map((line, idx) => (
            <div key={idx} className="min-h-[1.2em]">
              {line.trim() ? formatBold(line) : '\u00A0'}
            </div>
          ))}
        </div>
      )}
      
      {links && links.map((link, idx) => {
        return (
          <a
            key={idx}
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="block mt-2 p-3 bg-blue-950/40 hover:bg-blue-900/40 border border-blue-500/30 rounded-xl transition-all shadow-md group active:scale-[0.98] text-left"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg border border-blue-500/30 shrink-0">
                <Gamepad2 className="w-5 h-5 group-hover:rotate-12 transition-transform" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-black text-white flex items-center gap-1">
                  <span>Roblox Private Server</span>
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse shrink-0" />
                </h4>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">{link}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-blue-400 group-hover:translate-x-1 transition-transform shrink-0" />
            </div>
          </a>
        );
      })}
    </div>
  );
};

const ReviewPromptCard = ({ currentUser, roomId }: { currentUser: any; roomId?: string }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showWidget, setShowWidget] = useState(true);
  const [showThankYouModal, setShowThankYouModal] = useState(false);

  const activeCustomerId = currentUser ? currentUser.id : 'anonymous';
  const activeCustomerName = currentUser ? (currentUser.name || currentUser.username || currentUser.email || 'Customer') : 'Customer';

  const maskCustomerName = (name: string): string => {
    if (!name || name.trim() === '') return 'Anonim';
    const clean = name.trim();
    if (clean.length <= 2) return `${clean.charAt(0)}***`;
    const first = clean.charAt(0);
    const last = clean.charAt(clean.length - 1);
    const middle = '*'.repeat(Math.min(clean.length - 2, 3));
    return `${first}${middle}${last}`;
  };

  const handleSubmit = async () => {
    if (!comment.trim()) {
      alert('Mohon isi ulasan Anda.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { db } = await import('../../lib/firebase');
      
      const maskedNameStr = maskCustomerName(activeCustomerName);
      const displayNameToUse = isAnonymous ? maskedNameStr : activeCustomerName;

      await addDoc(collection(db, 'reviews'), {
        customerName: displayNameToUse,
        userName: displayNameToUse,
        realName: activeCustomerName,
        userId: activeCustomerId,
        isAnonymous: isAnonymous,
        maskedName: maskedNameStr,
        rating,
        comment: comment.trim(),
        gameName: 'Layanan Joko / Gamepass',
        gameTitle: 'Layanan Joko / Gamepass',
        productName: 'Layanan Joko / Gamepass',
        createdAt: serverTimestamp(),
        isApproved: true
      });

      // Update order and chat docs in Firestore instantly
      if (roomId) {
        try {
          const cleanId = roomId.replace(/^room_/, '');
          await updateDoc(doc(db, 'chats', roomId), { hasReviewed: true, reviewedAt: serverTimestamp() }).catch(() => {});
          await updateDoc(doc(db, 'orders', cleanId), { hasReviewed: true, reviewedAt: serverTimestamp() }).catch(() => {});
        } catch (e) {
          console.error("Error updating review flag:", e);
        }
      }

      // Hide widget immediately and show thank you modal
      setShowWidget(false);
      setShowThankYouModal(true);
    } catch (err: any) {
      alert('Gagal mengirim ulasan: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!showWidget && !showThankYouModal) {
    return null;
  }

  return (
    <>
      {showWidget && (
        <div className="flex justify-center my-3 px-2 w-full">
          <div className="bg-[#111b21] border border-amber-500/30 rounded-xl p-4 w-full max-w-sm shadow-lg text-center relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 to-orange-500" />
            <h4 className="text-amber-400 font-bold text-xs uppercase tracking-wider mb-2 flex items-center justify-center gap-1.5">
              <Star className="w-3.5 h-3.5 fill-amber-400" /> 
              Tinggalkan Ulasan
              <Star className="w-3.5 h-3.5 fill-amber-400" />
            </h4>
            <p className="text-slate-300 text-[11px] mb-3">Bagaimana pengalaman Anda dengan pelayanan kami?</p>
            
            <div className="flex justify-center gap-1.5 mb-3">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 hover:scale-110 transition-transform"
                >
                  <Star className={`w-6 h-6 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'fill-transparent text-slate-600'}`} />
                </button>
              ))}
            </div>

            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="Tulis ulasan Anda di sini..."
              className="w-full bg-[#0b141a] border border-slate-700 rounded-lg p-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500/50 resize-none min-h-[60px] mb-2"
            />

            {/* TOGGLE SENSOR USERNAME CHECKBOX */}
            <label className="flex items-center justify-center gap-2 cursor-pointer my-2.5 text-xs text-slate-300 select-none bg-[#0b141a]/60 p-2 rounded-lg border border-slate-800 hover:border-amber-500/30 transition-all">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={e => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 rounded bg-[#0b141a] border-slate-700 text-amber-500 focus:ring-amber-500/30 accent-amber-500 cursor-pointer"
              />
              <span className="text-[11px]">
                Sensor Username Saya (Tampilkan sebagai <strong className="text-amber-400">{maskCustomerName(activeCustomerName)}</strong> / Anonim)
              </span>
            </label>

            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-[#111b21] font-black rounded-lg text-xs shadow-md transition-colors flex items-center justify-center gap-1.5"
            >
              {isSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {isSubmitting ? 'Mengirim...' : 'Kirim Ulasan'}
            </button>
          </div>
        </div>
      )}

      {/* POPUP MODAL TERIMA KASIH */}
      {showThankYouModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#111b21] border border-amber-500/40 p-6 rounded-2xl max-w-sm w-full text-center shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-bl-full pointer-events-none" />
            <div className="text-4xl mb-3">🎉</div>
            <h3 className="text-amber-400 font-extrabold text-sm uppercase tracking-wide mb-2">
              TERIMA KASIH ATAS ULASAN ANDA!
            </h3>
            <p className="text-slate-300 text-xs mb-5 leading-relaxed">
              Ulasan Anda telah berhasil terkirim dan sangat berharga bagi peningkatan kualitas pelayanan <strong>Entong Store</strong>.
            </p>
            <button
              onClick={() => setShowThankYouModal(false)}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Tutup</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const CustomerChat: React.FC<CustomerChatProps> = ({ 
  activeTab, 
  setActiveTab, 
  cartTotalItems,
  isFloating,
  onClose
}) => {
  const { 
    currentUser, sendMessage, markChatAsRead,
    isUserMuted, getMuteRemainingSeconds, muteUser,
    adminStatus, storeAvatarUrl, storeClosedNoticeText, isStoreClosed,
    orders
  } = useApp();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingChat, setIsLoadingChat] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [msgInput, setMsgInput] = useState('');
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [expandedMediaUrl, setExpandedMediaUrl] = useState<string | null>(null);
  const [announcementText, setAnnouncementText] = useState<string>('');
  const [incomingToastMsg, setIncomingToastMsg] = useState<string | null>(null);
  const [storeOperatingStatus, setStoreOperatingStatus] = useState(() => checkStoreOperatingStatus());

  // Interval Pengecekan Otomatis Setiap 1 Menit untuk Jam Operasional (11.00 - 23.00 WIB)
  useEffect(() => {
    setStoreOperatingStatus(checkStoreOperatingStatus());
    const interval = setInterval(() => {
      setStoreOperatingStatus(checkStoreOperatingStatus());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  // --- Auth Modal States ---
  const { captchaQuestion, refreshCaptcha, setCurrentUser } = useApp();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isRegisterTab, setIsRegisterTab] = useState(false);
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [captchaInput, setCaptchaInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [remainingCooldownSeconds, setRemainingCooldownSeconds] = useState(0);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);

  const [profilePendingCount, setProfilePendingCount] = useState<number>(0);

  useEffect(() => {
    const activeUser = currentUser || JSON.parse(localStorage.getItem('entong_active_user') || '{}');
    const currentUid = activeUser?.id || activeUser?.uid;

    if (!currentUid) {
      setProfilePendingCount(0);
      return;
    }

    // LISTENER REALTIME PESANAN KHUSUS USER
    const ordersRef = collection(db, 'orders');
    const q = query(ordersRef, where('userUid', '==', currentUid));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const myOrders = snapshot.docs.map(doc => doc.data());

      // Hitung secara presisi hanya yang BELUM DIVERIFIKASI
      const unverifiedTotal = myOrders.filter((ord: any) => 
        ord.status === 'PENDING_VERIFICATION' || ord.paymentStatus === 'UNVERIFIED' || ord.paymentStatus === 'PENDING_VERIFICATION'
      ).length;

      setProfilePendingCount(unverifiedTotal);
    }, (err) => console.error("Error syncing profile badge count:", err));

    return () => unsubscribe();
  }, [currentUser]);

  // 🎯 1. REALTIME LIVE BAN & MUTE LISTENER ON CUSTOMER SIDE
  const [userStatus, setUserStatus] = useState<{ isBanned: boolean; mutedUntil: string | null }>({
    isBanned: false,
    mutedUntil: null
  });

  useEffect(() => {
    const activeUser = currentUser || JSON.parse(localStorage.getItem('entong_active_user') || '{}');
    const uid = activeUser?.id || activeUser?.uid;

    if (!uid) return;

    // LISTENER REALTIME MEMANTAU DOKUMEN USER SENSITIF
    const userDocRef = doc(db, 'users', uid);
    const unsubscribe = onSnapshot(userDocRef, async (docSnap) => {
      if (docSnap.exists()) {
        const userData = docSnap.data();

        // Update state status lokal
        setUserStatus({
          isBanned: !!userData?.isBanned,
          mutedUntil: userData?.mutedUntil || null
        });

        // 🚨 1. REALTIME LIVE KICK JIKA USER DI-BAN ADMIN
        if (userData?.isBanned === true) {
          console.warn("AKUN INI DIBAN OLEH ADMIN! MEMPROSES AUTO-KICK & LOGOUT INSTAN...");

          try {
            await signOut(auth);
          } catch (e) {
            console.error("Signout error:", e);
          }

          // Bersihkan cache lokal
          localStorage.removeItem('entong_active_user');
          localStorage.removeItem('entong_local_user');
          if (typeof setCurrentUser === 'function') setCurrentUser(null);

          // Buka modal login dengan pesan penolakan rapi
          setShowAuthModal(true);
          setAuthError("🚫 Akun kamu telah ditangguhkan dari sistem Entong Store karena terdeteksi melakukan pelanggaran. Silakan hubungi admin jika ini adalah kekeliruan.");

          alert("🚫 Akun Anda telah ditangguhkan oleh Admin Entong Store. Sesi Anda dihentikan.");
        }
      }
    }, (err) => {
      console.error("Realtime User Status Listener Error:", err);
    });

    return () => unsubscribe();
  }, [currentUser?.id, currentUser?.uid]);

  useEffect(() => {
    let timer: any = null;
    if (isLimitModalOpen && remainingCooldownSeconds > 0) {
      timer = setInterval(() => {
        setRemainingCooldownSeconds(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isLimitModalOpen, remainingCooldownSeconds]);

  useEffect(() => {
    // 1. Cek Hasil Redirect (termasuk jika dites di AI Studio Preview)
    const checkRedirectResult = async () => {
      try {
        const result = await getRedirectResult(auth);
        if (result?.user) {
          const user = result.user;
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          
          let userData: any;
          if (userSnap.exists()) {
            userData = { id: user.uid, ...userSnap.data() };
          } else {
            const cleanUsername = user.email ? user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '') : `user_${user.uid.slice(0, 5)}`;
            userData = {
              id: user.uid,
              name: user.displayName || 'Pelanggan Entong Store',
              username: cleanUsername,
              usernameLower: cleanUsername,
              email: user.email || '',
              role: 'CUSTOMER',
              created: new Date().toISOString()
            };
            await setDoc(userRef, userData);
          }

          if (typeof setCurrentUser === 'function') setCurrentUser(userData);
          localStorage.setItem('entong_active_user', JSON.stringify(userData));
          if (typeof setShowAuthModal === 'function') setShowAuthModal(false);
        }
      } catch (err: any) {
        console.error("Redirect Auth Result Error:", err);
      }
    };
    checkRedirectResult();

    // 2. Auth State Listener
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const uDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (uDoc.exists()) {
            const userData = { id: firebaseUser.uid, ...uDoc.data() };
            setCurrentUser(userData as any);
            // Sync session
            localStorage.setItem('entong_active_user', JSON.stringify(userData));
          }
        } catch (e) {
          console.error("Auto recovery auth error:", e);
        }
      }
    });
    return () => unsubscribe();
  }, [setCurrentUser]);

  const verifyAndProceedLogin = async (userUid: string): Promise<boolean> => {
    try {
      const userRef = doc(db, 'users', userUid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const userData = userSnap.data();

        if (userData?.isBanned === true) {
          await signOut(auth);
          localStorage.removeItem('entong_active_user');
          localStorage.removeItem('entong_local_user');
          if (typeof setCurrentUser === 'function') setCurrentUser(null);

          setAuthError("🚫 Akun kamu telah ditangguhkan dari sistem Entong Store karena terdeteksi melakukan pelanggaran. Silakan hubungi admin jika ini adalah kekeliruan.");
          setAuthLoading(false);
          return false;
        }
      }

      return true;
    } catch (err) {
      console.error("Error checking ban status during login:", err);
      return true;
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      // Cek apakah dijalankan di lingkungan Preview AI Studio / Iframe
      const isAiStudioEnv = typeof window !== 'undefined' && (
        window.location.hostname.includes('aistudio') || 
        window.location.href.includes('applet-auth-bridge') ||
        window.location.href.includes('aistudio.google.com') ||
        window.self !== window.top
      );

      if (isAiStudioEnv) {
        // Gunakan REDIRECT khusus untuk AI Studio agar lolos dari blokir Popup 403
        await signInWithRedirect(auth, provider);
        return;
      }

      // Gunakan POPUP biasa jika dibuka di browser luar / Vercel
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      if (!user) {
        throw new Error("Gagal mengambil informasi akun dari Google.");
      }

      const canProceed = await verifyAndProceedLogin(user.uid);
      if (!canProceed) return;

      // 1. Ambil atau Buat Record User di Firestore dengan avatar resolusi tinggi
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);

      const rawPhoto = user.photoURL || '';
      const optimizedAvatar = rawPhoto.includes('googleusercontent.com')
        ? rawPhoto.replace(/=s\d+(-c)?$/, '=s400-c').replace(/\?[^?]*$/, '')
        : rawPhoto;

      let userData: any;
      if (userSnap.exists()) {
        const existingData = userSnap.data();
        userData = { id: user.uid, ...existingData };
        if (optimizedAvatar && (!existingData.photoURL || !existingData.avatar)) {
          userData.photoURL = optimizedAvatar;
          userData.avatar = optimizedAvatar;
          await setDoc(userRef, { photoURL: optimizedAvatar, avatar: optimizedAvatar }, { merge: true });
        }
      } else {
        const cleanUsername = user.email 
          ? user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '') 
          : `user_${user.uid.slice(0, 5)}`;
          
        userData = {
          id: user.uid,
          name: user.displayName || 'Pelanggan Entong Store',
          username: cleanUsername,
          usernameLower: cleanUsername,
          email: user.email || '',
          photoURL: optimizedAvatar,
          avatar: optimizedAvatar,
          showPublicName: true,
          role: 'CUSTOMER',
          created: new Date().toISOString()
        };
        await setDoc(userRef, userData, { merge: true });
      }

      // 2. SIMPAN KE LOCALSTORAGE SEBAGAI FALLBACK SESI
      localStorage.setItem('entong_active_user', JSON.stringify(userData));

      // 3. SINKRONKAN STATE USER DAN TUTUP MODAL SECARA INSTAN
      if (typeof setCurrentUser === 'function') {
        setCurrentUser(userData);
      }
      
      // Tutup modal auth
      if (typeof setShowAuthModal === 'function') {
        setShowAuthModal(false);
      }

    } catch (err: any) {
      console.error("Google Auth Error:", err);
      if (err.code === 'auth/popup-closed-by-user') {
        setAuthError('Login dibatalkan. Silakan klik tombol lagi untuk masuk.');
      } else {
        setAuthError(err.message || 'Gagal login dengan Google.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (parseInt(captchaInput) !== captchaQuestion.answer) {
      setAuthError('Jawaban Captcha Matematika salah! Silakan coba lagi.');
      refreshCaptcha();
      setCaptchaInput('');
      return;
    }

    setAuthLoading(true);
    try {
      const cleanUsername = identity.trim().toLowerCase();
      let targetEmail = `${cleanUsername.replace(/[^a-z0-9]/g, '')}@entongstore.com`;

      if (identity.includes('@')) {
        targetEmail = identity.trim();
      } else {
        const usersRef = collection(db, 'users');
        const qUsername = query(usersRef, where('usernameLower', '==', cleanUsername));
        const qSnap = await getDocs(qUsername);
        
        if (!qSnap.empty) {
          targetEmail = qSnap.docs[0].data().email;
        } else {
          const qPhone = query(usersRef, where('phone', '==', identity.trim()));
          const pSnap = await getDocs(qPhone);
          if (!pSnap.empty) {
            targetEmail = pSnap.docs[0].data().email;
          }
        }
      }

      const userCred = await signInWithEmailAndPassword(auth, targetEmail, password);
      if (userCred.user) {
        const canProceed = await verifyAndProceedLogin(userCred.user.uid);
        if (!canProceed) return;

        const uDoc = await getDoc(doc(db, 'users', userCred.user.uid));
        if (uDoc.exists()) {
          const ud = uDoc.data();
          setCurrentUser({ id: userCred.user.uid, ...ud } as any);
        } else {
          setCurrentUser({ id: userCred.user.uid, username: cleanUsername, email: targetEmail, role: 'CUSTOMER', name: cleanUsername, phone: '', created: new Date().toISOString() } as any);
        }
        setShowAuthModal(false);
      }
    } catch (err: any) {
      setAuthError(err?.code === 'auth/invalid-credential' ? 'Username/Email atau Password salah.' : 'Terjadi kesalahan saat login.');
      refreshCaptcha();
      setCaptchaInput('');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (parseInt(captchaInput) !== captchaQuestion.answer) {
      setAuthError('Jawaban Captcha Matematika salah! Silakan coba lagi.');
      refreshCaptcha();
      setCaptchaInput('');
      return;
    }

    const phoneDigits = regPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      setAuthError('Nomor WhatsApp wajib diisi minimal 10 angka!');
      return;
    }

    setAuthLoading(true);
    try {
      const hwid = getDeviceHwid();
      const deviceRef = doc(db, 'device_registrations', hwid);
      const deviceSnap = await getDoc(deviceRef);

      const now = Date.now();
      if (deviceSnap.exists()) {
        const data = deviceSnap.data();
        const cooldownUntil = data.cooldownUntil?.toMillis ? data.cooldownUntil.toMillis() : (data.cooldownUntil || 0);

        if (now < cooldownUntil) {
          setRemainingCooldownSeconds(Math.ceil((cooldownUntil - now) / 1000));
          setIsLimitModalOpen(true);
          refreshCaptcha();
          setCaptchaInput('');
          setAuthLoading(false);
          return;
        }
      }

      const cleanUsername = regUsername.trim();
      const lowerUsername = cleanUsername.toLowerCase();
      const targetEmail = `${lowerUsername.replace(/[^a-z0-9]/g, '')}@entongstore.com`;

      const userCred = await createUserWithEmailAndPassword(auth, targetEmail, regPassword);
      const uid = userCred.user.uid;

      const newUser = {
        id: uid,
        name: regName.trim(),
        username: cleanUsername,
        usernameLower: lowerUsername,
        email: targetEmail,
        phone: regPhone.trim(),
        role: 'CUSTOMER',
        created: new Date().toISOString()
      };

      await setDoc(doc(db, 'users', uid), newUser);

      // HWID Cooldown Logic: 1st (none), 2nd (1h), 3rd+ (12h) within 24h
      let currentAccountCount = deviceSnap.exists() ? (deviceSnap.data().accountCount || 0) : 0;
      let lastReg = deviceSnap.exists() ? (deviceSnap.data().lastRegisteredAt?.toMillis?.() || 0) : 0;
      
      // Reset count if last registration was more than 24h ago
      if (now - lastReg > 24 * 60 * 60 * 1000) {
        currentAccountCount = 0;
      }

      let cooldownDurationMs = 0;
      if (currentAccountCount === 1) {
        cooldownDurationMs = 1 * 60 * 60 * 1000; // 1 Hour
      } else if (currentAccountCount >= 2) {
        cooldownDurationMs = 12 * 60 * 60 * 1000; // 12 Hours
      }

      await setDoc(deviceRef, {
        deviceHwid: hwid,
        accountCount: currentAccountCount + 1,
        cooldownUntil: now + cooldownDurationMs,
        lastRegisteredAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });

      setCurrentUser(newUser as any);
      setShowAuthModal(false);
    } catch (err: any) {
      setAuthError(err.message || 'Gagal mendaftar.');
      refreshCaptcha();
      setCaptchaInput('');
    } finally {
      setAuthLoading(false);
    }
  };

  /**
   * 🎯 FITUR ANTI-SPAM DETEKSI DUPLICATE ORDER (CHECKOUT GUARD - BLACKLIST LOGIC)
   * Menggunakan logika "Finished Keywords" (Blacklist) agar kebal terhadap variasi nama status aktif.
   */
  const checkIsDuplicateOrderActive = (robloxUsername: string, packageName: string): boolean => {
    try {
      const cleanUser = robloxUsername.trim().toLowerCase();
      const cleanPkg = packageName.trim().toLowerCase();

      if (!cleanUser || cleanUser === '-') return false;

      // Kata kunci yang menandakan orderan sudah BERAKHIR
      const finishedKeywords = ['selesai', 'batal', 'refund', 'done', 'cancel'];

      // Cek di Memory Browser (Substring Match) menggunakan state 'orders' yang realtime
      const isDuplicate = (orders || []).some(order => {
        const u = (order.robloxUsernameLower || order.robloxUsername || '').toString().trim().toLowerCase();
        const p = (order.packageNameLower || order.packageName || '').toString().trim().toLowerCase();
        const currentStatus = (order.status || (order as any).orderStatus || '').toString().trim().toLowerCase();

        const isSameUser = (u === cleanUser);
        const isSamePackage = (p === cleanPkg);
        
        // JIKA TIDAK MENGANDUNG kata kunci selesai/batal, berarti MASIH AKTIF
        const isFinished = finishedKeywords.some(kw => currentStatus.includes(kw));
        const isActive = !isFinished;

        return isSameUser && isSamePackage && isActive;
      });

      return isDuplicate;
    } catch (err) {
      console.error("Gagal melakukan verifikasi duplikat:", err);
      return false;
    }
  };

  useEffect(() => {
    const unsubAnn = onSnapshot(doc(db, 'settings', 'announcement'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const activeText = data.text || data.announcement || data.message || data.content || '';
        setAnnouncementText(activeText);
      } else {
        setAnnouncementText('');
      }
    });

    const unsubStoreStatus = onSnapshot(doc(db, 'settings', 'store_status'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.announcement || data.text || data.message) {
          setAnnouncementText(data.announcement || data.text || data.message || '');
        }
      }
    });

    return () => {
      unsubAnn();
      unsubStoreStatus();
    };
  }, []);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Ambil/Buat ID Room Customer Persisten (Pillar 1)
  const activeRoomId = useMemo(() => {
    if (currentUser?.id) {
      return `room_${currentUser.id}`;
    }
    return null;
  }, [currentUser?.id]);

  // --- SW Registration & Notification Audio ---
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then(reg => {
        // SW registered
      }).catch(err => console.error('SW Error', err));
    }
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);




  // Realtime Listener Sub-Koleksi Messages (Pillar 1)
  useEffect(() => {
    if (!activeRoomId) return;

    setIsLoadingChat(true);

    // Auto-create direct room document agar Direct Path tidak bernilai kosong
    import('../chat/roomManager').then(({ ensureDirectRoomExists }) => {
      ensureDirectRoomExists(activeRoomId, currentUser);
    }).catch(() => {});

    const messagesQuery = collection(db, 'chats', activeRoomId, 'messages');

    let unsubGroup: any = null;

    const unsubscribe = onSnapshot(messagesQuery, { includeMetadataChanges: true }, (snapshot) => {
      try {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added' && !snapshot.metadata.hasPendingWrites) {
            const data: any = change.doc.data() || {};
            const sender = data.sender || (data.senderRole === 'ADMIN' || data.sender_role === 'ADMIN' ? 'admin' : 'customer');
            const isSystem = data.isSystem || data.type === 'system';

            if (sender === 'admin' || isSystem) {
              const msgText = data.text || data.message || 'Pesan baru dari admin';

              if (Notification.permission === 'granted') {
                if (document.hidden && 'serviceWorker' in navigator) {
                  navigator.serviceWorker.ready.then((registration) => {
                    if (registration && registration.showNotification) {
                      registration.showNotification('💬 Pesan Baru dari Admin Entong Store', {
                        body: msgText,
                        icon: '/logo-entong.png',
                        badge: '/logo-entong.png',
                        vibrate: [200, 100, 200],
                        tag: `chat-${activeRoomId}`,
                        renotify: true,
                        data: {
                          url: `/pesanan?id=${activeRoomId}`
                        }
                      } as any);
                    }
                  }).catch(() => {});
                } else {
                  try {
                    new Notification('Pesan Baru dari Admin Entong Store', {
                      body: msgText,
                      icon: '/logo-entong.png',
                      tag: `chat-${activeRoomId}`
                    });
                  } catch (e) {}
                }
              }

              try {
                const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
                audio.volume = 0.8;
                audio.play().catch(() => {});
              } catch (e) {}

              setIncomingToastMsg(msgText);
              setTimeout(() => setIncomingToastMsg(null), 5000);
            }
          }
        });

        if (!snapshot.empty) {
          const parsedMessages = snapshot.docs.map((docSnap) => {
            const data: any = docSnap.data({ serverTimestamps: 'estimate' }) || {};
            
            let timeMs = 0;
            // 1. Ekstrak milidetik angka eksplisit presisi tinggi jika tersedia
            if (typeof data.createdAtMillis === 'number' && !isNaN(data.createdAtMillis) && data.createdAtMillis > 0) {
              timeMs = data.createdAtMillis;
            } else if (typeof data.localTimestamp === 'number' && !isNaN(data.localTimestamp) && data.localTimestamp > 0) {
              timeMs = data.localTimestamp;
            } else if (typeof data.timestamp === 'number' && !isNaN(data.timestamp) && data.timestamp > 0) {
              timeMs = data.timestamp;
            } else {
              // 2. Ekstrak dari objek Timestamp Firestore / Date / String
              const rawTime = data.createdAt || data.timestamp || data.time || data.created;
              if (rawTime?.toMillis) {
                timeMs = rawTime.toMillis();
              } else if (rawTime?.toDate) {
                timeMs = rawTime.toDate().getTime();
              } else if (rawTime?.seconds) {
                timeMs = rawTime.seconds * 1000;
              } else if (rawTime instanceof Date) {
                timeMs = rawTime.getTime();
              } else if (typeof rawTime === 'number') {
                timeMs = rawTime;
              } else if (typeof rawTime === 'string') {
                const parsed = new Date(rawTime).getTime();
                timeMs = isNaN(parsed) ? Date.now() : parsed;
              } else {
                timeMs = Date.now();
              }
            }

            if (isNaN(timeMs) || timeMs <= 0) {
              timeMs = Date.now();
            }

            let resolvedCreatedAt: string;
            if (data.created && typeof data.created === 'string') {
              resolvedCreatedAt = data.created;
            } else if (data.createdAt?.toDate) {
              resolvedCreatedAt = data.createdAt.toDate().toISOString();
            } else if (data.createdAt?.seconds) {
              resolvedCreatedAt = new Date(data.createdAt.seconds * 1000).toISOString();
            } else {
              resolvedCreatedAt = new Date(timeMs).toISOString();
            }

            return {
              id: docSnap.id,
              ...data,
              text: data.text || data.message || '',
              sender: data.sender || (data.senderRole === 'ADMIN' || data.sender_role === 'ADMIN' ? 'admin' : 'customer'),
              timeMs: timeMs,
              createdAt: data.createdAt ? data.createdAt : { seconds: Math.floor(timeMs / 1000) },
              created: resolvedCreatedAt
            } as ChatMessage;
          });

          parsedMessages.sort((a: any, b: any) => (a.timeMs || 0) - (b.timeMs || 0));
          setMessages(parsedMessages);
          setIsLoadingChat(false);
        } else {
          // Fallback Guard: Cek recovery legacy messages jika ada
          const targetCustId = currentUser?.id || currentUser?.phone || activeRoomId;
          const cleanCustId = targetCustId ? String(targetCustId).replace(/^direct-/, '').replace(/^room_/, '') : '';

          if (cleanCustId && cleanCustId !== targetCustId) {
            const groupRef = query(
              collectionGroup(db, 'messages'),
              where('customerId', '==', targetCustId)
            );

            unsubGroup = onSnapshot(groupRef, (groupSnapshot) => {
              if (groupSnapshot.empty) {
                setMessages([]);
                setIsLoadingChat(false);
                return;
              }

              const loadedGroup: ChatMessage[] = [];
              groupSnapshot.forEach((docSnap) => {
                const data: any = docSnap.data({ serverTimestamps: 'estimate' }) || {};
                const rawCreatedAt = data.createdAt || data.created;
                let resolvedCreatedAt: string;
                
                if (!rawCreatedAt) {
                  resolvedCreatedAt = new Date().toISOString();
                } else if (rawCreatedAt.toDate) {
                  resolvedCreatedAt = rawCreatedAt.toDate().toISOString();
                } else if (rawCreatedAt.seconds) {
                  resolvedCreatedAt = new Date(rawCreatedAt.seconds * 1000).toISOString();
                } else {
                  resolvedCreatedAt = String(rawCreatedAt);
                }

                loadedGroup.push({
                  id: docSnap.id,
                  ...data,
                  createdAt: data.createdAt ? data.createdAt : { seconds: Date.now() / 1000 },
                  created: resolvedCreatedAt
                } as ChatMessage);
              });

              loadedGroup.sort((a, b) => {
                const getSafeTime = (ts: any) => {
                  if (!ts) return Date.now();
                  if (typeof ts === 'object' && ts.seconds) return ts.seconds * 1000;
                  const d = new Date(ts);
                  return isNaN(d.getTime()) ? Date.now() : d.getTime();
                };
                return getSafeTime(a.createdAt) - getSafeTime(b.createdAt);
              });
              
              setMessages(loadedGroup);
              setIsLoadingChat(false);
            }, (_err: any) => {
              setIsLoadingChat(false);
            });
          } else {
            setMessages([]);
            setIsLoadingChat(false);
          }
        }
      } catch (err) {
        console.error("Gagal parse pesan customer:", err);
      }
    }, (error) => {
      console.error('Error fetching chat history:', error);
      setIsLoadingChat(false);
    });

    return () => {
      unsubscribe();
      if (unsubGroup) unsubGroup();
    };
  }, [activeRoomId]);

  const customerKey = currentUser?.id || currentUser?.phone || activeRoomId || 'customer-session';
  const isMutedFromLocal = isUserMuted(customerKey);
  const isMutedFromFirestore = Boolean(userStatus.mutedUntil && new Date(userStatus.mutedUntil).getTime() > Date.now());
  const isMutedCurrently = isMutedFromLocal || isMutedFromFirestore;

  // Anti-spam state
  const [recentSentTimestamps, setRecentSentTimestamps] = useState<number[]>([]);
  const [showSpamWarning, setShowSpamWarning] = useState<boolean>(false);
  const [muteCountdown, setMuteCountdown] = useState<number>(0);

  const currentOrderChats = useMemo(() => {
    return messages;
  }, [messages]);

  const [showNotifBanner, setShowNotifBanner] = useState(false);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      setShowNotifBanner(true);
    }
    if ('serviceWorker' in navigator && 'Notification' in window && Notification.permission === 'granted') {
      navigator.serviceWorker.register('/sw.js').catch(console.error);
    }
  }, []);

  const requestNotifPermission = () => {
    if ('Notification' in window) {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          setShowNotifBanner(false);
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').catch(console.error);
          }
        }
      });
    }
  };

  const prevChatsLengthRef = useRef(0);
  useEffect(() => {
    if (currentOrderChats.length > prevChatsLengthRef.current && prevChatsLengthRef.current !== 0) {
      if (chatEndRef.current) {
        chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
      
      const lastMessage = currentOrderChats[currentOrderChats.length - 1];
      if (lastMessage && (lastMessage.sender_id === 'admin' || lastMessage.sender_role === 'ADMIN' || lastMessage.sender_role === 'OWNER')) {
        if (document.hidden) {
          try {
            const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
            audio.volume = 0.8;
            audio.play().catch(() => {});
          } catch (e) {}

          if ('Notification' in window && Notification.permission === 'granted') {
            if ('serviceWorker' in navigator) {
              navigator.serviceWorker.ready.then(registration => {
                registration.showNotification('Pesan Baru dari Admin Entong Store', {
                  body: lastMessage.message || 'Pesan gambar/video/file',
                  icon: '/icon-192x192.png',
                  badge: '/icon-192x192.png',
                });
              });
            } else {
              new Notification('Pesan Baru dari Admin Entong Store', {
                body: lastMessage.message || 'Pesan gambar/video/file',
                icon: '/icon-192x192.png',
              });
            }
          }
        }
      }
    }
    prevChatsLengthRef.current = currentOrderChats.length;
  }, [currentOrderChats]);
  // ---------------------------------------------
  const formatCountdown = (seconds: number): string => {
    if (seconds <= 0) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  useEffect(() => {
    scrollToBottom();
  }, [currentOrderChats]);

  useEffect(() => {
    if (activeRoomId) {
      markChatAsRead(activeRoomId, 'CUSTOMER');
    }
  }, [activeRoomId, currentOrderChats.length]);

  // Live countdown timer when muted
  useEffect(() => {
    if (!isMutedCurrently) return;
    const updateCountdown = () => {
      let seconds = 0;
      if (userStatus.mutedUntil && new Date(userStatus.mutedUntil).getTime() > Date.now()) {
        seconds = Math.ceil((new Date(userStatus.mutedUntil).getTime() - Date.now()) / 1000);
      } else {
        seconds = getMuteRemainingSeconds(customerKey);
      }
      setMuteCountdown(seconds > 0 ? seconds : 0);
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [isMutedCurrently, userStatus.mutedUntil, customerKey, getMuteRemainingSeconds]);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const rawVal = chatInputRef.current ? chatInputRef.current.value : msgInput;
    const directText = (rawVal || '').trim();
    if (!activeRoomId || !directText) return;

    // Reset input immediately on DOM & React state
    if (chatInputRef.current) chatInputRef.current.value = '';
    setMsgInput('');

    // 🚫 CEK BAN GUARD
    if (userStatus.isBanned || currentUser?.isBanned) {
      alert("Akun Anda telah ditangguhkan. Tidak dapat mengirim pesan.");
      return;
    }

    // 🚫 CEK MUTE GUARD
    const isMuted = isMutedCurrently || (userStatus.mutedUntil && new Date(userStatus.mutedUntil).getTime() > Date.now());
    if (isMuted) {
      const remainingMinutes = Math.max(1, Math.ceil((muteCountdown > 0 ? muteCountdown : 60) / 60));
      alert(`Akses chat Anda sedang dibungkam (Muted) oleh admin. Sisa waktu: ${remainingMinutes} menit.`);
      return;
    }

    const now = Date.now();
    const windowMs = 120000;
    const filtered = [...recentSentTimestamps, now].filter(t => now - t <= windowMs);
    setRecentSentTimestamps(filtered);

    // Anti-Spam threshold checks
    if (filtered.length >= 12) {
      muteUser(customerKey, 15);
      setShowSpamWarning(false);
      setRecentSentTimestamps([]);
      alert(`⚠️ SPAM TERDETEKSI! Anda mengirim ${filtered.length} pesan dalam kurun waktu kurang dari 2 menit.\n\nAkun Anda OTOMATIS DI-MUTE selama 15 menit.`);
      return;
    } else if (filtered.length >= 7) {
      setShowSpamWarning(true);
    }

    // Execute message send in background without blocking UI
    sendMessage(activeRoomId, directText).catch((err: any) => {
      console.error("Gagal mengirim pesan:", err);
    });
  };

  const processMediaFile = async (file: File) => {
    if (!file || !activeRoomId) return;

    if (userStatus.isBanned || currentUser?.isBanned) {
      alert("Akun Anda telah ditangguhkan. Tidak dapat mengirim media.");
      return;
    }

    if (isMutedCurrently) {
      const remainingMinutes = Math.max(1, Math.ceil((muteCountdown > 0 ? muteCountdown : 60) / 60));
      alert(`Akses chat Anda sedang dibungkam (Muted) oleh admin. Sisa waktu: ${remainingMinutes} menit.`);
      return;
    }

    setIsUploadingMedia(true);
    try {
      if (file.type.startsWith('image/')) {
        const compressedUrl = await compressImage(file, 800, 0.7);
        await sendMessage(activeRoomId, '', compressedUrl, 'IMAGE');

        // 🔗 Sinkronkan secara otomatis ke orderan aktif di ruangan jika ada
        try {
          const roomRef = doc(db, 'rooms', activeRoomId);
          const roomSnap = await getDoc(roomRef);
          let targetOrderDocId = '';
          if (roomSnap.exists()) {
            const rData = roomSnap.data();
            if (rData?.activeOrderDocId) targetOrderDocId = rData.activeOrderDocId;
          }
          if (!targetOrderDocId) {
            const chatSnap = await getDoc(doc(db, 'chats', activeRoomId));
            if (chatSnap.exists()) {
              const cData = chatSnap.data();
              if (cData?.activeOrderDocId) targetOrderDocId = cData.activeOrderDocId;
            }
          }
          if (targetOrderDocId) {
            const orderRef = doc(db, 'orders', targetOrderDocId);
            await updateDoc(orderRef, {
              proofUrl: compressedUrl,
              payment_proof: compressedUrl,
              proofOfPayment: compressedUrl,
              hasProof: true,
              proofUploadedAt: Date.now()
            });
          }
        } catch (_) {}
      } else if (file.type.startsWith('video/')) {
        const compressedUrl = await compressVideo(file);
        await sendMessage(activeRoomId, '', compressedUrl, 'VIDEO');
      } else {
        alert('Format file tidak didukung. Harap pilih foto atau video.');
      }
    } catch (err: any) {
      alert(err?.message || 'Gagal memproses file media.');
    } finally {
      setIsUploadingMedia(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processMediaFile(file);
  };

  const handlePasteImage = async (e: React.ClipboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    const file = e.clipboardData.items[0]?.getAsFile();
    if (file && (file.type.startsWith('image/') || file.type.startsWith('video/'))) {
      await processMediaFile(file);
    }
  };

  return (
    <div className={
      isFullscreen
        ? "fixed inset-0 z-[99999] w-full h-full bg-[#0B0F19] rounded-none border-none flex flex-col overflow-hidden transition-all duration-300"
        : "fixed inset-x-0 bottom-0 sm:bottom-6 sm:right-6 sm:inset-x-auto z-[99999] w-full sm:w-[380px] h-[85vh] sm:h-[520px] bg-[#0F172A] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300"
    }>
      {incomingToastMsg && (
        <div className="absolute top-3 left-3 right-3 z-[999999] bg-blue-600 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3 animate-bounce">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-lg">💬</span>
            <div className="text-xs truncate font-bold">
              Admin: {incomingToastMsg}
            </div>
          </div>
          <button
            onClick={() => setIncomingToastMsg(null)}
            className="text-white/80 hover:text-white font-bold text-sm px-2 py-0.5 rounded-lg bg-black/20"
          >
            ✕
          </button>
        </div>
      )}
      
      {/* ELEMEN 1: HEADER CHAT (ENTONG STORE EXCLUSIVE DARK BLUE REDESIGN) */}
      <div className="shrink-0 bg-[#0F172A] px-4 py-3.5 border-b border-slate-800 flex justify-between items-center">
        {/* CS Identity */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <img 
              src={storeAvatarUrl || "/logo-entong.png"} 
              alt="CS Entong Store" 
              className="w-10 h-10 rounded-full object-cover object-top border border-blue-500/40 shadow-sm" 
              referrerPolicy="no-referrer"
            />
            <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full ${storeOperatingStatus.isOpen ? 'bg-emerald-500' : 'bg-rose-500'} border-2 border-[#0F172A]`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black text-white truncate">CS Entong Store</span>
              <span className="text-[9px] px-2 py-0.5 bg-blue-500/20 text-blue-400 font-extrabold rounded-full border border-blue-500/30 uppercase tracking-wider">
                LIVE SUPPORT
              </span>
            </div>
            <p className={`text-[11px] ${storeOperatingStatus.isOpen ? 'text-emerald-400' : 'text-rose-400'} font-medium flex items-center gap-1.5 mt-0.5`}>
              <span className={`w-1.5 h-1.5 rounded-full ${storeOperatingStatus.isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
              <span>• {storeOperatingStatus.isOpen ? 'Online' : 'Offline'}</span>
            </p>
          </div>
        </div>
        
        {/* Right Action Buttons: Login (if guest), Toggle Fullscreen, Close ("X") */}
        <div className="flex items-center gap-2 shrink-0">
          {(!currentUser || currentUser.id?.startsWith('guest_') || currentUser.id?.startsWith('local-')) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowAuthModal(true);
              }}
              className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[11px] font-bold transition-all shadow cursor-pointer mr-1"
            >
              Login
            </button>
          )}

          {/* Fullscreen / Minimize Toggle Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsFullscreen(!isFullscreen);
            }}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800/80 rounded-xl transition-all border border-slate-700/50 hover:border-slate-600 cursor-pointer shadow-sm flex items-center justify-center"
            title={isFullscreen ? "Kecilkan / Minimize" : "Layar Penuh / Fullscreen"}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Close Button */}
          <button 
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsFullscreen(false);
              if (onClose) {
                onClose();
              }
            }}
            className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/20 rounded-xl transition-all border border-slate-700/50 hover:border-rose-500/40 cursor-pointer shadow-sm flex items-center justify-center"
            title="Tutup Chat"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* BANNER PENGUMUMAN & OFFLINE OTOMATIS (Tepat di Bawah Header Chat) */}
      {(() => {
        const customMsg = announcementText?.trim() || storeClosedNoticeText?.trim();
        if (customMsg && customMsg.length > 0) {
          return (
            <div className="bg-slate-900/90 border-b border-slate-800 px-4 py-2.5 flex items-center gap-2.5 z-10 shrink-0 backdrop-blur-sm shadow-sm">
              <span className="text-sm shrink-0">🔔</span>
              <span className="text-xs text-blue-300 font-medium leading-tight">
                {customMsg}
              </span>
            </div>
          );
        }
        if (!storeOperatingStatus.isOpen) {
          return (
            <div className="bg-rose-950/40 border-b border-rose-900/50 px-4 py-2.5 flex items-center gap-2.5 z-10 shrink-0 backdrop-blur-sm shadow-sm">
              <span className="text-sm shrink-0">🌙</span>
              <span className="text-xs text-rose-300 font-medium leading-tight">
                Toko Offline (Jam Kerja: 11.00 - 23.00 WIB). Pesan akan dibalas saat admin aktif.
              </span>
            </div>
          );
        }
        return null;
      })()}

      {/* ELEMEN 2: AREA PESAN (Tengah / Isi Chat) */}
      <div className="flex-1 overflow-y-auto px-4 py-3 bg-[#0B0F19] space-y-2.5">
        {showNotifBanner && (
          <div className="mb-2 bg-blue-950/90 border border-blue-500/50 rounded-xl p-3 flex items-center justify-between shadow-lg">
            <div className="flex-1 mr-3">
              <h4 className="text-blue-400 font-bold text-xs">Aktifkan Notifikasi</h4>
              <p className="text-[10px] text-blue-200/80">Agar tidak ketinggalan balasan chat dari admin saat aplikasi ditutup.</p>
            </div>
            <button onClick={requestNotifPermission} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs shrink-0 shadow-lg cursor-pointer">
              Izinkan
            </button>
          </div>
        )}

        <div className="text-center my-2">
          <span className="px-3 py-1 bg-[#151B2B] text-slate-400 text-[10px] rounded-xl border border-slate-800 shadow-sm inline-block font-medium">
            🔒 Pesan terenkripsi langsung ke Customer Service Entong Store
          </span>
        </div>

        {currentOrderChats.map((chat, idx) => {
          if (!chat) return null;
          const messageText = chat.message || (chat as any).text || '';
          const isSystemMsg = !!(messageText && (messageText.includes('STATUS UPDATE') || messageText.includes('UPDATE STATUS') || messageText.includes('STATUS ORDER') || messageText.includes('[STATUS') || messageText.includes('[PESANAN BARU]')));
          const timeStr = formatChatTime(chat.created || new Date());
          const chatKey = (chat as any).docUniqueId || chat.id ? `${chat.id || (chat as any).docUniqueId}-${idx}` : `chat-item-${idx}`;

          if (isSystemMsg) {
            const cleanMsg = messageText.replace(/^📋\s*STATUS\s*(UPDATE|ORDER)\s*#[^\n]*\n?/gi, '').trim() || messageText;
            return (
              <div key={chatKey} className="flex justify-center my-1.5 px-2 w-full">
                <div className="bg-[#151B2B] border border-blue-500/30 rounded-2xl px-4 py-2 max-w-xs sm:max-w-sm text-center shadow-md">
                  <div className="flex items-center justify-center gap-1.5 text-blue-400 font-bold text-[10px] uppercase tracking-wider mb-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                    <span>INFO PESANAN</span>
                  </div>
                  <div className="text-slate-200 text-[11px] font-medium leading-snug whitespace-pre-wrap">
                    {renderMessageText(cleanMsg)}
                  </div>
                  <div className="text-[9px] text-blue-400/60 mt-1">
                    {timeStr}
                  </div>
                </div>
              </div>
            );
          }

          if (chat.type === 'review_prompt') {
            return <ReviewPromptCard key={chatKey} currentUser={currentUser} roomId={activeRoomId} />;
          }

          const isAdmin = chat.sender_role === 'ADMIN' || chat.sender_role === 'OWNER' || chat.sender_role === 'WORKER' || chat.sender_name === 'Ceo Entong';
          const isMe = !isAdmin && (chat.sender_id === currentUser?.id || chat.sender_role === 'CUSTOMER');
          const bubbleClass = chat.is_quick_reply
            ? 'bg-gradient-to-r from-blue-950 to-slate-900 border border-blue-500/50 text-blue-100 shadow-md'
            : (isMe ? 'bg-blue-600 text-white rounded-2xl rounded-br-none shadow-md shadow-blue-600/10' : 'bg-slate-800 text-slate-100 rounded-2xl rounded-bl-none border border-slate-700/60 shadow-md');

          return (
            <div key={chatKey} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 shadow-md text-xs relative ${bubbleClass}`}>
                {!isMe && (() => {
                  const isOwner = chat.sender_role === 'OWNER' || chat.sender_name === 'Ceo Entong' || chat.sender_id === 'u-owner-own';
                  return (
                    <div className={`text-[10px] font-bold mb-0.5 flex items-center gap-1 ${isOwner ? 'text-amber-300 font-extrabold' : 'text-blue-400'}`}>
                      {isOwner ? '👑 Ceo Entong (Owner)' : `${chat.sender_name || 'Admin'} (${chat.sender_role || 'ADMIN'})`}
                    </div>
                  );
                })()}
                <ChatMessageRenderer text={(chat as any).text || chat.message || ''} />
                
                {chat.is_quick_reply && (
                  <div className="text-[9px] font-bold text-blue-400 mt-1 uppercase tracking-wider flex items-center gap-1 border-t border-blue-500/30 pt-1">
                    <span>⚡ Sistem • Pesan Otomatis</span>
                  </div>
                )}
                
                {chat.media_url && (
                  <div className="my-1.5 max-w-xs cursor-pointer" onClick={() => setExpandedMediaUrl(chat.media_url!)}>
                    {chat.media_type === 'IMAGE' ? (
                      <SafeImage
                        src={chat.media_url}
                        alt="Foto Chat"
                        className="w-full max-h-56 rounded-xl border border-slate-700/80 shadow hover:opacity-90 transition-opacity"
                      />
                    ) : (
                      <video
                        src={chat.media_url}
                        controls
                        className="w-full max-h-56 rounded-xl border border-slate-700/80 bg-black shadow"
                      />
                    )}
                  </div>
                )}

                <div className={`text-[9px] mt-1 flex items-center justify-end gap-1 ${isMe ? 'text-blue-200' : 'text-slate-400'}`}>
                  <span>{timeStr}</span>
                  {isMe && (
                    <span className="text-blue-200 font-bold select-none ml-1" title="Terkirim">
                      ✓
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={chatEndRef} />
      </div>

      {/* ELEMEN 3: AREA INPUT TEXT (Paling Bawah) */}
      <div className="shrink-0 bg-[#151B2B] p-3 border-t border-slate-800">
        {showSpamWarning && !isMutedCurrently && (
          <div className="bg-amber-950/90 border border-amber-500/30 px-3 py-2 rounded-xl flex items-center justify-between text-xs text-amber-200 mb-2 shadow-lg">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 animate-bounce" />
              <p className="text-[11px] leading-tight">
                <strong className="text-amber-300">Peringatan Spam:</strong> Mohon tidak spam! Jika lanjut mengirim pesan terlalu cepat, akun Anda akan di-mute selama 15 menit.
              </p>
            </div>
            <button type="button" onClick={() => setShowSpamWarning(false)} className="text-amber-400 font-bold px-2 py-0.5 hover:bg-amber-900/50 rounded transition-colors shrink-0 cursor-pointer">✕</button>
          </div>
        )}

        {isMutedCurrently ? (
          <div className="bg-rose-950/95 border border-rose-600/40 p-3 rounded-xl flex flex-col items-center justify-center text-center space-y-1.5 shadow-2xl">
            <div className="text-rose-300 font-black flex items-center gap-1.5 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-400 animate-pulse" />
              AKUN ANDA SEDANG DI-MUTE KARENA SPAM!
            </div>
            <p className="text-slate-300 text-[10px] max-w-md leading-tight">
              Anda telah mengirim terlalu banyak pesan dalam waktu singkat. Anda tidak dapat mengirim pesan selama masa cooldown.
            </p>
            <div className="mt-1 px-4 py-1 bg-rose-500/20 border border-rose-400/50 rounded-full text-rose-200 font-mono font-extrabold text-[11px] animate-pulse">
              Mute tersisa: {formatCountdown(muteCountdown)}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSendChat} className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleMediaUpload}
              accept="image/*,video/*"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingMedia}
              className="h-10 w-10 flex items-center justify-center bg-[#0B0F19] hover:bg-slate-800 text-slate-300 hover:text-blue-400 rounded-xl border border-slate-700 transition-all shrink-0 active:scale-95 cursor-pointer"
              title="Kirim Foto / Video"
            >
              {isUploadingMedia ? <RefreshCw className="w-4 h-4 animate-spin text-blue-400" /> : <Paperclip className="w-4 h-4" />}
            </button>
            <div className="flex-1 bg-[#0B0F19] border border-slate-700 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500/30 rounded-xl px-3 py-1.5 flex items-center transition-colors min-h-[42px]">
              <textarea
                ref={chatInputRef}
                value={msgInput}
                onChange={e => setMsgInput(e.target.value)}
                onKeyDown={e => {
                  // Tekan Enter untuk mengirim, Shift + Enter untuk baris baru
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendChat(e);
                  }
                }}
                onPaste={handlePasteImage}
                rows={1}
                placeholder="Ketik pesan atau paste foto..."
                className="flex-1 bg-transparent text-slate-100 text-xs sm:text-sm focus:outline-none resize-none overflow-y-auto max-h-32 leading-relaxed whitespace-pre-wrap py-1 px-0.5"
              />
            </div>
            <button
              type="submit"
              className="h-10 w-10 flex items-center justify-center bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-lg shadow-blue-600/30 transition-all active:scale-95 shrink-0 cursor-pointer"
              title="Kirim Pesan"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* MODAL AUTH PORTAL ENTONG STORE */}
      {!currentUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md bg-[#151B2B] border border-blue-500/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            
            {/* HEADER CARD */}
            <div className="p-6 text-center bg-gradient-to-b from-blue-950/40 to-transparent border-b border-slate-800">
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto text-2xl mb-3 shadow-inner">
                <i className="fa-solid fa-shield-halved"></i>
              </div>
              <h2 className="font-black text-xl text-white tracking-wide">ENTONG STORE</h2>
              <span className="text-[10px] text-blue-400 font-bold uppercase tracking-wider block mt-0.5">
                OFFICIAL JOKO & POS STORE PORTAL
              </span>
            </div>

            {/* TAB SELECTOR */}
            <div className="grid grid-cols-2 border-b border-slate-800 text-xs font-bold bg-[#0B0F19]">
              <button
                onClick={() => { setIsRegisterTab(false); setAuthError(''); }}
                className={`py-3 transition cursor-pointer ${!isRegisterTab ? 'text-blue-400 border-b-2 border-blue-500 bg-[#151B2B]' : 'text-slate-400 hover:text-white'}`}
              >
                Masuk Akun
              </button>
              <button
                onClick={() => { setIsRegisterTab(true); setAuthError(''); }}
                className={`py-3 transition cursor-pointer ${isRegisterTab ? 'text-blue-400 border-b-2 border-blue-500 bg-[#151B2B]' : 'text-slate-400 hover:text-white'}`}
              >
                Daftar Baru
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              {/* TOMBOL LOGIN GOOGLE UTAMA */}
              <div className="pb-4">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={authLoading}
                  className="w-full bg-white hover:bg-slate-100 text-slate-900 font-extrabold py-3.5 rounded-xl transition text-sm flex items-center justify-center gap-3 shadow-lg active:scale-95 border border-slate-200 cursor-pointer"
                >
                  {authLoading ? (
                    <RefreshCw className="w-5 h-5 animate-spin text-slate-600" />
                  ) : (
                    <>
                      <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                      </svg>
                      <span>Masuk Instan dengan Google</span>
                    </>
                  )}
                </button>
                <div className="flex items-center gap-3 mt-4 opacity-50">
                  <div className="flex-1 h-px bg-slate-700"></div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Atau Manual</span>
                  <div className="flex-1 h-px bg-slate-700"></div>
                </div>
              </div>

              {authError && (
                <div className="mb-4 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-start gap-3 animate-head-shake">
                  <AlertTriangle className="text-rose-400 w-4 h-4 mt-0.5 shrink-0" />
                  <div className="text-xs text-rose-300 font-medium leading-relaxed">
                    {authError}
                  </div>
                </div>
              )}

              {/* Registration Tab Content */}
              {isRegisterTab && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Nama Lengkap</label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Nama asli Anda"
                        className="w-full bg-[#0B0F19] border border-slate-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Username Unik</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                      <input
                        type="text"
                        required
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        placeholder="Tanpa spasi (kecil semua)"
                        className="w-full bg-[#0B0F19] border border-slate-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Nomor WhatsApp (Aktif)</label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                      <input
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="Contoh: 0812..."
                        className="w-full bg-[#0B0F19] border border-slate-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Password Baru</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 6 karakter"
                        className="w-full bg-[#0B0F19] border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="bg-[#0B0F19] border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                    <div className="text-[11px] font-bold text-blue-400">
                      Captcha: {captchaQuestion.num1} + {captchaQuestion.num2} = ?
                    </div>
                    <input
                      type="number"
                      required
                      value={captchaInput}
                      onChange={(e) => setCaptchaInput(e.target.value)}
                      placeholder="?"
                      className="w-20 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-center text-white focus:outline-none focus:border-blue-500 font-mono"
                    />
                  </div>
                  <button
                    onClick={handleRegisterSubmit}
                    disabled={authLoading}
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 cursor-pointer"
                  >
                    {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Daftar Akun Resmi</span>}
                  </button>
                </div>
              )}

              {/* Login Tab Content */}
              {!isRegisterTab && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Username / WhatsApp / Email</label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                      <input
                        type="text"
                        required
                        value={identity}
                        onChange={(e) => setIdentity(e.target.value)}
                        placeholder="Contoh: budi_gamer"
                        className="w-full bg-[#0B0F19] border border-slate-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#0B0F19] border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="bg-[#0B0F19] border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                    <div className="text-[11px] font-bold text-blue-400">
                      Captcha: {captchaQuestion.num1} + {captchaQuestion.num2} = ?
                    </div>
                    <input
                      type="number"
                      required
                      value={captchaInput}
                      onChange={(e) => setCaptchaInput(e.target.value)}
                      placeholder="?"
                      className="w-20 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-center text-white focus:outline-none focus:border-blue-500 font-mono"
                    />
                  </div>
                  <button
                    onClick={handleLoginSubmit}
                    disabled={authLoading}
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 cursor-pointer"
                  >
                    {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Masuk ke Portal</span>}
                  </button>
                </div>
              )}
            </div>

            {/* Area Footer Tombol Tutorial & Bantuan */}
            <div className="p-4 bg-[#0B0F19] border-t border-slate-800 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setIsTutorialOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-semibold flex items-center gap-1.5 hover:bg-slate-700 transition cursor-pointer"
              >
                <i className="fa-solid fa-book-bookmark text-xs text-blue-400"></i>
                <span>Tutorial Cara Order</span>
              </button>

              <button
                type="button"
                onClick={() => window.open('https://wa.me/6281234567890', '_blank')}
                className="px-3 py-1.5 rounded-xl bg-blue-950/60 border border-blue-800/50 text-blue-300 text-[11px] font-semibold flex items-center gap-1.5 hover:bg-blue-900/40 transition cursor-pointer"
              >
                <i className="fa-solid fa-comments text-xs text-blue-400"></i>
                <span>Bantuan CS</span>
              </button>
            </div>

          </div>
        </div>
      )}



      {/* Modal Limit Registrasi HWID */}
      {isLimitModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto text-xl">
              <AlertTriangle className="w-7 h-7 text-amber-400" />
            </div>
            <h3 className="font-bold text-base text-white">Batas Registrasi Tercapai</h3>
            <p className="text-slate-300 text-xs leading-relaxed">
              Kamu buat akun terlalu banyak, coba lagi setelah:
            </p>
            <div className="bg-slate-950 rounded-xl p-3 border border-slate-800 font-mono text-xl font-extrabold text-amber-400 tracking-wider">
              {formatTimerHHMMSS(remainingCooldownSeconds)}
            </div>
            <button
              onClick={() => setIsLimitModalOpen(false)}
              className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-2 rounded-xl transition text-xs"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}

      {/* Expanded Media Modal */}
      {expandedMediaUrl && (
        <div className="fixed inset-0 bg-black/95 z-50 flex flex-col items-center justify-center p-4" onClick={() => setExpandedMediaUrl(null)}>
          <button 
            onClick={() => setExpandedMediaUrl(null)}
            className="absolute top-4 right-4 p-2 bg-slate-900/80 border border-slate-800 hover:bg-slate-850 rounded-full text-slate-300 hover:text-white transition-all shadow-md"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-4xl w-full max-h-[85vh] flex items-center justify-center" onClick={e => e.stopPropagation()}>
            <SafeImage 
              src={expandedMediaUrl} 
              alt="Preview Media" 
              className="max-w-full max-h-[85vh] object-contain rounded-lg border border-slate-800" 
            />
          </div>
        </div>
      )}
    </div>
  );
};
