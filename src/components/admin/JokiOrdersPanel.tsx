import React, { useState, useEffect, useMemo } from 'react';
import { 
  Gamepad2, 
  Search, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  RefreshCw, 
  Copy, 
  Filter, 
  X, 
  AlertCircle,
  Phone,
  User,
  DollarSign,
  CreditCard,
  FileText,
  Calendar,
  Eye,
  EyeOff,
  Download,
  MessageSquare,
  ShieldCheck,
  Check,
  Zap,
  KeyRound
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  doc, 
  setDoc, 
  deleteDoc, 
  updateDoc,
  serverTimestamp,
  getDoc,
  where,
  getDocs,
  limit
} from 'firebase/firestore';
import { GameOrder, OrderStatus } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { executeCancelOrderWithAutoRefund, isJunkBotOrder, purgeAllBotAndDummyOrders } from '../../lib/orderRefund';

interface JokiOrdersPanelProps {
  onOpenChatWithOrder?: (orderId: string, customerName?: string, customerPhone?: string) => void;
}

export const JokiOrdersPanel: React.FC<JokiOrdersPanelProps> = ({ onOpenChatWithOrder }) => {
  const [orders, setOrders] = useState<GameOrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'Semua' | 'Booking' | 'Proses' | 'Selesai' | 'Cancel'>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // Visible passwords map
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Proof modal
  const [viewingProof, setViewingProof] = useState<{ isOpen: boolean; url: string; order?: GameOrder } | null>(null);

  // Realtime listener for orders filtered strictly for Joki / Leveling / Push Rank
  useEffect(() => {
    setIsLoading(true);
    const q = query(collection(db, 'orders'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allOrders: GameOrder[] = [];
      snapshot.forEach(docSnap => {
        const d = docSnap.data();
        const id = docSnap.id;

        // Skip bot / dummy / zero orders
        if (isJunkBotOrder({ ...d, id, docUniqueId: id })) {
          return;
        }

        // Cek kategori apakah Joki / Joko / Leveling
        const categoryStr = (d.category || d.service_type || d.game_name || d.game || '').toLowerCase();
        const pkgStr = (d.package_name || d.item_name || d.title || '').toLowerCase();
        
        // Filter strictly for Joki (exclude gift & topup_tc)
        const isTopUpTc = categoryStr.includes('topup_tc') || categoryStr.includes('tongcoin');
        const isPureGift = (categoryStr.includes('gift') || pkgStr.includes('gift')) && !categoryStr.includes('joki') && !categoryStr.includes('joko');

        if (isTopUpTc || isPureGift) {
          return; // Skip non-joki
        }

        allOrders.push({
          id: id,
          orderId: d.orderId || id,
          customer_id: d.customer_id || '',
          customer_name: d.customer_name || d.name || 'Customer',
          customer_phone: d.customer_phone || d.whatsapp || d.phone || '-',
          customer_email: d.customer_email || d.email || '',
          game_name: d.game_name || d.game || 'Roblox',
          package_name: d.package_name || d.item_name || d.title || 'Paket Joki',
          price: Number(d.price || d.totalPrice || d.total_price || 0),
          status: d.status || d.orderStatus || 'BOOKING',
          orderStatus: d.orderStatus || d.status || 'BOOKING',
          game_username: d.game_username || d.robloxUsername || d.game_user_id || d.roblox_username || d.gameUsername || '-',
          robloxUsername: d.robloxUsername || d.game_username || d.game_user_id || d.roblox_username || '-',
          game_user_id: d.game_user_id || d.roblox_username || d.gameUsername || d.username_roblox || '-',
          game_password: d.game_password || d.gamePassword || d.roblox_password || '-',
          initial_money: d.initial_money || d.initialGameMoney || d.initialMoney || '-',
          notes: d.notes || d.orderNote || d.workerNotes || '',
          payment_method: d.payment_method || d.paymentMethod || 'QRIS',
          payment_proof: d.payment_proof || d.paymentProof || '',
          created: d.created || d.created_at || d.createdAt || new Date().toISOString(),
          created_at: d.created_at || d.created || new Date().toISOString(),
          updated: d.updated || d.updatedAt || new Date().toISOString()
        } as GameOrder);
      });

      // Sort descending by creation date
      allOrders.sort((a, b) => {
        const timeA = new Date(a.created || a.created_at || 0).getTime() || 0;
        const timeB = new Date(b.created || b.created_at || 0).getTime() || 0;
        return timeB - timeA;
      });

      setOrders(allOrders);
      setIsLoading(false);
    }, (err) => {
      console.warn("Joki orders listener warning:", err);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Map status helper
  const normalizeStatus = (statusStr: string): 'Booking' | 'Proses' | 'Selesai' | 'Cancel' => {
    const s = (statusStr || '').toUpperCase();
    if (s === 'SELESAI') return 'Selesai';
    if (s === 'BATAL' || s === 'CANCEL' || s === 'BATAL_TOLAK') return 'Cancel';
    if (s === 'PROSES' || s === 'PROSES_WORKER' || s === 'ANTRIAN_LOGIN' || s === 'DIORDER') return 'Proses';
    return 'Booking';
  };

  // Status Tab Counts
  const tabCounts = useMemo(() => {
    const counts = { Semua: orders.length, Booking: 0, Proses: 0, Selesai: 0, Cancel: 0 };
    orders.forEach(o => {
      const st = normalizeStatus(o.status);
      counts[st]++;
    });
    return counts;
  }, [orders]);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const st = normalizeStatus(o.status);
      if (activeTab !== 'Semua' && st !== activeTab) {
        return false;
      }

      if (dateFilter) {
        const oDate = new Date(o.created || o.created_at || '').toISOString().split('T')[0];
        if (oDate !== dateFilter) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchId = (o.id || '').toLowerCase().includes(q) || (o.orderId || '').toLowerCase().includes(q);
        const matchCust = (o.customer_name || '').toLowerCase().includes(q);
        const matchPhone = (o.customer_phone || '').toLowerCase().includes(q);
        const matchRoblox = (o.game_user_id || '').toLowerCase().includes(q);
        const matchPkg = (o.package_name || '').toLowerCase().includes(q) || (o.game_name || '').toLowerCase().includes(q);
        if (!matchId && !matchCust && !matchPhone && !matchRoblox && !matchPkg) return false;
      }

      return true;
    });
  }, [orders, activeTab, dateFilter, searchQuery]);

  // Update Status in Firestore with Auto-Refund on Cancel
  const handleUpdateStatus = async (orderId: string, newStatus: string) => {
    try {
      const nowIso = new Date().toISOString();
      const ordSnap = await getDoc(doc(db, 'orders', orderId));
      const ordData = ordSnap.exists() ? ordSnap.data() : {};
      const price = Number(ordData.price || ordData.totalPrice || 0);

      if (newStatus === 'Cancel') {
        const confirmMsg = `Batalkan pesanan #${ordData.orderId || orderId} dan kembalikan dana sebesar Rp ${price.toLocaleString('id-ID')} ke saldo TongCoins customer?`;
        if (!window.confirm(confirmMsg)) {
          return;
        }

        const res = await executeCancelOrderWithAutoRefund({
          ...ordData,
          id: orderId,
          docUniqueId: orderId,
          orderId: ordData.orderId || orderId,
          price
        });
        alert(res.message);
        return;
      }

      let firestoreStatus: OrderStatus = 'BOOKING';
      if (newStatus === 'Selesai') firestoreStatus = 'SELESAI';
      else if (newStatus === 'Proses') firestoreStatus = 'PROSES_WORKER';
      else firestoreStatus = 'BOOKING';

      // Update doc
      const updatePayload: any = {
        status: firestoreStatus,
        orderStatus: firestoreStatus,
        updated: nowIso
      };

      await setDoc(doc(db, 'orders', orderId), updatePayload, { merge: true });
    } catch (err: any) {
      console.error("Failed to update status:", err);
      alert("Gagal memperbarui status order: " + (err?.message || 'Terjadi kesalahan'));
    }
  };

  const handleCleanupBotData = async () => {
    if (!window.confirm("Bersihkan seluruh orderan bot sampah (Rp 0 / dummy) dari database?")) return;
    try {
      const { deletedCount } = await purgeAllBotAndDummyOrders();
      if (deletedCount > 0) {
        alert(`Berhasil menghapus ${deletedCount} orderan bot / dummy dari database!`);
      } else {
        alert("Database sudah bersih dari orderan bot!");
      }
    } catch (e: any) {
      alert("Gagal membersihkan data bot: " + (e?.message || ''));
    }
  };

  // Toggle Password Visibility
  const togglePassword = (orderId: string) => {
    setVisiblePasswords(prev => ({
      ...prev,
      [orderId]: !prev[orderId]
    }));
  };

  // Copy helper
  const handleCopy = (text: string, id: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Export CSV Helper
  const handleExportCSV = () => {
    if (filteredOrders.length === 0) {
      alert("Tidak ada data untuk diekspor.");
      return;
    }

    const headers = ["ID Order", "Waktu", "Customer", "No WA", "Roblox Username", "Game & Paket", "Harga", "Metode Bayar", "Status"];
    const rows = filteredOrders.map(o => [
      `"${o.id}"`,
      `"${new Date(o.created || o.created_at || '').toLocaleString('id-ID')}"`,
      `"${(o.customer_name || '').replace(/"/g, '""')}"`,
      `"${o.customer_phone || '-'}"`,
      `"${(o.game_user_id || '').replace(/"/g, '""')}"`,
      `"${(o.game_name + ' - ' + o.package_name).replace(/"/g, '""')}"`,
      `"${o.price}"`,
      `"${o.payment_method || 'QRIS'}"`,
      `"${normalizeStatus(o.status)}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `pesanan_joki_${activeTab.toLowerCase()}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5 pb-12">
      {/* 🧭 HEADER & STATUS TABS */}
      <div className="bg-[#121927] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2.5">
              <Gamepad2 className="w-5 h-5 text-emerald-400" />
              <span>Panel Khusus Orderan Joki & Leveling</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Kelola seluruh pesanan push rank, leveling, dan quest game Roblox secara terpisah dan realtime.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCleanupBotData}
              title="Hapus orderan bot / dummy / Rp 0 dari database"
              className="px-3 py-1.5 bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all self-start sm:self-auto cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-rose-400" />
              <span>Bersihkan Bot / Rp 0</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-1.5 bg-[#182234] hover:bg-[#223048] border border-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all self-start sm:self-auto cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* 5 Status Tabs (Semua, Booking, Proses, Selesai, Cancel) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { key: 'Semua', count: tabCounts.Semua, color: 'text-slate-200' },
            { key: 'Booking', count: tabCounts.Booking, color: 'text-amber-400' },
            { key: 'Proses', count: tabCounts.Proses, color: 'text-blue-400' },
            { key: 'Selesai', count: tabCounts.Selesai, color: 'text-emerald-400' },
            { key: 'Cancel', count: tabCounts.Cancel, color: 'text-rose-400' }
          ].map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-[#182234] text-slate-400 border border-slate-700/80 hover:text-slate-200'
              }`}
            >
              <span>{tab.key}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Date Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ID Order, Nama Customer, WA, Akun Roblox, atau Paket Joki..."
              className="w-full pl-9 pr-4 py-2 bg-[#182234] border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 bg-[#182234] border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs text-rose-400 hover:underline font-bold px-1"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 📋 TABLE JOKI ORDERS */}
      <div className="bg-[#121927] border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-[#0e1522] text-slate-400 font-bold uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">ID & Waktu</th>
                <th className="py-3 px-4">Customer & WA</th>
                <th className="py-3 px-4">Akun Target (Roblox)</th>
                <th className="py-3 px-4">Layanan & Paket</th>
                <th className="py-3 px-4">Harga & Bayar</th>
                <th className="py-3 px-4">Status Pengerjaan</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-400" />
                    <span>Memuat pesanan joki...</span>
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-500">
                    <Gamepad2 className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                    <span className="font-bold text-slate-400">Tidak Ada Orderan Joki Ditemukan</span>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => {
                  const currentSt = normalizeStatus(ord.status);
                  const isPassVisible = !!visiblePasswords[ord.id];

                  return (
                    <tr key={ord.id} className="hover:bg-[#182234]/60 transition-colors">
                      {/* ID & Waktu */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1">
                          <span className="font-mono font-bold text-white">#{ord.id.slice(-6)}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(ord.id, ord.id)}
                            className="text-slate-400 hover:text-emerald-400 p-0.5 cursor-pointer"
                            title="Salin ID Order"
                          >
                            {copiedId === ord.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(ord.created || ord.created_at || '').toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>
                      </td>

                      {/* Customer & WA */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-100">{ord.customer_name || 'Customer'}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-emerald-400" />
                          <span>{ord.customer_phone || '-'}</span>
                          {ord.customer_phone && ord.customer_phone !== '-' && (
                            <a
                              href={`https://wa.me/${ord.customer_phone.replace(/[^0-9]/g, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-400 hover:underline font-bold ml-1"
                            >
                              WA ↗
                            </a>
                          )}
                        </div>
                      </td>

                      {/* Akun Target (Roblox) */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-400 font-medium">User:</span>
                            <span className="font-mono font-bold text-emerald-300">{ord.game_user_id || '-'}</span>
                            {ord.game_user_id && (
                              <button
                                type="button"
                                onClick={() => handleCopy(ord.game_user_id || '', `${ord.id}-user`)}
                                className="text-slate-400 hover:text-emerald-400"
                              >
                                {copiedId === `${ord.id}-user` ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                              </button>
                            )}
                          </div>

                          {ord.game_password && ord.game_password !== '-' && (
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-slate-400 font-medium">Pass:</span>
                              <span className="font-mono text-slate-200 text-xs">
                                {isPassVisible ? ord.game_password : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => togglePassword(ord.id)}
                                className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                                title={isPassVisible ? "Sembunyikan" : "Lihat Password"}
                              >
                                {isPassVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3 text-emerald-400" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopy(ord.game_password || '', `${ord.id}-pass`)}
                                className="text-slate-400 hover:text-emerald-400"
                              >
                                {copiedId === `${ord.id}-pass` ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                              </button>
                            </div>
                          )}

                          {ord.initial_money && ord.initial_money !== '-' && (
                            <div className="text-[10px] text-slate-400">
                              Uang Awal: <span className="text-slate-300 font-mono">{ord.initial_money}</span>
                            </div>
                          )}

                          {ord.notes && (
                            <div className="text-[10px] text-amber-300/90 italic bg-amber-950/30 px-1.5 py-0.5 rounded border border-amber-500/20 max-w-xs">
                              Note: {ord.notes}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Layanan & Paket */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#00E676]">{ord.game_name}</div>
                        <div className="text-slate-200 text-xs">{ord.package_name}</div>
                      </td>

                      {/* Harga & Bayar */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-black text-white text-xs">
                          Rp {(ord.price || 0).toLocaleString('id-ID')}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold text-[9px]">
                            {ord.payment_method || 'QRIS'}
                          </span>
                          {ord.payment_proof && (
                            <button
                              type="button"
                              onClick={() => setViewingProof({ isOpen: true, url: ord.payment_proof || '', order: ord })}
                              className="text-emerald-400 hover:underline text-[9px] font-bold cursor-pointer"
                            >
                              [Bukti]
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Status Dropdown */}
                      <td className="py-3.5 px-4">
                        <select
                          value={currentSt}
                          onChange={(e) => handleUpdateStatus(ord.id, e.target.value)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border focus:outline-none cursor-pointer transition-all ${
                            currentSt === 'Selesai'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : currentSt === 'Proses'
                              ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                              : currentSt === 'Cancel'
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                              : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          }`}
                        >
                          <option value="Booking" className="bg-[#121927] text-amber-300">Booking</option>
                          <option value="Proses" className="bg-[#121927] text-blue-300">Proses</option>
                          <option value="Selesai" className="bg-[#121927] text-emerald-300">Selesai</option>
                          <option value="Cancel" className="bg-[#121927] text-rose-300">Cancel (Refund TC)</option>
                        </select>
                      </td>

                      {/* Aksi Chat & Bukti */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {onOpenChatWithOrder && (
                            <button
                              type="button"
                              onClick={() => onOpenChatWithOrder(ord.id, ord.customer_name, ord.customer_phone)}
                              className="p-1.5 rounded-lg bg-[#182234] hover:bg-emerald-500 hover:text-[#0a101b] text-emerald-400 border border-slate-700 transition-all cursor-pointer"
                              title="Buka Chat dengan Customer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          )}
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

      {/* 🖼️ MODAL PROOF PREVIEW */}
      {viewingProof?.isOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121927] border border-slate-700 p-5 rounded-2xl max-w-md w-full shadow-2xl space-y-3 text-center">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-left">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                Bukti Transfer #{viewingProof.order?.id?.slice(-6)}
              </span>
              <button
                onClick={() => setViewingProof(null)}
                className="text-slate-400 hover:text-white font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <SafeImage
              src={viewingProof.url}
              alt="Bukti Transfer"
              className="max-h-96 w-full object-contain rounded-xl bg-black/50 border border-slate-800 mx-auto"
            />

            <button
              type="button"
              onClick={() => setViewingProof(null)}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default JokiOrdersPanel;
