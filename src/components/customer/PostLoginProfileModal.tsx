import React, { useState } from 'react';
import { Info, Phone, RefreshCw, CheckCircle2, Shield } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface PostLoginProfileModalProps {
  isOpen: boolean;
  onSuccess: () => void;
}

export const PostLoginProfileModal: React.FC<PostLoginProfileModalProps> = ({ isOpen, onSuccess }) => {
  const { currentUser, setCurrentUser, saveUser } = useApp();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !currentUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanDigits = phoneNumber.replace(/\D/g, '');
    if (!cleanDigits || cleanDigits.length < 8) {
      setErrorMsg('Nomor WhatsApp minimal 8 digit angka.');
      return;
    }

    // Format with 08 or +62
    let formattedPhone = cleanDigits;
    if (formattedPhone.startsWith('62')) {
      formattedPhone = '0' + formattedPhone.slice(2);
    } else if (!formattedPhone.startsWith('0')) {
      formattedPhone = '0' + formattedPhone;
    }

    setLoading(true);
    try {
      const userUid = currentUser.id || currentUser.uid;
      const updatedData = {
        ...currentUser,
        phone: formattedPhone,
        whatsappNumber: formattedPhone,
        updatedAt: new Date().toISOString()
      };

      // 1. Save to Firestore
      if (userUid) {
        await setDoc(doc(db, 'users', userUid), {
          phone: formattedPhone,
          whatsappNumber: formattedPhone,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }

      // 2. Update React State & localStorage
      localStorage.setItem('entong_active_user', JSON.stringify(updatedData));
      if (typeof setCurrentUser === 'function') {
        setCurrentUser(updatedData);
      }

      onSuccess();
    } catch (err: any) {
      console.error('Error saving WhatsApp number:', err);
      setErrorMsg('Gagal menyimpan nomor WhatsApp. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl shadow-blue-500/10 p-6 sm:p-8 text-slate-100 relative">
        
        {/* Header */}
        <div className="text-center mb-5">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 mx-auto mb-3">
            <Phone className="w-6 h-6" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            Lengkapin Profil Kamu
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-2 leading-relaxed">
            Nomor WhatsApp dibutuhin buat komunikasi terkait pesanan sama bantuan. Masukin nomor WhatsApp kamu buat lanjut.
          </p>
        </div>

        {/* Kotak Info Biru */}
        <div className="p-3.5 mb-5 bg-blue-950/40 border border-blue-500/30 rounded-2xl flex items-start gap-3">
          <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
          <p className="text-xs text-blue-200 leading-relaxed font-medium">
            Pastiin masukin nomor yang kamu aktif pakai buat chat. Nomor bisa diganti kapan aja di pengaturan.
          </p>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3 mb-4 bg-red-950/40 border border-red-500/40 rounded-xl text-red-300 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Form Input */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Nomor WhatsApp Aktif
            </label>
            <div className="flex items-center rounded-xl bg-slate-950 border border-slate-800 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 transition-all overflow-hidden">
              {/* Prefix Bendera Indonesia */}
              <div className="px-3 py-2.5 bg-slate-900 border-r border-slate-800 flex items-center gap-1.5 text-xs font-bold text-slate-300 shrink-0 select-none">
                <span>🇮🇩</span>
                <span>+62</span>
              </div>
              <input
                type="tel"
                required
                autoFocus
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="8123456789"
                className="w-full bg-transparent px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Contoh: 81234567890 (tanpa angka 0 di depan)
            </p>
          </div>

          {/* Tombol Submit Tambahin (Biru Solid) */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-50 mt-2"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <span>Tambahin</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
