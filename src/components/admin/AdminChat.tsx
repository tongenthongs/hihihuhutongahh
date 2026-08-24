import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, CheckCheck, RefreshCw, ShoppingCart, Plus, 
  Eye, EyeOff, Paperclip, Send, Zap, Trash2, ShieldAlert,
  AlertCircle, AlertTriangle, Check, X, User, Phone, Tag, Clock, ChevronRight, FileText
} from 'lucide-react';
import { GameOrder, ChatMessage, UserRole, OrderStatus } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { ChatMessageRenderer } from '../common/ChatMessageRenderer';
import { ROBLOX_JOKI_RULES } from '../../utils/rulesConstants';
import { sendExpiredWarningMessage, buildExpiredWarningText } from '../../lib/giftExpirationService';

export interface AdminChatProps {
  currentUser?: any;
  orders: GameOrder[];
  uniqueChats: any[];
  chatMessagesIndex: Record<string, string[]>;
  selectedOrderId: string | null;
  setSelectedOrderId: (id: string | null) => void;
  activeOrder: GameOrder | null;
  activeMessages: any[];
  onSendMessage: (text: string, mediaFile?: File | null) => Promise<void>;
  onStatusChange: (orderId: string, status: string) => void;
  onDeleteChat: (chatId: string) => void;
  onMarkAllRead: () => Promise<void>;
  onPurgeEmptyChats: () => Promise<void>;
  onRequestReview?: () => void;
  quickReplies?: Array<{ id: string; shortcut: string; title: string; message: string }>;
  users?: any[];
  items?: any[];
  onOpenOrderModal?: (order: Partial<GameOrder>) => void;
}

