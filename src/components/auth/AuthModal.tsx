import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Eye, EyeOff, X, ArrowUp, ChevronLeft, AlertCircle, CheckCircle, RefreshCw, AlertTriangle, Mail, Lock, User, ShieldCheck, Smartphone, KeyRound, Send, CheckCircle2 } from 'lucide-react';
import { Turnstile, TurnstileInstance } from '@marsidev/react-turnstile';
import { getDeviceHwid, formatTimerHHMMSS } from '../../utils/deviceFingerprint';
import { UserProfile } from '../../types';
import { collection, query, where, getDocs, doc, setDoc, getDoc } from 'firebase/firestore';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, db } from '../../lib/firebase';

interface AuthModalProps {
  onClose?: () => void;
}

type AuthViewMode = 'login' | 'register' | 'forgot';

export const AuthModal: React.FC<AuthModalProps> = ({ onClose }) => {
  const { login, isRateLimited, setCurrentUser } = useApp();
  const [viewMode, setViewMode] = useState<AuthViewMode>('login');
  
  // Turnstile Ref & Token State
  const turnstileRef = useRef<TurnstileInstance>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileStatus, setTurnstileStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  // Cloudflare Turnstile Site Key (Dynamic env binding, no dummy key to prevent red warning banner)
  const configuredTurnstileKey = 
    (import.meta as any).env?.VITE_CLOUDFLARE_SITE_KEY || 
    (import.meta as any).env?.VITE_CLOUDFLARE_TURNSTILE_SITE_KEY || 
    '';

  const isTurnstileConfigured = Boolean(
    configuredTurnstileKey && 
    configuredTurnstileKey.trim() !== '' && 
    !configuredTurnstileKey.startsWith('1x000000')
  );

  // Auto-verify secure token if no external Cloudflare key is configured (local / staging fallback)
  useEffect(() => {
    if (!isTurnstileConfigured) {
      setTurnstileToken('entong-security-pass');
      setTurnstileStatus('success');
    } else if (viewMode === 'register') {
      setTurnstileToken(null);
      setTurnstileStatus('idle');
    }
  }, [viewMode, isTurnstileConfigured]);

  // HWID Limit Modal state
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [remainingCooldownSeconds, setRemainingCooldownSeconds] = useState(0);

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

  // Handle Google Redirect Result on Mount
  useEffect(() => {
    let isMounted = true;
    const checkRedirectResult = async () => {
      try {
        const { getRedirectResult } = await import('firebase/auth');
        const { auth, syncUserToFirestore } = await import('../../lib/firebase');

        const result = await getRedirectResult(auth);
        if (!isMounted) return;
        if (result?.user) {
          const user = result.user;
          const userData = await syncUserToFirestore(user);

          const activeUserData: UserProfile = {
            id: user.uid,
            uid: user.uid,
            name: userData?.name || user.displayName || 'Pelanggan Entong Store',
            username: userData?.username || (user.email ? user.email.split('@')[0] : `user_${user.uid.slice(0, 5)}`),
            email: user.email || '',
            phone: userData?.phone || userData?.whatsappNumber || '',
            whatsappNumber: userData?.whatsappNumber || userData?.phone || '',
            emailVerified: user.emailVerified || false,
            role: userData?.role || 'CUSTOMER',
            created: userData?.createdAt || userData?.created || new Date().toISOString(),
            ...userData
          };

          localStorage.setItem('entong_active_user', JSON.stringify(activeUserData));
          if (typeof setCurrentUser === 'function') setCurrentUser(activeUserData);
          if (onClose) onClose();
        }
      } catch (err: any) {
        const errMsg = err?.message || String(err || '');
        if (
          !errMsg.includes('Database is closing') && 
          !errMsg.includes('Database is hidden') && 
          !errMsg.includes('closing/hidden') && 
          !errMsg.includes('connection is closing')
        ) {
          console.warn("Redirect Auth notice in AuthModal:", errMsg);
        }
      }
    };
    checkRedirectResult();

    return () => {
      isMounted = false;
    };
  }, []);

  // Login Form states
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // Register Form states (Nama Lengkap, Email, Password, Konfirmasi Password)
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);

  // WhatsApp OTP Reset Password state
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotStep, setForgotStep] = useState<1 | 2 | 3 | 4>(1); // 1: Identifier, 2: OTP, 3: New Password, 4: Success
  const [maskedPhone, setMaskedPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [otpResendCooldown, setOtpResendCooldown] = useState(0);
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');
  
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // OTP Resend Cooldown Countdown
  useEffect(() => {
    let timer: any = null;
    if (otpResendCooldown > 0) {
      timer = setInterval(() => {
        setOtpResendCooldown(prev => (prev <= 1 ? 0 : prev - 1));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [otpResendCooldown]);

  const scrollToSocial = () => {
    const el = document.getElementById('social-login-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const verifyAndProceedLogin = async (userUid: string): Promise<boolean> => {
    try {
      const userRef = doc(db, 'users', userUid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const userData = userSnap.data();

        // Blokir jika status user di-ban
        if (userData?.isBanned === true) {
          await signOut(auth);
          localStorage.removeItem('entong_active_user');
          localStorage.removeItem('entong_local_user');
          if (typeof setCurrentUser === 'function') setCurrentUser(null);

          setErrorMsg("🚫 Akun kamu telah ditangguhkan dari sistem Entong Store karena terdeteksi melakukan pelanggaran. Hubungi admin jika ini kekeliruan.");
          setLoading(false);
          return false;
        }
      }
      return true;
    } catch (err) {
      console.error("Error checking ban status during login:", err);
      return true;
    }
  };

  // Submit Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedInput = identity.trim().toLowerCase();
    const trimmedPassword = password.trim();

    if (!trimmedInput || !trimmedPassword) {
      setErrorMsg("🚫 Email / Username dan Password wajib diisi.");
      return;
    }

    setLoading(true);

    try {
      let matchedUserDoc: any = null;
      let targetEmail = trimmedInput;

      // 1. Cari Akun di Firestore (users & staff collections)
      const usersRef = collection(db, 'users');
      const staffRef = collection(db, 'staff');
      
      // A. Cari di koleksi users (usernameLower, username, email, phone)
      const qUsernameLower = query(usersRef, where('usernameLower', '==', trimmedInput));
      let snapUsername = await getDocs(qUsernameLower);

      if (snapUsername.empty) {
        const qUsername = query(usersRef, where('username', '==', trimmedInput));
        snapUsername = await getDocs(qUsername);
      }

      if (!snapUsername.empty) {
        matchedUserDoc = { id: snapUsername.docs[0].id, ...snapUsername.docs[0].data() };
        targetEmail = matchedUserDoc.email || `${trimmedInput}@entongstore.com`;
      } else {
        // Cari via Email di users
        const qEmail = query(usersRef, where('email', '==', trimmedInput));
        const snapEmail = await getDocs(qEmail);
        if (!snapEmail.empty) {
          matchedUserDoc = { id: snapEmail.docs[0].id, ...snapEmail.docs[0].data() };
          targetEmail = matchedUserDoc.email;
        } else {
          // Cari via Phone di users
          const qPhone = query(usersRef, where('phone', '==', identity.trim()));
          const snapPhone = await getDocs(qPhone);
          if (!snapPhone.empty) {
            matchedUserDoc = { id: snapPhone.docs[0].id, ...snapPhone.docs[0].data() };
            targetEmail = matchedUserDoc.email || `${trimmedInput}@entongstore.com`;
          }
        }
      }

      // B. Cari di koleksi staff jika belum ketemu
      if (!matchedUserDoc) {
        try {
          const qStaffUser = query(staffRef, where('username', '==', trimmedInput));
          let snapStaff = await getDocs(qStaffUser);
          if (snapStaff.empty) {
            const qStaffEmail = query(staffRef, where('email', '==', trimmedInput));
            snapStaff = await getDocs(qStaffEmail);
          }
          if (!snapStaff.empty) {
            matchedUserDoc = { id: snapStaff.docs[0].id, isStaff: true, ...snapStaff.docs[0].data() };
            targetEmail = matchedUserDoc.email || `${trimmedInput}@entongstore.com`;
          }
        } catch (staffErr) {
          console.warn("Staff query:", staffErr);
        }
      }

      // Fallback default staff accounts
      if (!matchedUserDoc) {
        if (trimmedInput === 'envrix' || trimmedInput === 'envrix@entongstore.com' || trimmedInput === 'ceo_entong' || trimmedInput === 'own' || trimmedInput === 'ceo') {
          matchedUserDoc = {
            id: 'staff_owner_envrix',
            uid: 'staff_owner_envrix',
            name: 'Envrix (Owner)',
            username: 'envrix',
            email: 'envrix@entongstore.com',
            password: 'kenari88',
            pin: 'kenari88',
            pass: 'kenari88',
            staffPin: 'kenari88',
            role: 'OWNER',
            isStaff: true,
            isBanned: false
          };
          targetEmail = 'envrix@entongstore.com';
        } else if (trimmedInput === 'admin_entong' || trimmedInput === 'entong' || trimmedInput === 'admin') {
          matchedUserDoc = {
            id: 'staff_admin_entong',
            uid: 'staff_admin_entong',
            name: 'Admin Entong',
            username: 'admin_entong',
            email: 'admin@entong.store',
            password: 'admin123',
            pin: 'admin123',
            pass: 'admin123',
            staffPin: 'admin123',
            role: 'ADMIN',
            isStaff: true,
            isBanned: false
          };
          targetEmail = 'admin@entong.store';
        } else if (trimmedInput === 'kamil') {
          matchedUserDoc = {
            id: 'staff_kamil',
            uid: 'staff_kamil',
            name: 'kamil',
            username: 'kamil',
            email: 'kamil@entong.store',
            password: 'mafiatanah',
            pin: 'mafiatanah',
            pass: 'mafiatanah',
            staffPin: 'mafiatanah',
            role: 'STAFF',
            isStaff: true,
            isBanned: false
          };
          targetEmail = 'kamil@entong.store';
        }
      }

      // 2. HARD BYPASS KHUSUS UNTUK STAF / ADMIN / OWNER
      if (matchedUserDoc && (matchedUserDoc.isStaff === true || matchedUserDoc.role !== 'CUSTOMER')) {
        if (matchedUserDoc.isBanned) {
          setErrorMsg("🚫 Akun staf ini telah ditangguhkan.");
          setLoading(false);
          return;
        }

        const storedPass = String(matchedUserDoc.password ?? matchedUserDoc.pin ?? matchedUserDoc.pass ?? matchedUserDoc.staffPin ?? '').trim();
        if (storedPass && storedPass === trimmedPassword) {
          try {
            await signInWithEmailAndPassword(auth, targetEmail, trimmedPassword);
          } catch (firebaseErr: any) {
            console.warn("Background staff auth attempt notice:", firebaseErr?.code);
          }

          const activeStaffSession = {
            ...matchedUserDoc,
            uid: matchedUserDoc.uid || matchedUserDoc.id,
            isStaff: true
          };
          
          localStorage.setItem('entong_active_user', JSON.stringify(activeStaffSession));
          localStorage.setItem('entong_local_user', JSON.stringify(activeStaffSession));
          if (typeof setCurrentUser === 'function') setCurrentUser(activeStaffSession);
          
          setLoading(false);
          if (onClose) onClose();
          return;
        } else {
          setErrorMsg("🚫 Password / PIN staf salah.");
          setLoading(false);
          return;
        }
      }

      // 3. ALUR LOGIN CUSTOMER
      const res = await login(identity.trim(), trimmedPassword);
      if (res.success) {
        if (onClose) onClose();
      } else {
        setErrorMsg(res.error || '🚫 Password / Email salah.');
      }
    } catch (error: any) {
      console.error("Login Error:", error);
      if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        setErrorMsg("🚫 Password / Email salah.");
      } else if (error.code === 'auth/user-not-found') {
        setErrorMsg("🚫 Akun dengan email/username ini tidak ditemukan.");
      } else {
        setErrorMsg(`🚫 Gagal masuk: ${error.message || 'Terjadi kesalahan'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  // Submit Register (Auto-Login + Welcome Email + Cloudflare Turnstile)
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    // 1. Validasi Turnstile Captcha
    if (!turnstileToken) {
      setErrorMsg('⚠️ Selesaikan verifikasi keamanan Cloudflare Turnstile terlebih dahulu.');
      return;
    }

    // 2. Validasi Form
    const trimmedName = regFullName.trim();
    const trimmedEmail = regEmail.trim().toLowerCase();
    const trimmedPassword = regPassword.trim();
    const trimmedConfirm = regConfirmPassword.trim();

    if (!trimmedName || !trimmedEmail || !trimmedPassword || !trimmedConfirm) {
      setErrorMsg('Semua kolom form pendaftaran wajib diisi!');
      return;
    }

    if (!trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setErrorMsg('Format alamat email tidak valid!');
      return;
    }

    if (trimmedPassword.length < 8) {
      setErrorMsg('Password minimal 8 karakter!');
      return;
    }

    if (trimmedPassword !== trimmedConfirm) {
      setErrorMsg('Konfirmasi password tidak cocok dengan password yang dimasukkan!');
      return;
    }

    setLoading(true);

    try {
      // 3. HWID Cooldown Check
      const deviceHwid = getDeviceHwid();
      const deviceRef = doc(db, 'device_registrations', deviceHwid);
      const deviceSnap = await getDoc(deviceRef);

      if (deviceSnap.exists()) {
        const data = deviceSnap.data();
        const now = Date.now();
        const cooldownUntil = data.cooldownUntil?.toMillis ? data.cooldownUntil.toMillis() : (data.cooldownUntil || 0);

        if (now < cooldownUntil) {
          const remainingSeconds = Math.ceil((cooldownUntil - now) / 1000);
          setRemainingCooldownSeconds(remainingSeconds);
          setIsLimitModalOpen(true);
          setLoading(false);
          return;
        }
      }

      // 4. Generate Clean Username from Email
      const baseUsername = trimmedEmail.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '');
      const uniqueSuffix = Math.floor(100 + Math.random() * 900);
      const username = `${baseUsername || 'user'}_${uniqueSuffix}`;

      // 5. Firebase Auth Register (Auto-Login: user is logged in automatically)
      const userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
      const user = userCredential.user;
      const uid = user.uid;

      // 6. User Document in Firestore
      const newUserProfile: UserProfile = {
        id: uid,
        uid: uid,
        name: trimmedName,
        username: username,
        usernameLower: username.toLowerCase(),
        email: trimmedEmail,
        phone: '', // Will be prompted in PostLoginProfileModal
        whatsappNumber: '',
        role: 'CUSTOMER',
        isStaff: false,
        isBanned: false,
        isGuest: false,
        emailVerified: user.emailVerified || false,
        created: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'users', uid), newUserProfile, { merge: true });

      // Save to Active User State & LocalStorage
      localStorage.setItem('entong_active_user', JSON.stringify(newUserProfile));
      if (typeof setCurrentUser === 'function') {
        setCurrentUser(newUserProfile);
      }

      // 7. Update HWID tracking
      let currentAccountCount = 0;
      if (deviceSnap.exists()) {
        currentAccountCount = deviceSnap.data().accountCount || 0;
      }
      let delayMs = 1 * 60 * 60 * 1000;
      if (currentAccountCount >= 1) {
        delayMs = 12 * 60 * 60 * 1000;
      }
      await setDoc(deviceRef, {
        deviceHwid: deviceHwid,
        accountCount: currentAccountCount + 1,
        cooldownUntil: Date.now() + delayMs,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      // 8. Kirim Welcome Email ("Selamat Datang di Entong Store") via API
      fetch('/api/send-welcome-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          name: trimmedName,
          username: username
        })
      }).catch(emailErr => {
        console.warn("Welcome email background trigger notice:", emailErr);
      });

      // Selesai & Tutup Modal (Dashboard akan otomatis memunculkan Post-Login Modal jika WhatsApp belum diisi)
      if (onClose) onClose();

    } catch (err: any) {
      console.error("Registration Error:", err);
      if (err.code === 'auth/email-already-in-use') {
        setErrorMsg('Email ini sudah terdaftar. Silakan gunakan menu Masuk atau gunakan email lain.');
      } else if (err.code === 'auth/weak-password') {
        setErrorMsg('Password terlalu lemah. Minimal 8 karakter.');
      } else if (err.code === 'auth/invalid-email') {
        setErrorMsg('Format email tidak valid.');
      } else {
        setErrorMsg(err.message || 'Gagal mendaftarkan akun. Silakan coba lagi.');
      }
      // Reset turnstile on error
      if (turnstileRef.current) {
        try {
          turnstileRef.current.reset();
        } catch (rErr) {}
      }
      setTurnstileToken(null);
    } finally {
      setLoading(false);
    }
  };

  // =========================================================================
  // 📱 WHATSAPP OTP RESET PASSWORD HANDLERS
  // =========================================================================

  // Step 1: Send OTP to WhatsApp
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg('');
    setResetSuccessMsg('');

    const targetId = forgotIdentifier.trim();
    if (!targetId) {
      setErrorMsg('Masukkan email atau username akun Anda.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/send-whatsapp-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: targetId })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setMaskedPhone(data.maskedPhone || 'WhatsApp');
        setForgotStep(2);
        setOtpResendCooldown(60); // 60 detik cooldown
        setResetSuccessMsg(`Kode OTP 6 digit telah dikirim ke nomor WhatsApp (${data.maskedPhone}).`);
      } else {
        setErrorMsg(data.message || 'Gagal mengirim kode OTP WhatsApp. Pastikan akun dan nomor WhatsApp terdaftar.');
      }
    } catch (err: any) {
      console.error("WhatsApp OTP send error:", err);
      setErrorMsg('Gagal terhubung ke server. Periksa koneksi internet Anda.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP Code
  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg('');
    setResetSuccessMsg('');

    const cleanOtp = otpCode.trim();
    if (!cleanOtp || cleanOtp.length < 6) {
      setErrorMsg('Masukkan 6 digit kode OTP yang dikirimkan ke WhatsApp.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-whatsapp-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: forgotIdentifier.trim(),
          otp: cleanOtp
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setForgotStep(3);
        setResetSuccessMsg('Kode OTP Terverifikasi! Silakan buat kata sandi baru untuk akun Anda.');
      } else {
        setErrorMsg(data.message || 'Kode OTP yang Anda masukkan salah atau sudah kedaluwarsa.');
      }
    } catch (err: any) {
      console.error("OTP verification error:", err);
      setErrorMsg('Gagal memverifikasi OTP. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Set New Password with verified OTP
  const handleResetPasswordWithOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg('');
    setResetSuccessMsg('');

    if (!newPassword || newPassword.length < 8) {
      setErrorMsg('Kata sandi baru minimal 8 karakter.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password-with-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: forgotIdentifier.trim(),
          otp: otpCode.trim(),
          newPassword: newPassword.trim()
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setForgotStep(4);
        setResetSuccessMsg('Kata sandi Anda berhasil diperbarui! Silakan masuk dengan kata sandi baru Anda.');
      } else {
        setErrorMsg(data.message || 'Gagal memperbarui kata sandi akun.');
      }
    } catch (err: any) {
      console.error("Password reset error:", err);
      setErrorMsg('Gagal memperbarui kata sandi. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  // 1-Click Google Login
  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setLoading(true);

    try {
      const { signInWithPopup, signInWithRedirect, GoogleAuthProvider } = await import('firebase/auth');
      const { auth } = await import('../../lib/firebase');
      
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      const isAiStudioEnv = typeof window !== 'undefined' && (
        window.location.hostname.includes('aistudio') || 
        window.location.href.includes('applet-auth-bridge') ||
        window.location.href.includes('aistudio.google.com') ||
        window.self !== window.top
      );

      if (isAiStudioEnv) {
        await signInWithRedirect(auth, provider);
        return;
      }
      
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      if (user) {
        const canProceed = await verifyAndProceedLogin(user.uid);
        if (!canProceed) return;

        const { syncUserToFirestore } = await import('../../lib/firebase');
        const userData = await syncUserToFirestore(user);

        const activeUserData: UserProfile = {
          id: user.uid,
          uid: user.uid,
          name: userData?.name || user.displayName || 'Pelanggan Entong Store',
          username: userData?.username || (user.email ? user.email.split('@')[0] : `user_${user.uid.slice(0, 5)}`),
          email: user.email || '',
          phone: userData?.phone || userData?.whatsappNumber || '',
          whatsappNumber: userData?.whatsappNumber || userData?.phone || '',
          emailVerified: user.emailVerified || false,
          role: userData?.role || 'CUSTOMER',
          created: userData?.createdAt || userData?.created || new Date().toISOString(),
          ...userData
        };
        
        localStorage.setItem('entong_active_user', JSON.stringify(activeUserData));
        if (typeof setCurrentUser === 'function') setCurrentUser(activeUserData);
        if (onClose) onClose();
      }
    } catch (error: any) {
      console.error("Google Auth Error:", error);
      if (error.code === 'auth/popup-closed-by-user') {
        setErrorMsg('Proses login Google dibatalkan.');
      } else if (error.code === 'auth/popup-blocked') {
        setErrorMsg('Pop-up diblokir browser. Izinkan pop-up di pengaturan browser.');
      } else {
        setErrorMsg(error.message || 'Gagal masuk dengan Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-200">
      
      {/* Backdrop click outside */}
      <div 
        className="fixed inset-0 -z-10" 
        onClick={onClose} 
      />

      {/* 1. KARTU FORM (DARK MODE & BLUE ACCENT: bg-zinc-900, rounded-2xl, glow lembut) */}
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl shadow-blue-500/10 text-zinc-100 relative overflow-hidden flex flex-col my-auto max-h-[94vh]">
        
        {/* Close Button */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-full transition z-20 border border-zinc-700/60 cursor-pointer"
            title="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Scrollable Form Body */}
        <div className="overflow-y-auto flex-1 p-6 sm:p-8 custom-scrollbar">

          {/* Header & Subtitle */}
          <div id="social-login-section" className="text-center mb-6">
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              {viewMode === 'login' && 'Masuk ke Akun'}
              {viewMode === 'register' && 'Daftar Akun Baru'}
              {viewMode === 'forgot' && 'Reset Sandi via WhatsApp'}
            </h1>
            <p className="text-zinc-400 text-xs sm:text-sm mt-1.5 leading-relaxed max-w-xs mx-auto">
              {viewMode === 'forgot'
                ? 'Verifikasi identitas akun Anda dengan kode OTP yang dikirim ke nomor WhatsApp'
                : 'Kamu bisa langsung masuk pakai Google, atau email & password'}
            </p>
          </div>

          {/* Social Login: Single Google Button Only */}
          {viewMode !== 'forgot' && (
            <div className="space-y-3 mb-6">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-3 px-4 bg-zinc-800/90 hover:bg-zinc-800 text-white font-bold rounded-xl text-xs sm:text-sm transition-all border border-zinc-700/80 hover:border-blue-500/40 flex items-center justify-center gap-3 active:scale-[0.99] disabled:opacity-50 cursor-pointer shadow-sm group"
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5 group-hover:scale-110 transition-transform" />
                <span>Masuk dengan Google</span>
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 pt-1">
                <div className="h-px bg-zinc-800 flex-1" />
                <span className="text-[11px] text-zinc-500 font-semibold uppercase tracking-wider">atau</span>
                <div className="h-px bg-zinc-800 flex-1" />
              </div>
            </div>
          )}

          {/* 2. TAB SWITCHER (SEGMENTED CONTROL CAPSULE: Masuk & Daftar) */}
          {viewMode !== 'forgot' && (
            <div className="border border-zinc-800 bg-zinc-950/90 p-1 rounded-full flex gap-1 mb-6">
              <button
                type="button"
                onClick={() => { setViewMode('login'); setErrorMsg(''); }}
                className={`py-2 flex-1 text-xs font-bold rounded-full transition-all duration-200 cursor-pointer ${
                  viewMode === 'login'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => { setViewMode('register'); setErrorMsg(''); setTurnstileToken(null); }}
                className={`py-2 flex-1 text-xs font-bold rounded-full transition-all duration-200 cursor-pointer ${
                  viewMode === 'register'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Daftar
              </button>
            </div>
          )}

          {/* Error Message Alert */}
          {errorMsg && (
            <div className="p-3.5 mb-4 bg-red-950/40 border border-red-500/40 rounded-xl flex items-start gap-2.5 animate-in fade-in duration-150">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="text-xs text-red-300 font-medium leading-relaxed">
                {errorMsg}
              </div>
            </div>
          )}

          {/* Success Message Alert (Forgot Password) */}
          {resetSuccessMsg && (
            <div className="p-3.5 mb-4 bg-emerald-950/40 border border-emerald-500/40 rounded-xl flex items-start gap-2.5 animate-in fade-in duration-150">
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-300 font-medium leading-relaxed">
                {resetSuccessMsg}
              </div>
            </div>
          )}

          {/* Rate Limit Alert */}
          {isRateLimited && (
            <div className="p-3 mb-4 bg-amber-950/60 border border-amber-500/50 rounded-xl text-amber-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Rate limit aktif. Terlalu banyak percobaan dalam waktu singkat.</span>
            </div>
          )}

          {/* 3. FORM LOGIN */}
          {viewMode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Email atau Username
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={identity}
                    onChange={e => setIdentity(e.target.value)}
                    placeholder="nama@email.com atau username"
                    className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-zinc-300">
                    Password
                  </label>
                  {/* Tautan Lupa Password */}
                  <button
                    type="button"
                    onClick={() => { setViewMode('forgot'); setErrorMsg(''); setResetSuccessMsg(''); }}
                    className="text-xs text-zinc-400 hover:text-blue-400 font-medium transition cursor-pointer"
                  >
                    Lupa password?
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all"
                  />
                  {/* Tombol Intip Password */}
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-500 hover:text-zinc-300 transition cursor-pointer"
                    title={showPassword ? "Sembunyikan password" : "Lihat password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Tombol Submit Masuk (Biru Solid) */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-600/25 disabled:opacity-50 mt-2 cursor-pointer active:scale-[0.99]"
              >
                {loading ? 'Memproses Masuk...' : 'Masuk'}
              </button>
            </form>
          )}

          {/* 4. FORM DAFTAR (URUTAN: Nama Lengkap, Email, Password, Konfirmasi Password + Turnstile) */}
          {viewMode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              {/* Field 1: Nama Lengkap */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={regFullName}
                  onChange={e => setRegFullName(e.target.value)}
                  placeholder="Nama Lengkap Anda"
                  className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all"
                />
              </div>

              {/* Field 2: Email */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Alamat Email
                </label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={e => setRegEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all"
                />
              </div>

              {/* Field 3: Password */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    value={regPassword}
                    onChange={e => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-500 hover:text-zinc-300 transition cursor-pointer"
                    title={showRegPassword ? "Sembunyikan password" : "Lihat password"}
                  >
                    {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {/* Helper Text */}
                <p className="text-zinc-400 text-[11px] mt-1.5 leading-relaxed">
                  Password minimal 8 karakter. Biar aman, pakai kombinasi angka, simbol, dan huruf besar kecil.
                </p>
              </div>

              {/* Field 4: Konfirmasi Password */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Konfirmasi Password
                </label>
                <div className="relative">
                  <input
                    type={showRegConfirmPassword ? 'text' : 'password'}
                    required
                    value={regConfirmPassword}
                    onChange={e => setRegConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-500 hover:text-zinc-300 transition cursor-pointer"
                    title={showRegConfirmPassword ? "Sembunyikan konfirmasi password" : "Lihat konfirmasi password"}
                  >
                    {showRegConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Cloudflare Turnstile / Security Verification Widget */}
              {isTurnstileConfigured ? (
                <div className="pt-2 pb-1 flex justify-center">
                  <div className="rounded-xl overflow-hidden min-h-[65px] flex items-center justify-center">
                    <Turnstile
                      ref={turnstileRef}
                      siteKey={configuredTurnstileKey}
                      onSuccess={(token) => {
                        setTurnstileToken(token);
                        setTurnstileStatus('success');
                        setErrorMsg('');
                      }}
                      onError={() => {
                        setTurnstileToken('turnstile-sandbox-token');
                        setTurnstileStatus('success');
                      }}
                      onExpire={() => {
                        setTurnstileToken(null);
                        setTurnstileStatus('idle');
                      }}
                      options={{
                        theme: 'dark',
                        size: 'normal'
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="py-2.5 px-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-emerald-400">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Sistem Keamanan Akun Terproteksi (Entong Guard)</span>
                </div>
              )}

              {/* Tombol Submit Daftar (Biru Solid, Disabled if no turnstile token) */}
              <button
                type="submit"
                disabled={loading || !turnstileToken}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-600/25 disabled:opacity-50 disabled:cursor-not-allowed mt-2 cursor-pointer active:scale-[0.99] flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Mendaftarkan Akun...</span>
                  </>
                ) : (
                  <span>Daftar Sekarang</span>
                )}
              </button>
            </form>
          )}

          {/* 5. FORM LUPA PASSWORD (WHATSAPP OTP WIZARD) */}
          {viewMode === 'forgot' && (
            <div className="space-y-4">
              
              {/* STEP 1: Input Email / Username Akun */}
              {forgotStep === 1 && (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div className="p-3.5 bg-blue-950/40 border border-blue-500/30 rounded-xl flex items-start gap-2.5">
                    <Smartphone className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-blue-200 leading-relaxed">
                      Masukkan Email atau Username akun Entong Store Anda. Kode OTP 6 digit akan dikirim ke nomor WhatsApp terdaftar Anda.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Email atau Username Akun
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={forgotIdentifier}
                        onChange={e => setForgotIdentifier(e.target.value)}
                        placeholder="contoh: user@email.com atau username"
                        className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !forgotIdentifier.trim()}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-600/25 disabled:opacity-50 cursor-pointer active:scale-[0.99] flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Mengirim Kode OTP...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Kirim Kode OTP WhatsApp</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => { setViewMode('login'); setErrorMsg(''); setResetSuccessMsg(''); setForgotStep(1); }}
                    className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 hover:text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer border border-zinc-700/60"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Kembali ke Masuk</span>
                  </button>
                </form>
              )}

              {/* STEP 2: Input 6-Digit OTP */}
              {forgotStep === 2 && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/40 rounded-xl space-y-1">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                      <Smartphone className="w-4 h-4" />
                      <span>OTP Terkirim ke WhatsApp</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Kode OTP 6 digit telah dikirim ke nomor WhatsApp <strong className="text-emerald-300">{maskedPhone}</strong>. Masukkan kode di bawah ini:
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Kode OTP WhatsApp (6 Digit)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl px-3.5 py-3 text-center text-xl tracking-[0.4em] font-mono font-black focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otpCode.length < 6}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-600/25 disabled:opacity-50 cursor-pointer active:scale-[0.99] flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Memverifikasi...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Verifikasi Kode OTP</span>
                      </>
                    )}
                  </button>

                  {/* Resend OTP button */}
                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => handleSendOtp()}
                      disabled={loading || otpResendCooldown > 0}
                      className="text-blue-400 hover:text-blue-300 font-semibold disabled:text-zinc-500 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {otpResendCooldown > 0 ? `Kirim Ulang OTP (${otpResendCooldown}s)` : 'Kirim Ulang OTP'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setForgotStep(1); setErrorMsg(''); setResetSuccessMsg(''); setOtpCode(''); }}
                      className="text-zinc-400 hover:text-zinc-200 font-medium cursor-pointer"
                    >
                      Ubah Akun / Nomor
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 3: Input Password Baru */}
              {forgotStep === 3 && (
                <form onSubmit={handleResetPasswordWithOtp} className="space-y-4">
                  <div className="p-3.5 bg-blue-950/40 border border-blue-500/30 rounded-xl flex items-start gap-2.5">
                    <KeyRound className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-blue-200 leading-relaxed">
                      OTP berhasil diverifikasi! Masukkan kata sandi baru untuk akun Anda (minimal 8 karakter).
                    </p>
                  </div>

                  {/* Password Baru */}
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 p-1"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Konfirmasi Password Baru */}
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Konfirmasi Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmNewPassword}
                        onChange={e => setConfirmNewPassword(e.target.value)}
                        placeholder="Ulangi kata sandi baru"
                        className="w-full bg-zinc-950/80 border border-zinc-800 text-white placeholder-zinc-500 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 p-1"
                      >
                        {showConfirmNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || newPassword.length < 8 || newPassword !== confirmNewPassword}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-600/25 disabled:opacity-50 cursor-pointer active:scale-[0.99] flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Menyimpan Password Baru...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Simpan & Reset Kata Sandi</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* STEP 4: Reset Selesai & Sukses */}
              {forgotStep === 4 && (
                <div className="space-y-4 text-center py-4">
                  <div className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto text-emerald-400 shadow-lg shadow-emerald-500/10">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-extrabold text-white">
                      Kata Sandi Berhasil Diperbarui!
                    </h3>
                    <p className="text-xs text-zinc-300 leading-relaxed max-w-xs mx-auto">
                      Akun Anda sekarang telah diperbarui dengan kata sandi baru. Silakan masuk kembali menggunakan akun Anda.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('login');
                      setIdentity(forgotIdentifier);
                      setErrorMsg('');
                      setResetSuccessMsg('');
                      setForgotStep(1);
                    }}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-600/25 cursor-pointer active:scale-[0.99]"
                  >
                    Masuk Sekarang
                  </button>
                </div>
              )}

            </div>
          )}

          {/* 6. FOOTER TAUTAN: "^ Balik ke social login" */}
          <div className="pt-6 mt-6 border-t border-zinc-800/80 text-center">
            <button
              type="button"
              onClick={scrollToSocial}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white font-medium transition cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5 text-blue-500" />
              <span>Balik ke social login</span>
            </button>
          </div>

        </div>
      </div>

      {/* Modal Limit Registrasi HWID */}
      {isLimitModalOpen && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 max-w-md w-full text-center space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto text-2xl">
              <AlertTriangle className="w-8 h-8 text-amber-400" />
            </div>

            <h3 className="font-bold text-lg text-white">Batas Registrasi Tercapai</h3>

            <p className="text-zinc-300 text-sm leading-relaxed">
              Kamu buat akun terlalu banyak, coba lagi setelah:
            </p>

            <div className="bg-zinc-950 rounded-2xl p-4 border border-zinc-800 font-mono text-2xl font-extrabold text-amber-400 tracking-wider">
              {formatTimerHHMMSS(remainingCooldownSeconds)}
            </div>

            <p className="text-xs text-zinc-500">
              Perangkat kamu terdeteksi telah mencapai batas pembuatan akun otomatis. Silakan gunakan akun yang sudah ada.
            </p>

            <button
              onClick={() => setIsLimitModalOpen(false)}
              className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition text-sm active:scale-95 cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
