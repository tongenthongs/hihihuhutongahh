import React, { useState, useEffect, useMemo } from 'react';
import { 
  Coins, 
  Search, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle, 
  Eye, 
  Check, 
  X, 
  User, 
  Phone, 
  Mail, 
  RefreshCw, 
  Plus, 
  Minus, 
  Edit3, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Filter, 
  DollarSign, 
  Sparkles,
  ExternalLink,
  MessageSquare,
  ShieldCheck,
  FileText,
  History,
  Shield
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  doc, 
  setDoc, 
  updateDoc, 
  getDoc, 
  getDocs, 
  addDoc,
  serverTimestamp,
  increment 
} from 'firebase/firestore';
import { CoinTransaction, UserProfile } from '../../types';
import { SafeImage } from '../common/SafeImage';

export interface AdminTongCoinsLog {
  id: string;
  action: 'MANUAL_ADD' | 'MANUAL_SUB' | 'VERIFY_TOPUP_APPROVE' | 'VERIFY_TOPUP_REJECT';
  actionType: string;
  adminId: string;
  adminName: string;
  adminRole: string;
  targetUserId: string;
  targetUserName: string;
  targetUserEmail?: string;
  txId?: string;
  orderId?: string;
  amount: number;
  amountFormatted: string;
  status: 'SUCCESS' | 'REJECTED';
  note: string;
  createdAt?: any;
  created?: string;
}

interface AdminTongCoinsPanelProps {
  currentUser?: any;
  onOpenChatWithUser?: (userId: string, userName?: string) => void;
}