// 🗓️ HELPER FORMAT PEMBATAS TANGGAL CHAT (DATE DIVIDER)
export const formatChatDividerDate = (timestamp: any): string => {
  if (!timestamp) return 'Hari ini';
  let date: Date;
  if (timestamp instanceof Date) {
    date = timestamp;
  } else if (typeof timestamp === 'number') {
    date = new Date(timestamp);
  } else if (timestamp?.toDate && typeof timestamp.toDate === 'function') {
    date = timestamp.toDate();
  } else if (timestamp?.seconds) {
    date = new Date(timestamp.seconds * 1000);
  } else if (typeof timestamp === 'string') {
    date = new Date(timestamp);
  } else {
    date = new Date();
  }
  if (isNaN(date.getTime())) return 'Hari ini';

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Hari ini';
  if (date.toDateString() === yesterday.toDateString()) return 'Kemarin';
  
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

export const AdminChat: React.FC<AdminChatProps> = ({
  currentUser,
  orders,
  uniqueChats,
  chatMessagesIndex,
  selectedOrderId,
  setSelectedOrderId,
  activeOrder,
  activeMessages,
  onSendMessage,
  onStatusChange,
  onDeleteChat,
  onMarkAllRead,
  onPurgeEmptyChats,
  onRequestReview,
  quickReplies = [],
  users = [],
  items = [],
  onOpenOrderModal
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');
  const [messageInput, setMessageInput] = useState('');
  const [showRightSidebar, setShowRightSidebar] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isMarkingRead, setIsMarkingRead] = useState(false);
  const [isPurging, setIsPurging] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<File | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [expandedMediaUrl, setExpandedMediaUrl] = useState<string | null>(null);
  const [warningFeedback, setWarningFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Auto-dismiss warning feedback banner after 4 seconds
  useEffect(() => {
    if (!warningFeedback) return;
    const timer = setTimeout(() => setWarningFeedback(null), 4000);
    return () => clearTimeout(timer);
  }, [warningFeedback]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const processedRef = useRef(false);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages]);

  // 🎯 Auto-open room based on URL search query or sessionStorage target (Protected against infinite loops)
  const lastOpenedTargetRef = useRef<string | null>(null);

  useEffect(() => {
    if (!uniqueChats || uniqueChats.length === 0) return;

    const params = new URLSearchParams(window.location.search);
    const targetRoom = params.get('room') || sessionStorage.getItem('active_chat_target');

    if (targetRoom && lastOpenedTargetRef.current !== targetRoom) {
      lastOpenedTargetRef.current = targetRoom;
      const matchedRoom = uniqueChats.find((r: any) => 
        r.id === targetRoom || 
        r.room_id === targetRoom || 
        r.order_id === targetRoom ||
        r.customer_id === targetRoom ||
        `room_${r.customer_id}` === targetRoom ||
        r.customer_phone === targetRoom || 
        (r.customer_name && r.customer_name.toLowerCase() === targetRoom.toLowerCase()) ||
        (r.customerName && r.customerName.toLowerCase() === targetRoom.toLowerCase()) ||
        (r.name && r.name.toLowerCase() === targetRoom.toLowerCase()) ||
        (r.roblox_username && r.roblox_username.toLowerCase() === targetRoom.toLowerCase()) ||
        (r.robloxUsername && r.robloxUsername.toLowerCase() === targetRoom.toLowerCase())
      );

      if (matchedRoom) {
        setSelectedOrderId(matchedRoom.id || matchedRoom.room_id || matchedRoom.order_id);
      } else if (orders && orders.length > 0) {
        // Fallback: check orders
        const matchedOrder = orders.find((o: any) =>
          o.id === targetRoom ||
          o.order_id === targetRoom ||
          o.customer_id === targetRoom ||
          `room_${o.customer_id}` === targetRoom ||
          o.customer_phone === targetRoom ||
          (o.customer_name && o.customer_name.toLowerCase() === targetRoom.toLowerCase()) ||
          (o.customerName && o.customerName.toLowerCase() === targetRoom.toLowerCase()) ||
          (o.game_username && o.game_username.toLowerCase() === targetRoom.toLowerCase()) ||
          (o.robloxUsername && o.robloxUsername.toLowerCase() === targetRoom.toLowerCase())
        );
        if (matchedOrder) {
          const roomId = matchedOrder.id?.startsWith?.('room_') ? matchedOrder.id : (matchedOrder.customer_id ? `room_${matchedOrder.customer_id}` : `room_${matchedOrder.id}`);
          setSelectedOrderId(roomId);
        }
      }
      
      // Bersihkan query URL tanpa merefresh halaman agar tidak mengunci navigasi
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) {}
      sessionStorage.removeItem('active_chat_target');
    }
  }, [uniqueChats]);

  // Handle file select
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedMedia(file);
      setMediaPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleClearMedia = () => {
    setSelectedMedia(null);
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Handle Submit Message (Direct Value from Ref to prevent 1-step delay and double send)
  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const directText = (chatInputRef.current ? chatInputRef.current.value : messageInput).trim();
    if ((!directText && !selectedMedia) || isSending) return;

    // Reset input directly on DOM and state
    if (chatInputRef.current) chatInputRef.current.value = '';
    setMessageInput('');
    const mediaToSend = selectedMedia;
    handleClearMedia();

    setIsSending(true);
    // Execute write immediately
    onSendMessage(directText, mediaToSend)
      .catch((err) => {
        console.error('Error sending message:', err);
      })
      .finally(() => {
        setIsSending(false);
      });
  };

  // Filtered chats
  const filteredRooms = useMemo(() => {
    let list = uniqueChats || [];
    if (filterTab === 'unread') {
      list = list.filter(r => (r.unreadCount > 0) || (r.is_read_admin === false && r.last_sender_role === 'CUSTOMER'));
    }
    if (searchInput.trim()) {
      const q = searchInput.toLowerCase();
      list = list.filter(r => {
        const name = (r.customerName || r.customer_name || r.name || '').toLowerCase();
        const msg = (r.lastMessage || r.last_message || '').toLowerCase();
        const id = (r.id || '').toLowerCase();
        return name.includes(q) || msg.includes(q) || id.includes(q);
      });
    }
    return list;
  }, [uniqueChats, filterTab, searchInput]);

  // Active room details
  const activeCustomerName = activeOrder?.customer_name || activeOrder?.customerName || 'Customer';
  const activeRobloxUser = activeOrder?.game_username || (activeOrder as any)?.robloxUsername || '';

  return (
    <div className="flex h-full w-full bg-slate-950 text-slate-100 overflow-hidden font-sans select-none">
      
      {/* ======================================================== */}
      {/* 🚀 PANE 1: CHAT LIST (Kiri) - OMNICHANNEL LIST */}
      {/* ======================================================== */}
      <div className="w-80 bg-[#111b21] border-r border-slate-800 flex flex-col shrink-0">
        
        {/* Header Branding */}
        <div className="p-4 bg-[#202c33] border-b border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-[#00E676] font-black text-sm shadow-md">
                ES
              </div>
              <div>
                <h2 className="text-slate-100 font-black text-sm tracking-wide">Entong Store Chat</h2>
                <p className="text-[10px] text-emerald-400 font-semibold">Realtime Omnichannel Engine</p>
              </div>
            </div>
            <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-[#00E676] text-[10px] font-bold rounded-full">
              Live
            </span>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <input 
              type="text" 
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari chat atau customer..." 
              className="w-full bg-[#111b21] border border-slate-700 text-slate-200 placeholder:text-slate-500 text-xs pl-8 pr-3 py-2 rounded-xl focus:outline-none focus:border-[#00E676]"
            />
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
            {searchInput && (
              <button onClick={() => setSearchInput('')} className="absolute right-2.5 top-2 text-slate-400 hover:text-white text-xs">✕</button>
            )}
          </div>

          {/* Quick Filter Tabs: Semua vs Belum Dibaca */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#111b21] rounded-xl border border-slate-700/60 text-xs font-bold">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`py-1.5 px-2 rounded-lg transition-all text-center ${
                filterTab === 'all'
                  ? 'bg-[#00E676] text-[#111b21] font-extrabold shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Semua ({uniqueChats.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('unread')}
              className={`py-1.5 px-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                filterTab === 'unread'
                  ? 'bg-rose-500 text-white font-extrabold shadow'
                  : 'text-slate-400 hover:text-rose-400'
              }`}
            >
              <span>Belum Dibaca</span>
              {uniqueChats.filter(c => c.unreadCount > 0).length > 0 && (
                <span className="px-1.5 py-0.2 bg-white text-rose-600 font-extrabold text-[10px] rounded-full">
                  {uniqueChats.filter(c => c.unreadCount > 0).length}
                </span>
              )}
            </button>
          </div>

          {/* Action Row: Tandai Dibaca & Bersihkan */}
          <div className="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={async () => {
                setIsMarkingRead(true);
                await onMarkAllRead();
                setIsMarkingRead(false);
              }}
              disabled={isMarkingRead}
              className="flex-1 py-1.5 px-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95"
            >
              {isMarkingRead ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />}
              <span>Tandai Dibaca</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                if (confirm("Bersihkan room chat kosong tanpa riwayat pesan?")) {
                  setIsPurging(true);
                  await onPurgeEmptyChats();
                  setIsPurging(false);
                }
              }}
              disabled={isPurging}
              className="py-1.5 px-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 shrink-0"
              title="Bersihkan Room Kosong"
            >
              {isPurging ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <span>🧹 Bersihkan</span>}
            </button>
          </div>
        </div>

        {/* Conversation List Items */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
          {filteredRooms.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {filterTab === 'unread' ? 'Semua pesan sudah dibaca Admin ✨' : 'Belum ada percakapan.'}
            </div>
          ) : (
            filteredRooms.map((room, idx) => {
              const isSelected = room.id === selectedOrderId || (activeOrder && activeOrder.id === room.id);
              const roomName = room.customerName || room.customer_name || room.name || 'Customer';
              const lastMsg = room.lastMessage || room.last_message || 'Tidak ada pesan terbaru';
              const unread = room.unreadCount || (room.is_read_admin === false ? 1 : 0);

              return (
                <div
                  key={room.id ? `room-${room.id}-${idx}` : `r-${idx}`}
                  onClick={() => setSelectedOrderId(room.id)}
                  className={`p-3.5 cursor-pointer transition-all flex items-center gap-3 relative border-l-4 ${
                    isSelected
                      ? 'bg-[#202c33] border-[#00E676]'
                      : unread > 0
                      ? 'bg-emerald-950/20 border-emerald-500 hover:bg-emerald-900/30'
                      : 'border-transparent hover:bg-[#202c33]/50'
                  }`}
                >
                  {/* Avatar Initial */}
                  <div className="w-10 h-10 rounded-full bg-[#005C4B] text-white font-bold flex items-center justify-center shrink-0 relative">
                    {roomName[0]?.toUpperCase() || 'C'}
                    {unread > 0 && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-[#111b21]" />
                    )}
                  </div>

                  {/* Room Metadata */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <h4 className="text-xs font-bold text-slate-100 truncate">{roomName}</h4>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {room.updatedAt ? new Date(room.updatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-400 truncate leading-snug">
                      {lastMsg}
                    </p>

                    {room.tag && (
                      <span className="inline-block mt-1 text-[9px] px-1.5 py-0.5 rounded bg-[#111b21] text-emerald-400 font-mono border border-slate-700">
                        {room.tag}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* 🚀 PANE 2: MAIN CHAT AREA (Tengah) - OMNICHANNEL FEED */}
      {/* ======================================================== */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#0b141a] relative">
        {selectedOrderId || activeOrder ? (
          <>
            {/* Top Navigation Header */}
            <div className="h-16 bg-[#202c33] border-b border-slate-800 px-6 flex items-center justify-between shadow-sm z-10">
              <div className="flex items-center gap-3">
                {/* Tombol Back / Tutup Chat */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrderId(null);
                    processedRef.current = false;
                    try {
                      window.history.replaceState({}, document.title, window.location.pathname);
                    } catch (e) {}
                  }}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  title="Kembali / Tutup Chat"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                </button>

                <div className="w-10 h-10 rounded-full bg-[#005C4B] text-white font-bold flex items-center justify-center shrink-0 shadow">
                  {activeCustomerName[0]?.toUpperCase() || 'C'}
                </div>
                <div>
                  <h3 className="text-slate-100 font-bold text-sm flex items-center gap-2">
                    {activeCustomerName}
                    {activeRobloxUser && (
                      <span className="text-[#00E676] font-mono text-xs">@{activeRobloxUser}</span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                    <span className="text-emerald-400">Order Joko #{activeOrder?.id?.slice(-6) || 'ROOM'}</span>
                    <span className="opacity-50">•</span>
                    <span>{activeOrder?.game_name || 'Roblox'} ({activeOrder?.package_name || 'Paket Joko'})</span>
                  </p>
                </div>
              </div>

              {/* Header Action Buttons */}
              <div className="flex items-center gap-2">
                {activeOrder && (
                  <select
                    value={activeOrder.status || 'BOOKING'}
                    onChange={(e) => onStatusChange(activeOrder.id, e.target.value)}
                    className="border border-slate-700 text-xs rounded-xl px-3 py-1.5 font-bold cursor-pointer bg-[#111b21] text-emerald-400 focus:outline-none"
                  >
                    <option value="BOOKING">⏳ BOOKING</option>
                    <option value="ANTRIAN_LOGIN">🕒 ANTRIAN LOGIN</option>
                    <option value="PROSES_WORKER">⚡ PROSES WORKER</option>
                    <option value="SELESAI">✓ SELESAI</option>
                    <option value="BATAL">✕ BATAL</option>
                  </select>
                )}

                {(() => {
                  if (!activeOrder) return null;
                  const rawCat = ((activeOrder as any).category || (activeOrder as any).service_type || '').toLowerCase();
                  const isJoki = rawCat.includes('joki') || rawCat.includes('joko') || rawCat.includes('leveling');
                  const rawStatus = (activeOrder.status || '').toUpperCase();
                  const isFinished = rawStatus === 'SELESAI' || rawStatus === 'BATAL' || rawStatus === 'CANCEL';
                  if (isJoki || isFinished) return null;

                  const handleSendWarning = async () => {
                    try {
                      const res = await sendExpiredWarningMessage(activeOrder, false, uniqueChats);
                      if (res.success) {
                        setWarningFeedback({
                          type: 'success',
                          message: '🚨 Pesan Peringatan Terakhir berhasil dikirim ke chat customer!'
                        });
                      } else {
                        // Fallback to onSendMessage
                        const { text } = buildExpiredWarningText(activeOrder);
                        await onSendMessage(text);
                        setWarningFeedback({
                          type: 'success',
                          message: '🚨 Pesan Peringatan Terakhir berhasil dikirim ke chat customer!'
                        });
                      }
                    } catch (err: any) {
                      console.error("Gagal mengirim peringatan terakhir:", err);
                      setWarningFeedback({
                        type: 'error',
                        message: `⚠️ Gagal mengirim peringatan: ${err?.message || 'Silakan coba lagi.'}`
                      });
                    }
                  };

                  return (
                    <button
                      type="button"
                      onClick={handleSendWarning}
                      className="px-3 py-1.5 bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-rose-500/20 hover:from-amber-500/30 hover:via-orange-500/30 hover:to-rose-500/30 text-amber-300 hover:text-white rounded-xl border border-amber-500/50 transition-colors text-xs font-bold flex items-center gap-1.5 shadow active:scale-95 cursor-pointer"
                      title="Kirim Peringatan Terakhir Langsung ke Chat"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-pulse" />
                      <span>⚠️ Peringatan Terakhir</span>
                    </button>
                  );
                })()}

                {onRequestReview && (
                  <button
                    type="button"
                    onClick={onRequestReview}
                    className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30 transition-colors text-xs font-bold flex items-center gap-1.5 shadow"
                    title="Minta Ulasan"
                  >
                    ⭐ Minta Ulasan
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onDeleteChat(selectedOrderId || activeOrder?.id || '')}
                  className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl border border-red-500/30 transition-colors text-xs font-bold flex items-center gap-1.5 shadow"
                  title="Hapus Chat"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowRightSidebar(!showRightSidebar)}
                  className="px-3 py-1.5 bg-[#111b21] hover:bg-slate-700 text-[#00E676] rounded-xl border border-slate-700 transition-colors text-xs font-bold flex items-center gap-1.5 shadow"
                  title="Toggle Info Sidebar"
                >
                  <span>📑 {showRightSidebar ? 'Hide Info' : 'Show Info'}</span>
                </button>
              </div>
            </div>

            {/* Toast / Banner Feedback Peringatan Terakhir */}
            {warningFeedback && (
              <div className={`px-4 py-2.5 text-xs font-bold flex items-center justify-between transition-all animate-fade-in ${
                warningFeedback.type === 'success' 
                  ? 'bg-emerald-500/20 text-emerald-300 border-b border-emerald-500/40' 
                  : 'bg-rose-500/20 text-rose-300 border-b border-rose-500/40'
              }`}>
                <div className="flex items-center gap-2">
                  {warningFeedback.type === 'success' ? (
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{warningFeedback.message}</span>
                </div>
                <button 
                  type="button" 
                  onClick={() => setWarningFeedback(null)}
                  className="text-slate-400 hover:text-white ml-2 text-sm leading-none"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Chat Messages Feed with Date Divider */}
            <div 
              className="flex-1 p-5 overflow-y-auto space-y-3 bg-[#0b141a]" 
              style={{ backgroundImage: 'radial-gradient(circle, #202c33 1px, transparent 1px)', backgroundSize: '24px 24px' }}
            >
              {activeMessages.map((msg, idx) => {
                if (!msg) return null;
                const msgText = msg.message || msg.text || '';
                const msgTime = msg.created || msg.createdAt || msg.timestamp || msg.orderTimestamp || new Date();
                
                // 🚨 DETEKSI PERGANTIAN HARI & DATE DIVIDER
                const currentMsgDate = new Date(msgTime).toDateString();
                const prevMsg = idx > 0 ? activeMessages[idx - 1] : null;
                const prevMsgTime = prevMsg ? (prevMsg.created || prevMsg.createdAt || prevMsg.timestamp || prevMsg.orderTimestamp || new Date()) : null;
                const prevMsgDate = prevMsgTime ? new Date(prevMsgTime).toDateString() : null;
                const showDateDivider = idx === 0 || (currentMsgDate !== prevMsgDate);

                const isSystem = !!(msg.isSystemMessage || msg.isSystem || msg.is_system || (msgText && (msgText.includes('STATUS') || msgText.includes('Form'))));
                const isMe = msg.senderRole === 'admin' || msg.senderRole === 'OWNER' || msg.sender_role === 'ADMIN' || msg.sender_role === 'OWNER' || msg.senderRole === 'system';

                return (
                  <React.Fragment key={msg.id ? `msg-${msg.id}-${idx}` : `msg-${idx}`}>
                    {/* 🗓️ BADGE PEMBATAS TANGGAL (DATE DIVIDER) */}
                    {showDateDivider && (
                      <div className="flex justify-center my-3 w-full">
                        <span className="bg-slate-800/90 text-slate-300 text-[10px] font-bold px-3.5 py-1 rounded-full shadow-md border border-slate-700/60 backdrop-blur-sm">
                          {formatChatDividerDate(msgTime)}
                        </span>
                      </div>
                    )}

                    {/* System Card */}
                    {isSystem ? (
                      <div className="flex justify-center my-2 px-2 w-full">
                        <div className="bg-[#111b21] border border-emerald-500/30 rounded-xl px-4 py-2 max-w-sm text-center shadow-md">
                          <div className="flex items-center justify-center gap-1.5 text-[#00E676] font-bold text-[10px] uppercase tracking-wider mb-0.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#00E676] animate-pulse" />
                            <span>NOTIFIKASI SISTEM JOKO</span>
                          </div>
                          <p className="text-slate-200 text-xs font-medium leading-relaxed whitespace-pre-wrap">
                            {msgText}
                          </p>
                          <span className="text-[9px] text-emerald-400/60 mt-1 block">
                            {new Date(msgTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    ) : (
                      /* Chat Bubble */
                      <div className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div className={`relative group max-w-[70%] rounded-2xl px-4 py-2.5 shadow-md text-xs ${
                          isMe 
                            ? 'bg-[#005C4B] text-white rounded-br-none' 
                            : 'bg-[#202c33] text-slate-100 rounded-bl-none border border-slate-700'
                        }`}>
                          <div className={`text-[10px] font-bold mb-0.5 flex items-center gap-1 ${
                            isMe ? 'text-emerald-300' : 'text-slate-400'
                          }`}>
                            {isMe ? '👑 Entong Store (Admin)' : (msg.senderName || msg.sender_name || 'Customer')}
                          </div>

                          <ChatMessageRenderer text={msg.text || msg.message || ''} />

                          {/* Media Preview */}
                          {msg.media_url && (
                            <div className="my-2 max-w-xs cursor-pointer" onClick={() => setExpandedMediaUrl(msg.media_url)}>
                              <SafeImage
                                src={msg.media_url}
                                alt="Attachment"
                                className="w-full max-h-60 rounded-xl border border-slate-700 shadow hover:opacity-90 transition-opacity"
                              />
                            </div>
                          )}

                          <div className="text-[9px] text-right mt-1 flex items-center justify-end gap-1 opacity-70">
                            <span>{new Date(msgTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                            {isMe && <span>✓✓</span>}
                          </div>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Reply & Send Rules Toolbar */}
            <div className="bg-[#111b21] px-4 py-2.5 border-t border-slate-800 flex gap-2 flex-wrap items-center z-10">
              <button
                type="button"
                onClick={() => {
                  onSendMessage(ROBLOX_JOKI_RULES);
                }}
                className="px-3 py-1 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 rounded-xl text-xs whitespace-nowrap border border-emerald-500/40 transition-colors flex items-center gap-1.5 font-black shadow cursor-pointer"
                title="Kirim Rules Joko secara instan ke pelanggan"
              >
                📜 Kirim Rules Joko
              </button>

              <span className="text-slate-700">|</span>

              <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 shrink-0">
                <Zap className="w-3 h-3 text-[#00E676]" /> Quick Reply:
              </span>
              {quickReplies.map((qr, idx) => (
                <button
                  key={qr.id ? `qr-${qr.id}-${idx}` : `qr-${idx}`}
                  type="button"
                  onClick={() => {
                    setMessageInput(qr.message);
                    chatInputRef.current?.focus();
                  }}
                  className="px-3 py-1 bg-[#202c33] hover:bg-slate-700 text-[#00E676] rounded-xl text-xs whitespace-nowrap border border-slate-700 transition-colors cursor-pointer"
                >
                  {qr.shortcut} - {qr.title}
                </button>
              ))}
            </div>

            {/* Media Upload Banner Preview */}
            {mediaPreviewUrl && (
              <div className="bg-[#202c33] px-4 py-2 border-t border-slate-800 flex items-center justify-between z-10">
                <div className="flex items-center gap-3">
                  <SafeImage src={mediaPreviewUrl} alt="Preview" className="w-12 h-12 object-cover rounded-lg border border-slate-700" />
                  <span className="text-xs text-slate-300 font-medium">Lampiran siap dikirim</span>
                </div>
                <button type="button" onClick={handleClearMedia} className="text-rose-400 hover:text-rose-300 text-xs font-bold px-2 py-1 cursor-pointer">
                  ✕ Batal
                </button>
              </div>
            )}

            {/* Chat Input Bar */}
            <form onSubmit={handleSend} className="p-3 bg-[#202c33] border-t border-slate-800 flex items-center gap-2 z-10">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*,video/*"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-slate-400 hover:text-[#00E676] p-2 rounded-xl hover:bg-slate-800 transition cursor-pointer shrink-0"
                title="Kirim Foto / Video"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <div className="flex-1 bg-[#111b21] border border-slate-700 focus-within:border-[#00E676] rounded-xl px-3 py-1.5 flex items-center transition-colors min-h-[42px]">
                <textarea
                  ref={chatInputRef}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    // Tekan Enter untuk mengirim, Shift + Enter untuk baris baru
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend(e);
                    }
                  }}
                  rows={1}
                  placeholder="Ketik balasan pesan... (Ketik / untuk template)"
                  className="flex-1 bg-transparent text-slate-100 text-xs sm:text-sm focus:outline-none resize-none overflow-y-auto max-h-32 leading-relaxed whitespace-pre-wrap py-1 px-0.5"
                />
              </div>

              <button
                type="submit"
                disabled={isSending || (!messageInput.trim() && !selectedMedia)}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition shadow-md shrink-0 ${
                  isSending || (!messageInput.trim() && !selectedMedia)
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-[#00E676] hover:bg-[#00c853] text-[#111b21] cursor-pointer active:scale-95'
                }`}
              >
                <span>Kirim</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-xs space-y-2">
            <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600 text-2xl">
              💬
            </div>
            <p className="font-semibold text-slate-400">Pilih chat customer di panel kiri untuk memulai.</p>
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* 🚀 PANE 3: INFO & MEDIA SIDEBAR (Kanan) - CUSTOMER INFO */}
      {/* ======================================================== */}
      {(selectedOrderId || activeOrder) && showRightSidebar && (
        <div className="w-80 bg-[#111b21] border-l border-slate-800 flex flex-col p-4 overflow-y-auto shrink-0 space-y-5 hidden lg:flex">
          
          {/* Customer Info Card */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2 mb-3 flex items-center justify-between">
              <span>Profil Customer</span>
              <span className="text-[10px] text-[#00E676] bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">Active</span>
            </h3>

            <div className="bg-[#202c33] p-3.5 rounded-2xl border border-slate-700 space-y-3">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Nama Lengkap</p>
                <p className="text-xs font-bold text-slate-100">{activeCustomerName}</p>
              </div>

              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Username Roblox</p>
                <p className="text-xs font-mono font-bold text-[#00E676]">
                  {activeRobloxUser ? `@${activeRobloxUser}` : 'Belum diisi'}
                </p>
              </div>

              <div>
                <p className="text-[10px] text-slate-400 uppercase font-semibold">No WhatsApp</p>
                <p className="text-xs font-bold text-slate-200">
                  {activeOrder?.customer_phone || (activeOrder as any)?.whatsapp || '-'}
                </p>
              </div>
            </div>
          </div>

          {/* Omnichannel Labels */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2 mb-3">
              Labels & Status
            </h3>
            <div className="flex flex-wrap gap-2">
              <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-3 py-1 rounded-full text-[10px] font-bold">
                🏷️ Penjualan
              </span>
              <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 px-3 py-1 rounded-full text-[10px] font-bold">
                ⏳ Menunggu Joko
              </span>
              <span className="bg-sky-500/20 text-sky-300 border border-sky-500/40 px-3 py-1 rounded-full text-[10px] font-bold">
                ⚡ Entong Store
              </span>
            </div>
          </div>

          {/* Order Details */}
          {activeOrder && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2 mb-3">
                Detail Order Joko
              </h3>

              <div className="bg-[#202c33] p-3.5 rounded-2xl border border-slate-700 space-y-3">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Game & Paket</p>
                  <p className="text-xs font-bold text-slate-100">{activeOrder.game_name} - {activeOrder.package_name}</p>
                </div>

                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Total Biaya</p>
                  <p className="text-sm font-mono font-bold text-emerald-400">
                    Rp {(activeOrder.price ?? 0).toLocaleString('id-ID')}
                  </p>
                </div>

                {activeOrder.cloud_number && (
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Nomor Cloud Joko</p>
                    <p className="text-xs font-mono font-bold text-sky-300 bg-sky-950/60 border border-sky-500/40 px-2 py-1 rounded-lg">
                      ☁️ {activeOrder.cloud_number}
                    </p>
                  </div>
                )}

                {activeOrder.game_password && (
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Password Akun</p>
                    <p className="text-xs font-mono bg-[#111b21] p-1.5 rounded text-slate-200">
                      {activeOrder.game_password}
                    </p>
                  </div>
                )}

                {activeOrder.note && (
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Catatan</p>
                    <p className="text-xs text-amber-300 italic">{activeOrder.note}</p>
                  </div>
                )}
              </div>

              {onOpenOrderModal && (
                <button
                  type="button"
                  onClick={() => onOpenOrderModal(activeOrder)}
                  className="w-full mt-3 py-2.5 px-3 bg-[#00E676]/20 hover:bg-[#00E676]/30 text-[#00E676] rounded-xl font-bold border border-[#00E676]/40 flex items-center justify-center gap-1.5 transition text-xs shadow"
                >
                  <Plus className="w-4 h-4" /> Edit / Tambah Order Joko
                </button>
              )}
            </div>
          )}

        </div>
      )}

      {/* Media Modal Lightbox Expand */}
      {expandedMediaUrl && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setExpandedMediaUrl(null)}>
          <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <SafeImage src={expandedMediaUrl} alt="Expanded" className="max-w-full max-h-[85vh] rounded-2xl border border-slate-700 shadow-2xl" />
            <button
              onClick={() => setExpandedMediaUrl(null)}
              className="absolute -top-3 -right-3 w-8 h-8 bg-rose-600 hover:bg-rose-500 text-white rounded-full font-black text-sm flex items-center justify-center shadow-lg"
            >
              ✕
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