export const AdminTongCoinsPanel: React.FC<AdminTongCoinsPanelProps> = ({ currentUser, onOpenChatWithUser }) => {
  const [activeTab, setActiveTab] = useState<'VERIFICATION' | 'USERS' | 'AUDIT_LOGS'>('VERIFICATION');
  
  // Top Up Transactions State
  const [transactions, setTransactions] = useState<CoinTransaction[]>([]);
  const [isLoadingTx, setIsLoadingTx] = useState<boolean>(true);
  const [searchTxQuery, setSearchTxQuery] = useState<string>('');
  const [txStatusFilter, setTxStatusFilter] = useState<string>('PENDING');

  // Users State for Manual Balance Adjustment
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(true);
  const [searchUserQuery, setSearchUserQuery] = useState<string>('');

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AdminTongCoinsLog[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(true);
  const [searchLogQuery, setSearchLogQuery] = useState<string>('');
  const [logActionFilter, setLogActionFilter] = useState<string>('ALL');

  // Modal View Proof State
  const [viewProofModal, setViewProofModal] = useState<{ isOpen: boolean; proofUrl: string; tx?: CoinTransaction } | null>(null);

  // Modal Reject State
  const [rejectModal, setRejectModal] = useState<{ isOpen: boolean; tx: CoinTransaction; reason: string } | null>(null);

  // Modal Adjust Balance State
  const [adjustModal, setAdjustModal] = useState<{
    isOpen: boolean;
    user: UserProfile;
    mode: 'ADD' | 'SUB';
    amount: string;
    reasonCategory: string;
    customReason: string;
    isSubmitting: boolean;
  } | null>(null);

  // Toast / Feedback State
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Helper identity admin
  const currentAdminId = currentUser?.id || currentUser?.uid || 'admin_entong';
  const currentAdminName = currentUser?.name || currentUser?.username || 'Admin Entong';
  const currentAdminRole = (currentUser?.role || 'ADMIN').toString().toUpperCase();

  // 1. Realtime listener for all coin transactions
  useEffect(() => {
    setIsLoadingTx(true);
    const q = query(collection(db, 'coin_transactions'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: CoinTransaction[] = [];
      snapshot.forEach(docSnap => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          userId: d.userId,
          userEmail: d.userEmail,
          userName: d.userName,
          userPhone: d.userPhone,
          type: d.type || 'TOPUP',
          amount: Number(d.amount || 0),
          orderId: d.orderId,
          description: d.description || 'Top Up TC',
          status: d.status || 'PENDING',
          paymentMethod: d.paymentMethod,
          proofUrl: d.proofUrl,
          rejectionReason: d.rejectionReason,
          adminNote: d.adminNote,
          createdAt: d.createdAt || new Date().toISOString(),
          updatedAt: d.updatedAt
        });
      });

      // Sort descending by date
      list.sort((a, b) => {
        const timeA = new Date(a.createdAt).getTime() || 0;
        const timeB = new Date(b.createdAt).getTime() || 0;
        return timeB - timeA;
      });

      setTransactions(list);
      setIsLoadingTx(false);
    }, (err) => {
      console.warn("Coin transactions listener warning:", err);
      setIsLoadingTx(false);
    });

    return () => unsubscribe();
  }, []);

  // 2. Realtime listener for registered users
  useEffect(() => {
    setIsLoadingUsers(true);
    const q = query(collection(db, 'users'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const userList: UserProfile[] = [];
      snapshot.forEach(docSnap => {
        const d = docSnap.data();
        userList.push({
          id: docSnap.id,
          name: d.name || d.displayName || d.username || 'User',
          username: d.username || d.displayName || 'user',
          email: d.email || '',
          phone: d.phone || d.whatsappNumber || '-',
          role: d.role || 'CUSTOMER',
          tc_balance: Number(d.tc_balance || 0),
          created: d.created || d.createdAt || new Date().toISOString()
        } as UserProfile);
      });

      userList.sort((a, b) => (b.tc_balance || 0) - (a.tc_balance || 0));
      setUsers(userList);
      setIsLoadingUsers(false);
    }, (err) => {
      console.warn("Users listener warning:", err);
      setIsLoadingUsers(false);
    });

    return () => unsubscribe();
  }, []);

  // 3. Realtime listener for Audit Trail Logs (tc_admin_logs)
  useEffect(() => {
    setIsLoadingLogs(true);
    const q = query(collection(db, 'tc_admin_logs'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const logsList: AdminTongCoinsLog[] = [];
      snapshot.forEach(docSnap => {
        const d = docSnap.data();
        logsList.push({
          id: docSnap.id,
          action: d.action,
          actionType: d.actionType || (d.action === 'MANUAL_ADD' ? 'Tambah TC Manual' : d.action === 'MANUAL_SUB' ? 'Kurangi TC Manual' : d.action === 'VERIFY_TOPUP_APPROVE' ? 'Verifikasi Top-Up' : 'Tolak Top-Up'),
          adminId: d.adminId || 'admin',
          adminName: d.adminName || 'Admin',
          adminRole: d.adminRole || 'ADMIN',
          targetUserId: d.targetUserId || '-',
          targetUserName: d.targetUserName || 'Customer',
          targetUserEmail: d.targetUserEmail || '',
          txId: d.txId,
          orderId: d.orderId,
          amount: Number(d.amount || 0),
          amountFormatted: d.amountFormatted || `${d.amount || 0} TC`,
          status: d.status || 'SUCCESS',
          note: d.note || '-',
          createdAt: d.createdAt,
          created: d.created || (d.createdAt ? new Date(d.createdAt?.seconds ? d.createdAt.seconds * 1000 : d.createdAt).toISOString() : new Date().toISOString())
        });
      });

      // Sort descending by timestamp
      logsList.sort((a, b) => {
        const timeA = new Date(a.created || '').getTime() || (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
        const timeB = new Date(b.created || '').getTime() || (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
        return timeB - timeA;
      });

      setAuditLogs(logsList);
      setIsLoadingLogs(false);
    }, (err) => {
      console.warn("Audit logs listener warning:", err);
      setIsLoadingLogs(false);
    });

    return () => unsubscribe();
  }, []);

  // Top Up Transactions Filter
  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx => {
      // Filter status
      if (txStatusFilter !== 'ALL') {
        if (tx.status !== txStatusFilter) return false;
      }

      // Filter search query
      if (searchTxQuery.trim()) {
        const q = searchTxQuery.toLowerCase();
        const matchId = (tx.id || '').toLowerCase().includes(q) || (tx.orderId || '').toLowerCase().includes(q);
        const matchName = (tx.userName || '').toLowerCase().includes(q);
        const matchPhone = (tx.userPhone || '').toLowerCase().includes(q);
        const matchEmail = (tx.userEmail || '').toLowerCase().includes(q);
        if (!matchId && !matchName && !matchPhone && !matchEmail) return false;
      }

      return true;
    });
  }, [transactions, txStatusFilter, searchTxQuery]);

  // Users Filter
  const filteredUsers = useMemo(() => {
    if (!searchUserQuery.trim()) return users;
    const q = searchUserQuery.toLowerCase();
    return users.filter(u => 
      (u.name || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q)
    );
  }, [users, searchUserQuery]);

  // Audit Logs Filter
  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter(log => {
      if (logActionFilter !== 'ALL') {
        if (log.action !== logActionFilter) return false;
      }

      if (searchLogQuery.trim()) {
        const q = searchLogQuery.toLowerCase();
        const matchAdmin = (log.adminName || '').toLowerCase().includes(q) || (log.adminRole || '').toLowerCase().includes(q);
        const matchUser = (log.targetUserName || '').toLowerCase().includes(q) || (log.targetUserEmail || '').toLowerCase().includes(q);
        const matchNote = (log.note || '').toLowerCase().includes(q) || (log.actionType || '').toLowerCase().includes(q);
        const matchTx = (log.txId || '').toLowerCase().includes(q) || (log.orderId || '').toLowerCase().includes(q);
        if (!matchAdmin && !matchUser && !matchNote && !matchTx) return false;
      }

      return true;
    });
  }, [auditLogs, logActionFilter, searchLogQuery]);

  // Summary Metrics
  const metrics = useMemo(() => {
    let totalCirculatingTC = 0;
    users.forEach(u => {
      totalCirculatingTC += Number(u.tc_balance || 0);
    });

    let pendingCount = 0;
    let pendingAmount = 0;
    let successCount = 0;
    let successAmount = 0;
    let refundCount = 0;
    let refundAmount = 0;

    transactions.forEach(tx => {
      if (tx.type === 'TOPUP') {
        if (tx.status === 'PENDING') {
          pendingCount++;
          pendingAmount += tx.amount;
        } else if (tx.status === 'SUCCESS') {
          successCount++;
          successAmount += tx.amount;
        }
      } else if (tx.type === 'REFUND') {
        refundCount++;
        refundAmount += tx.amount;
      }
    });

    return {
      totalCirculatingTC,
      pendingCount,
      pendingAmount,
      successCount,
      successAmount,
      refundCount,
      refundAmount
    };
  }, [users, transactions]);

  // APPROVE TOP UP HANDLER & AUDIT LOG
  const handleApproveTopUp = async (tx: CoinTransaction) => {
    if (!window.confirm(`Konfirmasi penambahan saldo ${tx.amount.toLocaleString('id-ID')} TC ke akun ${tx.userName || 'Customer'}?`)) {
      return;
    }

    try {
      const nowIso = new Date().toISOString();

      // 1. Update status transaksi mutasi
      await updateDoc(doc(db, 'coin_transactions', tx.id), {
        status: 'SUCCESS',
        verifiedBy: currentAdminName,
        verifiedById: currentAdminId,
        verifiedRole: currentAdminRole,
        verifiedAt: nowIso,
        updatedAt: nowIso
      });

      // 2. Tambahkan saldo ke user di Firestore
      const userRef = doc(db, 'users', tx.userId);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const curBal = Number(userSnap.data().tc_balance || 0);
        await setDoc(userRef, {
          tc_balance: curBal + tx.amount,
          updatedAt: nowIso
        }, { merge: true });
      }

      // 3. Catat di Audit Trail Log (tc_admin_logs)
      try {
        await addDoc(collection(db, 'tc_admin_logs'), {
          action: 'VERIFY_TOPUP_APPROVE',
          actionType: 'Verifikasi Top-Up (Setuju)',
          adminId: currentAdminId,
          adminName: currentAdminName,
          adminRole: currentAdminRole,
          targetUserId: tx.userId,
          targetUserName: tx.userName || tx.userEmail || 'Customer',
          targetUserEmail: tx.userEmail || '',
          txId: tx.id,
          orderId: tx.orderId || `#TC-${tx.id.slice(-6).toUpperCase()}`,
          amount: tx.amount,
          amountFormatted: `+${tx.amount.toLocaleString('id-ID')} TC`,
          status: 'SUCCESS',
          note: `Top Up #${tx.id.slice(-6).toUpperCase()} disetujui oleh ${currentAdminName} (${tx.paymentMethod || 'Transfer Bank / QRIS'})`,
          createdAt: serverTimestamp(),
          created: nowIso
        });
      } catch (logErr) {
        console.warn("Failed to write audit log:", logErr);
      }

      // 4. Update status di koleksi 'tc_topups'
      const targetTopupId = tx.orderId || tx.id;
      if (targetTopupId) {
        try {
          await setDoc(doc(db, 'tc_topups', targetTopupId), {
            status: 'Lunas',
            statusRaw: 'SUCCESS',
            verifiedBy: currentAdminName,
            verifiedById: currentAdminId,
            verifiedRole: currentAdminRole,
            verifiedAt: nowIso,
            updatedAt: nowIso
          }, { merge: true });
        } catch (tErr) {
          console.warn("tc_topups update warning:", tErr);
        }
      }

      // 5. Kirim notifikasi konfirmasi di chat room customer
      try {
        const roomId = `room_${tx.userId}`;
        const chatMsgRef = doc(collection(db, 'chats', roomId, 'messages'));
        await setDoc(chatMsgRef, {
          id: chatMsgRef.id,
          text: `✅ [TOP UP BERHASIL] Pengajuan Top Up sebesar ${tx.amount.toLocaleString('id-ID')} TC (Rp ${tx.amount.toLocaleString('id-ID')}) telah diverifikasi & disetujui oleh admin (${currentAdminName}) dan saldo koin telah masuk ke dompet Anda!`,
          message: `✅ [TOP UP BERHASIL] Pengajuan Top Up sebesar ${tx.amount.toLocaleString('id-ID')} TC (Rp ${tx.amount.toLocaleString('id-ID')}) telah diverifikasi & disetujui oleh admin (${currentAdminName}) dan saldo koin telah masuk ke dompet Anda!`,
          senderRole: 'system',
          sender_role: 'system',
          senderName: 'System TongCoins',
          sender_name: 'System TongCoins',
          sender_id: 'system',
          createdAt: serverTimestamp(),
          created: nowIso,
          isSystem: true,
          order_id: tx.orderId
        });
      } catch (chatErr) {}

      showToast(`Top Up ${tx.amount.toLocaleString('id-ID')} TC untuk ${tx.userName} berhasil disetujui!`);
    } catch (err: any) {
      console.error("Approve topup error:", err);
      showToast("Gagal menyetujui topup: " + (err?.message || "Terjadi kesalahan"), 'error');
    }
  };

  // REJECT TOP UP HANDLER & AUDIT LOG
  const handleRejectTopUp = async () => {
    if (!rejectModal?.tx) return;
    const { tx, reason } = rejectModal;

    if (!reason.trim()) {
      alert("Mohon masukkan alasan penolakan!");
      return;
    }

    try {
      const nowIso = new Date().toISOString();

      // 1. Update status transaksi
      await updateDoc(doc(db, 'coin_transactions', tx.id), {
        status: 'REJECTED',
        rejectionReason: reason.trim(),
        rejectedBy: currentAdminName,
        rejectedById: currentAdminId,
        rejectedRole: currentAdminRole,
        rejectedAt: nowIso,
        updatedAt: nowIso
      });

      // 2. Catat di Audit Trail Log (tc_admin_logs)
      try {
        await addDoc(collection(db, 'tc_admin_logs'), {
          action: 'VERIFY_TOPUP_REJECT',
          actionType: 'Tolak Top-Up',
          adminId: currentAdminId,
          adminName: currentAdminName,
          adminRole: currentAdminRole,
          targetUserId: tx.userId,
          targetUserName: tx.userName || tx.userEmail || 'Customer',
          targetUserEmail: tx.userEmail || '',
          txId: tx.id,
          orderId: tx.orderId || `#TC-${tx.id.slice(-6).toUpperCase()}`,
          amount: tx.amount,
          amountFormatted: `Rp ${tx.amount.toLocaleString('id-ID')}`,
          status: 'REJECTED',
          note: `Top Up #${tx.id.slice(-6).toUpperCase()} ditolak oleh ${currentAdminName}. Alasan: ${reason.trim()}`,
          createdAt: serverTimestamp(),
          created: nowIso
        });
      } catch (logErr) {
        console.warn("Failed to write audit log:", logErr);
      }

      // 3. Update status di koleksi 'tc_topups'
      const targetTopupId = tx.orderId || tx.id;
      if (targetTopupId) {
        try {
          await setDoc(doc(db, 'tc_topups', targetTopupId), {
            status: 'Ditolak',
            statusRaw: 'REJECTED',
            rejection_reason: reason.trim(),
            rejectionReason: reason.trim(),
            rejectedBy: currentAdminName,
            rejectedById: currentAdminId,
            rejectedRole: currentAdminRole,
            rejectedAt: nowIso,
            updatedAt: nowIso
          }, { merge: true });
        } catch (tErr) {
          console.warn("tc_topups update warning:", tErr);
        }
      }

      // 4. Kirim notifikasi chat ke customer
      try {
        const roomId = `room_${tx.userId}`;
        const chatMsgRef = doc(collection(db, 'chats', roomId, 'messages'));
        await setDoc(chatMsgRef, {
          id: chatMsgRef.id,
          text: `❌ [TOP UP DITOLAK] Pengajuan Top Up sebesar ${tx.amount.toLocaleString('id-ID')} TC ditolak oleh admin. Alasan: ${reason.trim()}`,
          message: `❌ [TOP UP DITOLAK] Pengajuan Top Up sebesar ${tx.amount.toLocaleString('id-ID')} TC ditolak oleh admin. Alasan: ${reason.trim()}`,
          senderRole: 'system',
          sender_role: 'system',
          senderName: 'System TongCoins',
          sender_name: 'System TongCoins',
          sender_id: 'system',
          createdAt: serverTimestamp(),
          created: nowIso,
          isSystem: true,
          order_id: tx.orderId
        });
      } catch (chatErr) {}

      showToast(`Pengajuan Top Up #${tx.id.slice(-6)} berhasil ditolak.`);
      setRejectModal(null);
    } catch (err: any) {
      console.error("Reject topup error:", err);
      showToast("Gagal menolak topup: " + (err?.message || "Terjadi kesalahan"), 'error');
    }
  };

  // MANUAL ADJUST BALANCE HANDLER & AUDIT LOG
  const handleSaveManualAdjustment = async () => {
    if (!adjustModal?.user) return;
    const { user, mode, amount, reasonCategory, customReason } = adjustModal;

    const rawNum = parseInt(amount.replace(/[^0-9]/g, ''), 10);
    if (isNaN(rawNum) || rawNum <= 0) {
      alert("Masukkan nominal penyesuaian yang valid!");
      return;
    }

    const finalReason = reasonCategory === 'Lainnya' 
      ? (customReason.trim() || 'Penyesuaian Manual Admin') 
      : reasonCategory;

    setAdjustModal(prev => prev ? { ...prev, isSubmitting: true } : null);

    try {
      const nowIso = new Date().toISOString();
      const currentBal = Number(user.tc_balance || 0);
      const delta = mode === 'ADD' ? rawNum : -rawNum;
      const newBal = Math.max(0, currentBal + delta);

      // 1. Update Firestore user doc
      await setDoc(doc(db, 'users', user.id), {
        tc_balance: newBal,
        updatedAt: nowIso
      }, { merge: true });

      // 2. Catat di ledger mutasi koin
      const txRef = doc(collection(db, 'coin_transactions'));
      await setDoc(txRef, {
        id: txRef.id,
        userId: user.id,
        userEmail: user.email || '',
        userName: user.name || user.username || 'Customer',
        userPhone: user.phone || '',
        type: mode === 'ADD' ? 'MANUAL_ADD' : 'MANUAL_SUB',
        amount: delta,
        description: `Penyesuaian Admin (${currentAdminName}): ${finalReason}`,
        status: 'SUCCESS',
        adminNote: finalReason,
        executorName: currentAdminName,
        executorId: currentAdminId,
        executorRole: currentAdminRole,
        createdAt: nowIso,
        updatedAt: nowIso
      });

      // 3. Catat ke subkoleksi/koleksi Audit Trail Log (tc_admin_logs)
      try {
        await addDoc(collection(db, 'tc_admin_logs'), {
          action: mode === 'ADD' ? 'MANUAL_ADD' : 'MANUAL_SUB',
          actionType: mode === 'ADD' ? 'Tambah TC Manual' : 'Kurangi TC Manual',
          adminId: currentAdminId,
          adminName: currentAdminName,
          adminRole: currentAdminRole,
          targetUserId: user.id,
          targetUserName: user.name || user.username || 'Customer',
          targetUserEmail: user.email || '',
          amount: delta,
          amountFormatted: `${mode === 'ADD' ? '+' : '-'}${rawNum.toLocaleString('id-ID')} TC`,
          status: 'SUCCESS',
          note: finalReason,
          createdAt: serverTimestamp(),
          created: nowIso
        });
      } catch (logErr) {
        console.warn("Failed to write audit log:", logErr);
      }

      // 4. Kirim notifikasi chat ke customer
      try {
        const roomId = `room_${user.id}`;
        const chatMsgRef = doc(collection(db, 'chats', roomId, 'messages'));
        const actionText = mode === 'ADD' ? 'ditambahkan' : 'dikurangi';
        await setDoc(chatMsgRef, {
          id: chatMsgRef.id,
          text: `🪙 [PENYESUAIAN SALDO TC] Saldo TongCoins Anda telah ${actionText} sebesar ${rawNum.toLocaleString('id-ID')} TC oleh admin (${currentAdminName}). Alasan: ${finalReason}. Saldo sekarang: ${newBal.toLocaleString('id-ID')} TC.`,
          message: `🪙 [PENYESUAIAN SALDO TC] Saldo TongCoins Anda telah ${actionText} sebesar ${rawNum.toLocaleString('id-ID')} TC oleh admin (${currentAdminName}). Alasan: ${finalReason}. Saldo sekarang: ${newBal.toLocaleString('id-ID')} TC.`,
          senderRole: 'system',
          sender_role: 'system',
          senderName: 'System TongCoins',
          sender_name: 'System TongCoins',
          sender_id: 'system',
          createdAt: serverTimestamp(),
          created: nowIso,
          isSystem: true
        });
      } catch (cErr) {}

      showToast(`Saldo ${user.name} berhasil diperbarui menjadi ${newBal.toLocaleString('id-ID')} TC`);
      setAdjustModal(null);
    } catch (err: any) {
      console.error("Manual balance adjustment error:", err);
      showToast("Gagal mengubah saldo: " + (err?.message || "Terjadi kesalahan"), 'error');
      setAdjustModal(prev => prev ? { ...prev, isSubmitting: false } : null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed top-4 right-4 z-[999999] px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-bold text-white animate-in slide-in-from-top-3 ${
          toastMessage.type === 'success' ? 'bg-emerald-600 border border-emerald-400' : 'bg-rose-600 border border-rose-400'
        }`}>
          {toastMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* 📊 SUMMARY METRICS CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#121927] border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
            <Coins className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Total Koin Beredar</div>
            <div className="text-xl font-black font-mono text-amber-400 mt-0.5">
              {metrics.totalCirculatingTC.toLocaleString('id-ID')} <span className="text-xs text-slate-400 font-normal">TC</span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">≈ Rp {metrics.totalCirculatingTC.toLocaleString('id-ID')}</div>
          </div>
        </div>

        <div className="bg-[#121927] border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
          <div className="p-3 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Menunggu Verifikasi</div>
            <div className="text-xl font-black font-mono text-rose-400 mt-0.5">
              {metrics.pendingCount} <span className="text-xs text-slate-400 font-normal">Pengajuan</span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">Total: Rp {metrics.pendingAmount.toLocaleString('id-ID')}</div>
          </div>
        </div>

        <div className="bg-[#121927] border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Top Up Berhasil</div>
            <div className="text-xl font-black font-mono text-emerald-400 mt-0.5">
              {metrics.successCount} <span className="text-xs text-slate-400 font-normal">Transaksi</span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">Rp {metrics.successAmount.toLocaleString('id-ID')}</div>
          </div>
        </div>

        <div className="bg-[#121927] border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20">
            <History className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Audit Log Aktivitas</div>
            <div className="text-xl font-black font-mono text-blue-400 mt-0.5">
              {auditLogs.length} <span className="text-xs text-slate-400 font-normal">Catatan</span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">Terekam Realtime</div>
          </div>
        </div>
      </div>

      {/* 🧭 MAIN TABS NAVIGATION */}
      <div className="bg-[#121927] border border-slate-800 rounded-2xl p-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('VERIFICATION')}
          className={`flex-1 min-w-[200px] py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'VERIFICATION'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#182234]'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Antrean Verifikasi Top-Up</span>
          {metrics.pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-[#0a101b] font-black text-[10px]">
              {metrics.pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('USERS')}
          className={`flex-1 min-w-[200px] py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'USERS'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#182234]'
          }`}
        >
          <Coins className="w-4 h-4" />
          <span>Manajemen Saldo TC User</span>
          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono text-[10px]">
            {users.length} User
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('AUDIT_LOGS')}
          className={`flex-1 min-w-[200px] py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'AUDIT_LOGS'
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#182234]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>📋 Log Aktivitas & Audit Trail Admin</span>
          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono text-[10px]">
            {auditLogs.length} Log
          </span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: ANTREAN VERIFIKASI TOP-UP CUSTOMER */}
      {/* ========================================================================= */}
      {activeTab === 'VERIFICATION' && (
        <div className="bg-[#121927] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          
          {/* Top Bar: Search & Status Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTxQuery}
                onChange={(e) => setSearchTxQuery(e.target.value)}
                placeholder="Cari ID Topup, Nama, WA, atau Email Customer..."
                className="w-full pl-9 pr-4 py-2 bg-[#182234] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Filter Status Buttons */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {[
                { key: 'PENDING', label: 'Menunggu Verifikasi' },
                { key: 'SUCCESS', label: 'Disetujui / Selesai' },
                { key: 'REJECTED', label: 'Ditolak' },
                { key: 'ALL', label: 'Semua Status' }
              ].map(f => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setTxStatusFilter(f.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    txStatusFilter === f.key
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400'
                      : 'bg-[#182234] text-slate-400 border border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Transactions Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-[#0e1522] text-slate-400 font-bold uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">ID & Waktu</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Nominal Top Up</th>
                  <th className="py-3 px-4">Metode & Bukti</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {isLoadingTx ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                      <span>Memuat data pengajuan top-up...</span>
                    </td>
                  </tr>
                ) : filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <Coins className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                      <span className="font-bold text-slate-400">Tidak Ada Transaksi Ditemukan</span>
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#182234]/60 transition-colors">
                      {/* ID & Date */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-bold text-emerald-400 text-xs">
                          {tx.orderId || `#TC-${tx.id.slice(-6).toUpperCase()}`}
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          <span>
                            {tx.createdAt 
                              ? new Date(tx.createdAt).toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })
                              : '-'
                            }
                          </span>
                        </div>
                      </td>

                      {/* Customer Info */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-100">{tx.userName || 'Customer'}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Phone className="w-2.5 h-2.5" />
                          <span>{tx.userPhone || '-'}</span>
                        </div>
                        {tx.userEmail && (
                          <div className="text-[10px] text-slate-500 truncate max-w-[150px]">
                            {tx.userEmail}
                          </div>
                        )}
                      </td>

                      {/* Amount */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-black text-emerald-400 text-sm">
                          {tx.amount.toLocaleString('id-ID')} TC
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          Rp {tx.amount.toLocaleString('id-ID')}
                        </div>
                      </td>

                      {/* Method & Proof */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-200">{tx.paymentMethod || 'QRIS'}</div>
                        {tx.proofUrl ? (
                          <button
                            type="button"
                            onClick={() => setViewProofModal({ isOpen: true, proofUrl: tx.proofUrl!, tx })}
                            className="mt-1 px-2 py-0.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold rounded-lg flex items-center gap-1 cursor-pointer transition-all"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Lihat Bukti</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-500 italic block mt-0.5">Tanpa Bukti Gambar</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {tx.status === 'PENDING' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1 w-fit animate-pulse">
                            <Clock className="w-3 h-3" />
                            <span>Menunggu Verifikasi</span>
                          </span>
                        ) : tx.status === 'SUCCESS' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 w-fit">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Disetujui / Selesai</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1 w-fit">
                            <XCircle className="w-3 h-3" />
                            <span>Ditolak</span>
                          </span>
                        )}
                        {tx.rejectionReason && (
                          <div className="text-[10px] text-rose-400 mt-1 max-w-[160px] truncate" title={tx.rejectionReason}>
                            Alasan: {tx.rejectionReason}
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        {tx.status === 'PENDING' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleApproveTopUp(tx)}
                              title="Konfirmasi & Tambah Saldo ke User"
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-1 shadow cursor-pointer transition-all active:scale-95"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Setujui</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectModal({ isOpen: true, tx, reason: '' })}
                              title="Tolak Pengajuan Top-up"
                              className="px-2.5 py-1.5 bg-rose-950 hover:bg-rose-900 border border-rose-600 text-rose-300 text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Tolak</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            {onOpenChatWithUser && (
                              <button
                                type="button"
                                onClick={() => onOpenChatWithUser(tx.userId, tx.userName)}
                                className="px-2.5 py-1 bg-[#182234] hover:bg-[#223048] border border-slate-700 text-slate-300 text-[10px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                              >
                                <MessageSquare className="w-3 h-3 text-emerald-400" />
                                <span>Chat</span>
                              </button>
                            )}
                            <span className="text-[10px] text-slate-400">Selesai diproses</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MANAJEMEN & PENYESUAIAN SALDO TC MANUAL PER USER */}
      {/* ========================================================================= */}
      {activeTab === 'USERS' && (
        <div className="bg-[#121927] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          
          {/* Top Bar: Search Users */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Coins className="w-4 h-4 text-emerald-400" />
                <span>Daftar Saldo Pengguna & Penyesuaian Manual</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Admin dapat menambah (bonus/kompensasi) atau mengurangi saldo TC customer secara manual.
              </p>
            </div>

            <div className="relative min-w-[280px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchUserQuery}
                onChange={(e) => setSearchUserQuery(e.target.value)}
                placeholder="Cari user (Nama, Email, WA)..."
                className="w-full pl-9 pr-4 py-2 bg-[#182234] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* User Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-[#0e1522] text-slate-400 font-bold uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Pengguna</th>
                  <th className="py-3 px-4">Kontak (WA & Email)</th>
                  <th className="py-3 px-4">Role Akun</th>
                  <th className="py-3 px-4">Saldo TongCoins (TC)</th>
                  <th className="py-3 px-4 text-right">Aksi Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {isLoadingUsers ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                      <span>Memuat daftar customer...</span>
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">
                      <User className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                      <span className="font-bold text-slate-400">Tidak Ada Pengguna Ditemukan</span>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-[#182234]/60 transition-colors">
                      {/* Avatar & Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 flex items-center justify-center font-bold text-emerald-400 text-sm shrink-0">
                            {(u.name || u.username || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-100">{u.name || u.username}</div>
                            <div className="text-[10px] text-slate-400">@{u.username || 'user'}</div>
                          </div>
                        </div>
                      </td>

                      {/* Contacts */}
                      <td className="py-3.5 px-4">
                        <div className="text-[11px] text-slate-200">{u.phone || '-'}</div>
                        <div className="text-[10px] text-slate-400">{u.email || '-'}</div>
                      </td>

                      {/* Role */}
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          u.role === 'OWNER' || u.role === 'ADMIN'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        }`}>
                          {u.role || 'CUSTOMER'}
                        </span>
                      </td>

                      {/* Saldo TC */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-black text-emerald-400 text-sm">
                          {(u.tc_balance || 0).toLocaleString('id-ID')} TC
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          Rp {(u.tc_balance || 0).toLocaleString('id-ID')}
                        </div>
                      </td>

                      {/* Action Button */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setAdjustModal({
                            isOpen: true,
                            user: u,
                            mode: 'ADD',
                            amount: '',
                            reasonCategory: 'Bonus Event',
                            customReason: '',
                            isSubmitting: false
                          })}
                          className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 ml-auto shadow cursor-pointer transition-all active:scale-95"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Kelola Saldo Manual</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: 📋 AUDIT TRAIL LOG AKTIVITAS ADMIN */}
      {/* ========================================================================= */}
      {activeTab === 'AUDIT_LOGS' && (
        <div className="bg-[#121927] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          
          {/* Top Bar: Search & Action Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                <span>Audit Trail & Log Riwayat Aktivitas Admin TongCoins</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Setiap mutasi saldo, penambahan bonus, pemotongan manual, dan verifikasi top-up tercatat transparan beserta identitas admin pelaksana.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchLogQuery}
                  onChange={(e) => setSearchLogQuery(e.target.value)}
                  placeholder="Cari admin, customer, atau alasan..."
                  className="w-full pl-9 pr-4 py-2 bg-[#182234] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Action Filter */}
              <select
                value={logActionFilter}
                onChange={(e) => setLogActionFilter(e.target.value)}
                className="px-3 py-2 bg-[#182234] border border-slate-700 rounded-xl text-xs text-white font-medium focus:outline-none focus:border-indigo-500"
              >
                <option value="ALL">Semua Aksi</option>
                <option value="MANUAL_ADD">Tambah TC Manual</option>
                <option value="MANUAL_SUB">Kurangi TC Manual</option>
                <option value="VERIFY_TOPUP_APPROVE">Verifikasi Top-Up Disetujui</option>
                <option value="VERIFY_TOPUP_REJECT">Verifikasi Top-Up Ditolak</option>
              </select>
            </div>
          </div>

          {/* Audit Logs Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-[#0e1522] text-slate-400 font-bold uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Waktu / Tanggal</th>
                  <th className="py-3 px-4">Admin Pelaksana</th>
                  <th className="py-3 px-4">Jenis Aksi</th>
                  <th className="py-3 px-4">Target Customer</th>
                  <th className="py-3 px-4">Nominal Mutasi</th>
                  <th className="py-3 px-4">Alasan / Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {isLoadingLogs ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-400" />
                      <span>Memuat catatan log audit...</span>
                    </td>
                  </tr>
                ) : filteredAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <FileText className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                      <span className="font-bold text-slate-400">Belum Ada Catatan Audit Trail</span>
                      <p className="text-[11px] text-slate-500 mt-1">Aktivitas admin akan tercatat secara otomatis di sini.</p>
                    </td>
                  </tr>
                ) : (
                  filteredAuditLogs.map((log) => {
                    const isAdd = log.action === 'MANUAL_ADD' || log.action === 'VERIFY_TOPUP_APPROVE';
                    const isReject = log.action === 'VERIFY_TOPUP_REJECT';

                    return (
                      <tr key={log.id} className="hover:bg-[#182234]/60 transition-colors">
                        {/* Waktu */}
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {log.created 
                            ? new Date(log.created).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })
                            : '-'
                          }
                        </td>

                        {/* Admin Eksekutor */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-white">{log.adminName}</span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase">
                              {log.adminRole || 'ADMIN'}
                            </span>
                          </div>
                        </td>

                        {/* Aksi */}
                        <td className="py-3 px-4">
                          {log.action === 'MANUAL_ADD' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 w-fit">
                              <Plus className="w-3 h-3" />
                              <span>Tambah TC Manual</span>
                            </span>
                          ) : log.action === 'MANUAL_SUB' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1 w-fit">
                              <Minus className="w-3 h-3" />
                              <span>Kurangi TC Manual</span>
                            </span>
                          ) : log.action === 'VERIFY_TOPUP_APPROVE' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30 flex items-center gap-1 w-fit">
                              <Check className="w-3 h-3" />
                              <span>Verifikasi Top-Up</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1 w-fit">
                              <X className="w-3 h-3" />
                              <span>Tolak Top-Up</span>
                            </span>
                          )}
                        </td>

                        {/* Target Customer */}
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-100">{log.targetUserName}</div>
                          {log.targetUserEmail && (
                            <div className="text-[10px] text-slate-400 truncate max-w-[150px]">
                              {log.targetUserEmail}
                            </div>
                          )}
                        </td>

                        {/* Nominal */}
                        <td className="py-3 px-4">
                          <span className={`font-mono font-black text-xs ${
                            isReject 
                              ? 'text-slate-400 line-through' 
                              : isAdd 
                                ? 'text-emerald-400' 
                                : 'text-rose-400'
                          }`}>
                            {log.amountFormatted}
                          </span>
                        </td>

                        {/* Catatan / Alasan */}
                        <td className="py-3 px-4">
                          <div className="text-slate-300 text-xs max-w-xs break-words">
                            {log.note || '-'}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🖼️ MODAL VIEW BUKTI TRANSFER */}
      {/* ========================================================================= */}
      {viewProofModal?.isOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121927] border border-slate-700 p-5 rounded-2xl max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-emerald-400" />
                Bukti Transfer #{viewProofModal.tx?.orderId || viewProofModal.tx?.id?.slice(-6)}
              </span>
              <button
                onClick={() => setViewProofModal(null)}
                className="text-slate-400 hover:text-white font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-2 bg-[#0a101b] rounded-xl border border-slate-800 text-center">
              <SafeImage
                src={viewProofModal.proofUrl}
                alt="Bukti Transfer Detail"
                className="max-h-96 w-full object-contain rounded-lg mx-auto"
              />
            </div>

            {viewProofModal.tx && (
              <div className="p-3 bg-[#182234] rounded-xl text-xs space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Pengaju:</span>
                  <span className="font-bold text-white">{viewProofModal.tx.userName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Nominal:</span>
                  <span className="font-mono font-bold text-emerald-400">
                    {viewProofModal.tx.amount.toLocaleString('id-ID')} TC (Rp {viewProofModal.tx.amount.toLocaleString('id-ID')})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Metode:</span>
                  <span className="font-bold text-slate-200">{viewProofModal.tx.paymentMethod || 'QRIS'}</span>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              {viewProofModal.tx?.status === 'PENDING' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const tx = viewProofModal.tx!;
                      setViewProofModal(null);
                      handleApproveTopUp(tx);
                    }}
                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Konfirmasi Masuk</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tx = viewProofModal.tx!;
                      setViewProofModal(null);
                      setRejectModal({ isOpen: true, tx, reason: '' });
                    }}
                    className="flex-1 py-2 bg-rose-950 hover:bg-rose-900 border border-rose-500 text-rose-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>Tolak Top Up</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setViewProofModal(null)}
                className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ❌ MODAL REJECT TOP UP */}
      {/* ========================================================================= */}
      {rejectModal?.isOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121927] border border-slate-700 p-5 rounded-2xl max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-rose-400" />
                Tolak Pengajuan Top Up
              </span>
              <button
                onClick={() => setRejectModal(null)}
                className="text-slate-400 hover:text-white font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Masukkan alasan penolakan top-up untuk <strong>{rejectModal.tx.userName}</strong> ({rejectModal.tx.amount.toLocaleString('id-ID')} TC):
            </p>

            <div className="space-y-2">
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  'Bukti transfer tidak valid / tidak terbaca',
                  'Dana belum masuk ke mutasi rekening',
                  'Nominal transfer tidak sesuai',
                  'Struk palsu / hasil editan'
                ].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRejectModal(prev => prev ? { ...prev, reason: r } : null)}
                    className={`p-2 rounded-lg text-left text-[11px] border transition-all cursor-pointer ${
                      rejectModal.reason === r
                        ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                        : 'bg-[#182234] border-slate-700 text-slate-300 hover:bg-[#202d44]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                value={rejectModal.reason}
                onChange={(e) => setRejectModal(prev => prev ? { ...prev, reason: e.target.value } : null)}
                placeholder="Atau tulis alasan khusus..."
                className="w-full p-2.5 bg-[#182234] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRejectTopUp}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-rose-600/30 cursor-pointer"
              >
                Tolak Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ✏️ MODAL KELOLA SALDO MANUAL */}
      {/* ========================================================================= */}
      {adjustModal?.isOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121927] border border-slate-700 p-5 rounded-2xl max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Edit3 className="w-4 h-4 text-emerald-400" />
                Penyesuaian Saldo Manual TongCoins
              </span>
              <button
                onClick={() => setAdjustModal(null)}
                className="text-slate-400 hover:text-white font-bold text-sm"
              >
                ✕
              </button>
            </div>

            {/* Target User Info */}
            <div className="p-3 bg-[#182234] rounded-xl border border-slate-700 flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-400 block text-[10px]">Target Customer</span>
                <span className="font-bold text-white text-sm">{adjustModal.user.name || adjustModal.user.username}</span>
                <span className="text-[10px] text-slate-400 block">{adjustModal.user.email || adjustModal.user.phone}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 block text-[10px]">Saldo Saat Ini</span>
                <span className="font-mono font-black text-emerald-400 text-base">
                  {(adjustModal.user.tc_balance || 0).toLocaleString('id-ID')} TC
                </span>
              </div>
            </div>

            {/* Mode Tambah / Kurang */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Pilih Aksi Penyesuaian</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustModal(prev => prev ? { ...prev, mode: 'ADD' } : null)}
                  className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                    adjustModal.mode === 'ADD'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-[#182234] border-slate-700 text-slate-400 hover:bg-[#202d44]'
                  }`}
                >
                  <Plus className="w-4 h-4 text-emerald-400" />
                  <span>Tambah Saldo (+)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAdjustModal(prev => prev ? { ...prev, mode: 'SUB' } : null)}
                  className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                    adjustModal.mode === 'SUB'
                      ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                      : 'bg-[#182234] border-slate-700 text-slate-400 hover:bg-[#202d44]'
                  }`}
                >
                  <Minus className="w-4 h-4 text-rose-400" />
                  <span>Kurangi Saldo (-)</span>
                </button>
              </div>
            </div>

            {/* Nominal Input */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Nominal TC / Rupiah (1 TC = 1 Rp)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>
                <input
                  type="text"
                  required
                  value={adjustModal.amount}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, '');
                    const num = parseInt(val, 10);
                    setAdjustModal(prev => prev ? { ...prev, amount: isNaN(num) ? '' : num.toLocaleString('id-ID') } : null);
                  }}
                  placeholder="Contoh: 50.000"
                  className="w-full pl-9 pr-14 py-2.5 bg-[#182234] border border-slate-700 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-emerald-400"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-emerald-400 font-bold">TC</span>
              </div>
            </div>

            {/* Reason Category Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Kategori / Alasan Penyesuaian</label>
              <select
                value={adjustModal.reasonCategory}
                onChange={(e) => setAdjustModal(prev => prev ? { ...prev, reasonCategory: e.target.value } : null)}
                className="w-full px-3 py-2 bg-[#182234] border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-400 font-medium"
              >
                <option value="Bonus Event">Bonus Event / Promo Spesial</option>
                <option value="Kompensasi Layanan">Kompensasi Layanan / Gangguan</option>
                <option value="Penyesuaian Sistem">Penyesuaian Sistem / Selisih Mutasi</option>
                <option value="Hadiah Turnamen / Giveaway">Hadiah Turnamen / Giveaway</option>
                <option value="Koreksi Transaksi">Koreksi Transaksi</option>
                <option value="Lainnya">Lainnya (Ketik Manual)</option>
              </select>

              {adjustModal.reasonCategory === 'Lainnya' && (
                <input
                  type="text"
                  value={adjustModal.customReason}
                  onChange={(e) => setAdjustModal(prev => prev ? { ...prev, customReason: e.target.value } : null)}
                  placeholder="Tuliskan catatan alasan penyesuaian..."
                  className="w-full mt-2 px-3 py-2 bg-[#182234] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                />
              )}
            </div>

            {/* Preview Saldo Akhir */}
            {(() => {
              const rawAmt = parseInt(adjustModal.amount.replace(/[^0-9]/g, ''), 10) || 0;
              const cur = Number(adjustModal.user.tc_balance || 0);
              const delta = adjustModal.mode === 'ADD' ? rawAmt : -rawAmt;
              const finalVal = Math.max(0, cur + delta);
              return (
                <div className="p-3 bg-[#0e1522] rounded-xl border border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Estimasi Saldo Akhir:</span>
                  <span className="font-mono font-black text-emerald-400 text-sm">
                    {finalVal.toLocaleString('id-ID')} TC
                  </span>
                </div>
              );
            })()}

            {/* Modal Actions */}
            <div className="flex gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setAdjustModal(null)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={adjustModal.isSubmitting || !adjustModal.amount}
                onClick={handleSaveManualAdjustment}
                className="flex-1 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-xl text-xs shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {adjustModal.isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Simpan Penyesuaian</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminTongCoinsPanel;
