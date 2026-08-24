import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp, formatDate, formatChatTime } from '../../context/AppContext';
import { GameOrder, OrderStatus, GameItem, ChatMessage, resolveChatRoomId, CartEntry } from '../../types';
import { doc, collection, query, orderBy, onSnapshot, limit, where, getDocs, getCountFromServer } from 'firebase/firestore';
import { db, auth, getSafeTimestamp, getPureCreationTime, applySmartSearch } from '../../lib/firebase';
import { PwaInstallPrompt } from '../common/PwaInstallPrompt';
import { InstallPwaButton } from '../InstallPwaButton';
import { SafeImage } from '../common/SafeImage';
import { 
  LogOut, ShoppingBag, MessageSquare, Clock, CheckCircle2, AlertCircle, 
  Send, Plus, Gamepad2, ArrowRight, Copy, Check, ShoppingCart, Trash2,
  QrCode, CreditCard, Upload, Eye, X, RefreshCw, FileText, Paperclip, Video, Image, Bell, User,
  Star, ThumbsUp, ShieldCheck, Flame, Zap, Headphones, Sparkles, Home as HomeIcon, LogIn,
  UserPlus, Settings, ChevronDown, Coins, Mail, Camera, Trophy, Search, ChevronRight
} from 'lucide-react';
import { compressImage, compressVideo } from '../../lib/mediaUtils';
import { CustomerChat } from './CustomerChat';
import { Catalog } from './Catalog';
import { ReviewsSection } from './ReviewsSection';
import { LeaderboardSection } from './LeaderboardSection';
import { CustomerSettings } from './CustomerSettings';
import { optimizeGoogleAvatarUrl, handleUploadAvatar } from '../../utils/avatarUtils';
import { CheckoutModal } from '../checkout/CheckoutModal';
import { AuthModal } from '../auth/AuthModal';
import { PostLoginProfileModal } from './PostLoginProfileModal';
import { RulesAgreementModal } from '../common/RulesAgreementModal';
import { TongCoinsPage } from './TongCoinsPage';
import { isGiftClosedTime, isProductGift, GIFT_OPERATIONAL_HOURS, checkIsGamepassOpen, isProductGamepass } from '../../lib/operatingHours';
import { getGiftOperatingStatus } from '../../utils/giftTimeHelper';


const compressImageFile = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxDim = 600;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.6));
        } else {
          resolve(e.target?.result as string);
        }
      };
      img.onerror = () => resolve(e.target?.result as string);
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
};

export const CustomerPortal: React.FC = () => {
  const { 
    currentUser, setCurrentUser, logout, orders, items, createOrder, chats, activeMessages, selectedChatId, setSelectedChatId, sendMessage, markChatAsRead,
    customerMainRoomId,
    adminStatus, qrisImageUrl, danaNumber, danaName, storeAvatarUrl,
    isUserMuted, getMuteRemainingSeconds, muteUser,
    isStoreClosed, storeClosedNoticeText, storeOpenHour, storeCloseHour
  } = useApp();
  
  
  
  const [gameUsername, setGameUsername] = useState('');
  const [gamePassword, setGamePassword] = useState('');
  const [initialGameMoney, setInitialGameMoney] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentProof, setPaymentProof] = useState('');
  const [copiedDana, setCopiedDana] = useState(false);
  const [viewingProofOrder, setViewingProofOrder] = useState<any>(null);
  const [showQrisExpand, setShowQrisExpand] = useState(false);
  const [expandedMediaUrl, setExpandedMediaUrl] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'home' | 'profile' | 'chat' | 'catalog' | 'tracking' | 'testimoni' | 'leaderboard' | 'settings' | 'tongcoins'>('home');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [orderDateFilter, setOrderDateFilter] = useState('');
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<any>(null);
  const [isChatPopupOpen, setIsChatPopupOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);
  const [showPostLoginModal, setShowPostLoginModal] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  // Trigger PostLoginProfileModal if WhatsApp number is missing
  useEffect(() => {
    if (currentUser && !currentUser.isGuest && currentUser.role === 'CUSTOMER') {
      const hasPhone = Boolean((currentUser.whatsappNumber && currentUser.whatsappNumber.trim().length > 0) || (currentUser.phone && currentUser.phone.trim().length > 0));
      if (!hasPhone) {
        setShowPostLoginModal(true);
      } else {
        setShowPostLoginModal(false);
      }
    }
  }, [currentUser]);

  // 🌐 ROUTING URL SYNC (/ -> Home, /katalog -> Katalog, /settings -> Pengaturan, /pesanan -> Pesanan, /profil -> Profil)
  useEffect(() => {
    const handleRouteChange = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();

      if (path.includes('/katalog') || hash.includes('katalog') || hash.includes('produk')) {
        setActiveTab('catalog');
      } else if (path.includes('/chat') || hash.includes('chat')) {
        setIsChatPopupOpen(true);
      } else if (path.includes('/testimoni') || path.includes('/review') || hash.includes('testimoni') || hash.includes('review')) {
        setActiveTab('testimoni');
      } else if (path.includes('/pesanan') || hash.includes('pesanan') || hash.includes('tracking')) {
        setActiveTab('tracking');
      } else if (path.includes('/settings') || path.includes('/pengaturan') || hash.includes('settings') || hash.includes('pengaturan')) {
        setActiveTab('settings');
      } else if (path.includes('/profil') || hash.includes('profil') || hash.includes('profile')) {
        setActiveTab('profile');
      } else if (path.includes('/leaderboard') || hash.includes('leaderboard')) {
        setActiveTab('leaderboard');
      } else {
        setActiveTab('home');
      }
    };

    handleRouteChange();
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  // Update URL pathname/hash gracefully on tab change
  const navigateTab = (tab: 'home' | 'profile' | 'chat' | 'catalog' | 'tracking' | 'testimoni' | 'leaderboard' | 'settings') => {
    if (tab === 'chat') {
      setIsChatPopupOpen(true);
      return;
    }
    setActiveTab(tab);
    let targetPath = '/';
    if (tab === 'catalog') targetPath = '/katalog';
    else if (tab === 'testimoni') targetPath = '/review';
    else if (tab === 'tracking') targetPath = '/pesanan';
    else if (tab === 'profile') targetPath = '/profil';
    else if (tab === 'leaderboard') targetPath = '/leaderboard';
    else if (tab === 'settings') targetPath = '/settings';

    try {
      window.history.pushState({ tab }, '', targetPath);
    } catch {}
  };

  const handleCopyOrderId = (orderIdText: string) => {
    if (!orderIdText) return;
    try {
      navigator.clipboard.writeText(orderIdText);
      setCopiedOrderId(orderIdText);
      setTimeout(() => {
        setCopiedOrderId(null);
      }, 2000);
    } catch {
      setCopiedOrderId(orderIdText);
      setTimeout(() => {
        setCopiedOrderId(null);
      }, 2000);
    }
  };

  // Helper untuk membuka Chat Admin Popup (Floating di Desktop, Fullscreen di Mobile)
  const openChatAdmin = () => {
    setIsChatPopupOpen(true);
  };

  const [homeCatalogs, setHomeCatalogs] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [isProductsLoading, setIsProductsLoading] = useState<boolean>(true);
  const [selectedCatalogIdForView, setSelectedCatalogIdForView] = useState<string | null>(null);
  const [homeCategoryFilter, setHomeCategoryFilter] = useState<'all' | 'gift' | 'joko'>('all');

  // Handle click outside for User Profile Dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 🛡️ AUTH GUARD SENTRAL: Mencegat user yang belum login saat mencoba Beli, Chat, Top Up, atau Pesanan
  const handleProtectedAction = (actionCallback: () => void) => {
    if (!currentUser) {
      alert("Silakan login atau daftar terlebih dahulu untuk melanjutkan.");
      setShowAuthModal(true);
      return;
    }
    actionCallback();
  };

  // Helper untuk memilih produk dari section Produk & Layanan Terpopuler dan membuka tab Katalog secara otomatis
  const handleSelectProductFromHome = (product: any) => {
    handleProtectedAction(() => {
      setSelectedCatalogIdForView(product.catalogId || product.id);
      navigateTab('catalog');
    });
  };

  // Realtime Catalogs & Products listener from Firestore for Home landing page
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'catalogs'), (snapshot) => {
      if (!snapshot.empty) {
        const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));
        setHomeCatalogs(fetched);

        // Ekstraksi produk asli dari Firestore catalogs & pricelists
        const extractedList: any[] = [];
        fetched.forEach((game: any) => {
          const isJokoOrJoki = (game.category || '').toLowerCase().includes('joko') || 
                               (game.category || '').toLowerCase().includes('joki') ||
                               (game.category || '').toLowerCase().includes('jasa') ||
                               (game.type || '').toLowerCase().includes('joko') ||
                               (game.type || '').toLowerCase().includes('joki') ||
                               (game.type || '').toLowerCase().includes('jasa') ||
                               (game.title || '').toLowerCase().includes('joko') ||
                               (game.title || '').toLowerCase().includes('joki');
          const category = isJokoOrJoki ? 'joki' : 'gift';

          if (Array.isArray(game.pricelists) && game.pricelists.length > 0) {
            game.pricelists.forEach((pkg: any) => {
              extractedList.push({
                id: `${game.id}__${pkg.id}`,
                catalogId: game.id,
                title: pkg.name || game.title,
                game: game.title,
                category: category,
                price: Number(pkg.price) || 0,
                originalPrice: pkg.originalPrice ? Number(pkg.originalPrice) : undefined,
                sold: (game.totalSold || 0) + (orders.filter(o => o.catalogId === game.id).length || 0) + 120,
                tag: game.discountTag || (game.isPopular ? 'Populer' : 'Best Seller'),
                img: game.imageUrl || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=400&q=80',
                badge: pkg.estimatedTime ? `⚡ ${pkg.estimatedTime}` : (isJokoOrJoki ? '🛡️ Garansi Aman' : '⚡ 5-15 Menit'),
                rawGame: game,
                rawPkg: pkg
              });
            });
          } else {
            extractedList.push({
              id: game.id,
              catalogId: game.id,
              title: game.title,
              game: game.title,
              category: category,
              price: Number(game.price) || 15000,
              originalPrice: game.originalPrice ? Number(game.originalPrice) : undefined,
              sold: (game.totalSold || 0) + (orders.filter(o => o.catalogId === game.id).length || 0) + 80,
              tag: game.discountTag || (game.isPopular ? 'Populer' : 'Best Seller'),
              img: game.imageUrl || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=400&q=80',
              badge: isJokoOrJoki ? '🛡️ Garansi Aman' : '⚡ 5-15 Menit',
              rawGame: game
            });
          }
        });

        setProducts(extractedList);
      } else {
        setHomeCatalogs([]);
        setProducts([]);
      }
      setIsProductsLoading(false);
    }, (err) => {
      console.error("Error syncing home catalogs from Firestore:", err);
      setIsProductsLoading(false);
    });

    return () => unsubscribe();
  }, [orders]);

  // Top 3 Products Filtered & Sorted for Home Landing Section
  const filteredTopProducts = useMemo(() => {
    if (!products || products.length === 0) return [];

    const list = products.filter(item => {
      if (homeCategoryFilter === 'all') return true;
      if (homeCategoryFilter === 'gift') {
        const cat = (item.category || '').toLowerCase();
        const rawCat = (item.rawGame?.category || '').toLowerCase();
        return cat === 'gift' || cat === 'roblox' || rawCat.includes('roblox') || rawCat.includes('gift') || (!cat.includes('joki') && !cat.includes('joko') && !cat.includes('jasa'));
      }
      if (homeCategoryFilter === 'joko') {
        const cat = (item.category || '').toLowerCase();
        const rawCat = (item.rawGame?.category || '').toLowerCase();
        const title = (item.title || '').toLowerCase();
        const game = (item.game || '').toLowerCase();
        return cat === 'joko' || cat === 'joki' || cat === 'jasa' || rawCat.includes('joko') || rawCat.includes('joki') || rawCat.includes('jasa') || title.includes('joko') || title.includes('joki') || game.includes('joko') || game.includes('joki');
      }
      return true;
    });

    // Urutkan berdasarkan total penjualan/terpopuler secara menurun (descending)
    const sorted = [...list].sort((a, b) => (b.sold || 0) - (a.sold || 0));

    // Ketat batasi hanya TOP 3 item
    return sorted.slice(0, 3);
  }, [products, homeCategoryFilter]);

  // 1. STATISTIK TOKO REAL-TIME STATE
  const [totalOrders, setTotalOrders] = useState<number>(0);
  const [totalReviews, setTotalReviews] = useState<number>(0);
  const [rating, setRating] = useState<number>(5.0);

  // Realtime Orders Listener untuk Statistik (Total Pesanan Selesai)
  useEffect(() => {
    const ordersRef = collection(db, 'orders');
    const unsubscribe = onSnapshot(ordersRef, (snapshot) => {
      if (!snapshot.empty) {
        // Hitung pesanan yang berstatus sukses atau selesai
        const completedCount = snapshot.docs.filter((docSnap) => {
          const data = docSnap.data();
          const st = (data.status || data.orderStatus || '').toUpperCase();
          const paySt = (data.paymentStatus || '').toUpperCase();
          return (
            st === 'SELESAI' || 
            st === 'COMPLETED' || 
            st === 'SUCCESS' || 
            paySt === 'SUCCESS' || 
            paySt === 'VERIFIED'
          );
        }).length;

        setTotalOrders(completedCount > 0 ? completedCount : snapshot.size);
      } else {
        setTotalOrders(0);
      }
    }, (err) => {
      console.error("Error syncing total completed orders for stats:", err);
    });

    return () => unsubscribe();
  }, []);

  // Realtime Reviews Statistik (Total Ulasan via getCountFromServer & Rata-rata Rating Toko via limit(50))
  useEffect(() => {
    let isMounted = true;
    async function fetchReviewCount() {
      try {
        const countSnap = await getCountFromServer(collection(db, 'reviews'));
        if (isMounted) {
          setTotalReviews(countSnap.data().count);
        }
      } catch (err) {
        console.error("Error fetching review count:", err);
      }
    }
    fetchReviewCount();

    const qRating = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(qRating, (snapshot) => {
      if (!snapshot.empty && isMounted) {
        const list = snapshot.docs.map(d => d.data());
        const totalRatingSum = list.reduce((acc: number, curr: any) => {
          return acc + (Number(curr.rating) || 5);
        }, 0);
        const avg = list.length > 0 ? Number((totalRatingSum / list.length).toFixed(1)) : 5.0;
        setRating(avg);
      }
    }, (err) => {
      console.error("Error syncing rating sample in portal:", err);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // 2. REALTIME "TRANSAKSI SUKSES TERBARU" (LIMIT 3, ORDERBY createdAt DESC)
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);

  useEffect(() => {
    const ordersRef = collection(db, 'orders');
    // Query realtime Firestore diurutkan berdasarkan createdAt descending dan dibatasi limit 3
    const qRecent = query(ordersRef, orderBy('createdAt', 'desc'), limit(3));

    const unsubscribe = onSnapshot(qRecent, (snapshot) => {
      if (!snapshot.empty) {
        const txs = snapshot.docs.map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data()
        }));
        setRecentTransactions(txs);
      } else {
        // Fallback jika dokumen menggunakan field created
        const qFallback = query(ordersRef, orderBy('created', 'desc'), limit(3));
        const unsubFallback = onSnapshot(qFallback, (fbSnap) => {
          if (!fbSnap.empty) {
            setRecentTransactions(fbSnap.docs.map(d => ({ id: d.id, ...d.data() })));
          } else {
            // Jika database belum ada transaksi, kosongkan secara murni (tanpa mock data)
            setRecentTransactions([]);
          }
        }, () => {
          const qSimple = query(ordersRef, limit(3));
          onSnapshot(qSimple, (simpleSnap) => {
            if (!simpleSnap.empty) {
              setRecentTransactions(simpleSnap.docs.map(d => ({ id: d.id, ...d.data() })));
            }
          });
        });

        return () => unsubFallback();
      }
    }, (err) => {
      console.warn("Error listening to recent transactions, using fallback listener:", err);
      const qSimple = query(ordersRef, limit(3));
      onSnapshot(qSimple, (simpleSnap) => {
        if (!simpleSnap.empty) {
          setRecentTransactions(simpleSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        }
      });
    });

    return () => unsubscribe();
  }, []);

  const maskCustomerName = (name: string): string => {
    if (!name || name.trim() === '') return 'Pelanggan';
    const clean = name.trim();
    if (clean.length <= 2) return `${clean.charAt(0)}***`;
    const first = clean.charAt(0);
    const last = clean.charAt(clean.length - 1);
    const middle = '*'.repeat(Math.min(clean.length - 2, 3));
    return `${first}${middle}${last}`;
  };
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [pendingBuyItem, setPendingBuyItem] = useState<any | null>(null);
  const [isCartCheckout, setIsCartCheckout] = useState(false);

  const handleRequestCheckout = (fromCart: boolean = true) => {
    handleProtectedAction(() => {
      const hasGamepass = cart.some(c => isProductGamepass(c.item));
      if (hasGamepass && !checkIsGamepassOpen()) {
        const proceed = window.confirm("Layanan Gamepass saat ini sedang tutup. Pesanan Gamepass Anda baru akan diproses oleh admin pada jam operasional (13.00 - 20.45 WIB). Apakah Anda ingin tetap melanjutkan pembayaran sekarang (Pre-order)?");
        if (!proceed) return;
      }

      setIsCartCheckout(fromCart);
      setPendingBuyItem(null);
      // Pengecekan Kategori Layanan: Hanya tampilkan modal ToS jika ada item Joko (boosting/level up/quest)
      const hasJokiService = cart.some(c => {
        const item: any = c.item;
        const cat = (item.category || item.rawGame?.category || '').toLowerCase();
        const game = (item.game_name || item.game || item.title || '').toLowerCase();
        const pkg = (item.package_name || item.name || '').toLowerCase();
        return cat.includes('joko') || cat.includes('joki') || cat.includes('jasa') ||
               game.includes('joko') || game.includes('joki') ||
               pkg.includes('joko') || pkg.includes('joki');
      });

      if (hasJokiService) {
        setShowRulesModal(true);
      } else {
        // Gift, Gamepass, Robux, atau item langsung lainnya otomatis LEWATI (BYPASS) modal ToS!
        setShowCheckoutModal(true);
      }
    });
  };

  const handleBuyNowItem = (item: any) => {
    handleProtectedAction(() => {
      const anyItem: any = item;
      const isGamepass = isProductGamepass(anyItem);
      if (isGamepass && !checkIsGamepassOpen()) {
        const proceed = window.confirm("Layanan Gamepass saat ini sedang tutup. Pesanan Gamepass Anda baru akan diproses oleh admin pada jam operasional (13.00 - 20.45 WIB). Apakah Anda ingin tetap melanjutkan pembayaran sekarang (Pre-order)?");
        if (!proceed) return;
      }

      setIsCartCheckout(false);
      const cat = (anyItem.category || anyItem.rawGame?.category || '').toLowerCase();
      const game = (anyItem.game_name || anyItem.game || anyItem.title || '').toLowerCase();
      const pkg = (anyItem.package_name || anyItem.name || '').toLowerCase();
      const isJokiItem = cat.includes('joko') || cat.includes('joki') || cat.includes('jasa') ||
                         game.includes('joko') || game.includes('joki') ||
                         pkg.includes('joko') || pkg.includes('joki') || anyItem.isJoki;

      if (isJokiItem) {
        setPendingBuyItem(anyItem);
        setShowRulesModal(true);
      } else {
        // Gift, Gamepass, Robux, atau item langsung lainnya otomatis LEWATI (BYPASS) modal ToS!
        addToCart(anyItem);
        setPendingBuyItem(null);
        setShowCheckoutModal(true);
      }
    });
  };

  const handleAgreeRules = () => {
    setShowRulesModal(false);
    if (pendingBuyItem) {
      addToCart(pendingBuyItem);
      setPendingBuyItem(null);
    }
    setShowCheckoutModal(true);
  };
  const [msgInput, setMsgInput] = useState('');
  
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeOrderDocId, setActiveOrderDocId] = useState<string>('');
  const [orderSuccessNotice, setOrderSuccessNotice] = useState(false);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [announcementText, setAnnouncementText] = useState<string>('');

  const [unverifiedCountState, setUnverifiedCountState] = useState<number>(0);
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
      const myOrdersData = snapshot.docs.map(doc => doc.data());

      // Hitung secara presisi hanya yang BELUM DIVERIFIKASI
      const unverifiedTotal = myOrdersData.filter((ord: any) => 
        ord.status === 'PENDING_VERIFICATION' || ord.paymentStatus === 'UNVERIFIED' || ord.paymentStatus === 'PENDING_VERIFICATION'
      ).length;

      setProfilePendingCount(unverifiedTotal);
    }, (err) => console.error("Error syncing profile badge count:", err));

    return () => unsubscribe();
  }, [currentUser]);

  // 🛡️ AGGRESSIVE DEDUPLICATION MAP UNTUK GHOST DATA ORDERAN GANDA
  const removeDuplicateOrders = (rawOrdersList: any[]) => {
    const uniqueOrdersMap = new Map<string, any>();
    const seenIds = new Set<string>();

    rawOrdersList.forEach((ord: any) => {
      if (!ord) return;
      const idKey = ord.docUniqueId || ord.firestoreId || ord.id || ord.orderId;
      if (idKey && seenIds.has(idKey)) return;
      if (idKey) seenIds.add(idKey);

      const custIdentifier = ord.userUid || ord.customerId || ord.customer_id || ord.customer_phone || ord.customerPhone || ord.customerName || ord.customer_name || 'GUEST';
      const pkgIdentifier = (ord.packageName || ord.package_name || ord.gameName || ord.game_name || '').trim().toLowerCase();
      const pureTime = ord.pureTime || ord.initialCreationTime || getPureCreationTime(ord);

      // 🛡️ Kunci Ketat Harian: Gabungan UID/Identifier Customer + Nama Paket Joki + Tanggal
      const orderDate = new Date(pureTime || Date.now()).toLocaleDateString('id-ID');
      const strictKey = `${custIdentifier}_${pkgIdentifier}_${orderDate}`;

      if (!uniqueOrdersMap.has(strictKey)) {
        uniqueOrdersMap.set(strictKey, ord);
      } else {
        // Jika mendeteksi data kloningan (Ghost Data)
        const existing = uniqueOrdersMap.get(strictKey);
        const ordProof = ord.proofUrl || ord.payment_proof || ord.proofOfPayment;
        const existProof = existing.proofUrl || existing.payment_proof || existing.proofOfPayment;

        // RULES: Jika order baru punya Bukti (proofUrl) dan order lama tidak, timpa yang lama!
        if (ordProof && !existProof) {
          uniqueOrdersMap.set(strictKey, ord);
        } 
        // RULES: Jika keduanya punya/tidak punya bukti, ambil yang waktunya paling baru
        else if ((ordProof && existProof) || (!ordProof && !existProof)) {
          const timeOrd = pureTime;
          const timeExisting = existing.pureTime || existing.initialCreationTime || getPureCreationTime(existing);
          if (timeOrd > timeExisting) {
            uniqueOrdersMap.set(strictKey, ord);
          }
        }
      }
    });

    return Array.from(uniqueOrdersMap.values());
  };

  const handleUploadPaymentProof = async (uploadedImageUrl: string, fallbackOrderDocId?: string) => {
    if (!uploadedImageUrl) return;

    try {
      const { doc, getDoc, updateDoc, addDoc, collection } = await import('firebase/firestore');
      
      const activeUser = currentUser || JSON.parse(localStorage.getItem('entong_active_user') || '{}');
      const activeCustomerId = activeUser?.id || activeUser?.uid || currentUser?.id;
      const currentRoomId = activeCustomerId ? `room_${activeCustomerId}` : '';

      let targetOrderDocId = fallbackOrderDocId || '';
      let displayOrderId = '';

      // 1. TARIK DATA RUANGAN SAAT INI UNTUK MENCARI JEJAK ID ORDER
      if (currentRoomId) {
        try {
          const roomRef = doc(db, 'rooms', currentRoomId);
          const roomSnap = await getDoc(roomRef);
          if (roomSnap.exists()) {
            const roomData = roomSnap.data();
            if (roomData?.activeOrderDocId) {
              targetOrderDocId = roomData.activeOrderDocId;
            }
            if (roomData?.activeDisplayOrderId) {
              displayOrderId = roomData.activeDisplayOrderId;
            }
          }
        } catch (e) {
          console.warn("Could not read roomDoc:", e);
        }

        // Cek juga ke collection 'chats' jika belum dapat
        if (!targetOrderDocId) {
          try {
            const chatSnap = await getDoc(doc(db, 'chats', currentRoomId));
            if (chatSnap.exists()) {
              const chatData = chatSnap.data();
              if (chatData?.activeOrderDocId) targetOrderDocId = chatData.activeOrderDocId;
              if (chatData?.activeDisplayOrderId) displayOrderId = chatData.activeDisplayOrderId;
            }
          } catch (_) {}
        }
      }

      if (!targetOrderDocId && activeOrderDocId) {
        targetOrderDocId = activeOrderDocId;
      }

      if (!targetOrderDocId) {
        alert("Sistem kehilangan jejak pesanan Anda. Silakan hubungi admin.");
        return;
      }

      // 2. 🚨 FORCED UPDATE MUTLAK PADA DOKUMEN YANG SUDAH ADA (ANTI-DOBEL)
      const orderRef = doc(db, 'orders', targetOrderDocId);
      await updateDoc(orderRef, {
        proofUrl: uploadedImageUrl,
        payment_proof: uploadedImageUrl,
        proofOfPayment: uploadedImageUrl,
        hasProof: true,
        paymentStatus: 'PENDING_VERIFICATION',
        proofUploadedAt: Date.now()
        // 🛑 Dilarang menyisipkan `createdAt` atau `orderTimestamp` baru di sini!
      });

      // 3. Kirim notifikasi bukti ke chat
      if (currentRoomId) {
        const notifText = `[Memperbarui Pesanan #${displayOrderId || targetOrderDocId}] - Bukti pembayaran telah diunggah.`;
        try {
          await addDoc(collection(db, 'rooms', currentRoomId, 'messages'), {
            senderRole: 'customer',
            sender_role: 'customer',
            senderUid: currentUser?.id || activeCustomerId,
            sender_id: currentUser?.id || activeCustomerId,
            senderName: activeUser?.name || 'Customer',
            sender_name: activeUser?.name || 'Customer',
            text: notifText,
            message: notifText,
            imageUrl: uploadedImageUrl,
            media_url: uploadedImageUrl,
            media_type: 'IMAGE',
            timestamp: Date.now()
          });
        } catch (_) {}

        try {
          await addDoc(collection(db, 'chats', currentRoomId, 'messages'), {
            senderRole: 'customer',
            sender_role: 'customer',
            senderUid: currentUser?.id || activeCustomerId,
            sender_id: currentUser?.id || activeCustomerId,
            senderName: activeUser?.name || 'Customer',
            sender_name: activeUser?.name || 'Customer',
            text: notifText,
            message: notifText,
            imageUrl: uploadedImageUrl,
            media_url: uploadedImageUrl,
            media_type: 'IMAGE',
            timestamp: Date.now()
          });
        } catch (_) {}
      }

      alert("Bukti berhasil diunggah dan disatukan ke pesanan Anda!");
    } catch (error: any) {
      console.error("Gagal upload bukti:", error);
      alert(`Terjadi kesalahan: ${error?.message || error}`);
    }
  };

  // 📢 Real-time Announcement Listener from Firestore
  useEffect(() => {
    const unsubAnn = onSnapshot(doc(db, 'settings', 'announcement'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        // Jika dokumen ada tetapi field text/announcement dikosongkan/tidak ada, set empty string agar banner otomatis tersembunyi
        setAnnouncementText(data.text || data.announcement || data.message || data.content || '');
      } else {
        setAnnouncementText('');
      }
    });
    return () => unsubAnn();
  }, []);

  // Auto-populate gameUsername with verified Roblox username from cart upon opening checkout
  useEffect(() => {
    if (showCheckoutModal && cart.length > 0) {
      const primaryItem = cart.find(c => c.item.robloxUsername);
      if (primaryItem) {
        setGameUsername(primaryItem.item.robloxUsername || '');
      } else {
        setGameUsername('');
      }
    }
  }, [showCheckoutModal, cart]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isProcessingRef = useRef<boolean>(false);

  // States for submitting a review
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showThankYouModal, setShowThankYouModal] = useState(false);
  const [reviewOrder, setReviewOrder] = useState<GameOrder | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrder || !currentUser) return;
    if (!reviewComment.trim()) {
      alert("Silakan masukkan komentar ulasan Anda!");
      return;
    }

    setIsSubmittingReview(true);
    try {
      const { collection, addDoc, doc, updateDoc, serverTimestamp } = await import('firebase/firestore');

      // Sensor nama otomatis: Sandi -> S***i
      const censorName = (name: string): string => {
        if (!name) return 'Pelanggan';
        const trimmed = name.trim();
        if (trimmed.length <= 2) {
          return trimmed[0] + '*';
        }
        const first = trimmed[0];
        const last = trimmed[trimmed.length - 1];
        const starsCount = Math.max(3, trimmed.length - 2);
        const stars = '*'.repeat(starsCount);
        return first + stars + last;
      };

      const censored = censorName(currentUser.name);

      const newReview = {
        userId: currentUser.id,
        userName: censored,
        customerName: censored,
        rating: reviewRating,
        comment: reviewComment.trim(),
        productName: reviewOrder.package_name,
        gameTitle: reviewOrder.game_name,
        gameName: reviewOrder.game_name,
        catalogId: reviewOrder.catalogId || '',
        createdAt: new Date().toISOString(),
        helpfulCount: 0
      };

      await addDoc(collection(db, 'reviews'), newReview);

      if (reviewOrder.id) {
        try {
          await updateDoc(doc(db, 'orders', reviewOrder.id), { hasReviewed: true, reviewedAt: serverTimestamp() }).catch(() => {});
          await updateDoc(doc(db, 'chats', `room_${reviewOrder.id}`), { hasReviewed: true, reviewedAt: serverTimestamp() }).catch(() => {});
        } catch (err) {
          console.error("Error updating review flag in order/chat:", err);
        }
      }
      
      setShowReviewModal(false);
      setShowThankYouModal(true);
      setReviewOrder(null);
      setReviewComment('');
      setReviewRating(5);
    } catch (err: any) {
      console.error("Gagal mengirim ulasan:", err);
      alert(`Gagal mengirim ulasan: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  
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
    if (activeTab === 'chat') scrollToBottom();
  }, [activeTab, activeMessages]);

  useEffect(() => {
    if (customerMainRoomId) {
      setSelectedChatId(customerMainRoomId);
    } else {
      setSelectedChatId(null);
    }
  }, [customerMainRoomId, setSelectedChatId]);



  const myOrders = useMemo(() => {
    const activeUser = currentUser || JSON.parse(localStorage.getItem('entong_active_user') || '{}');
    const currentUid = activeUser?.id || activeUser?.uid || currentUser?.id || currentUser?.uid;

    if (!currentUid && !activeUser?.email && !activeUser?.phone) return [];

    const filtered = orders.filter((o: any) => 
      (currentUid && (o.customer_id === currentUid || o.userUid === currentUid || o.customerId === currentUid || o.id === currentUid)) ||
      (activeUser?.email && (o.email === activeUser.email || o.customerEmail === activeUser.email)) ||
      (activeUser?.phone && (o.customer_phone === activeUser.phone || o.phone === activeUser.phone)) ||
      (activeUser?.username && (o.customer_name === activeUser.username || o.username === activeUser.username))
    );

    const deduped = removeDuplicateOrders(filtered).map((o: any) => ({
      ...o,
      pureTime: getPureCreationTime(o)
    }));

    return [...deduped].sort((a: any, b: any) => {
      return b.pureTime - a.pureTime;
    });
  }, [orders, currentUser]);

  const unverifiedCount = useMemo(() => {
    return myOrders.filter((ord: any) => 
      ord.status === 'PENDING_VERIFICATION' || 
      ord.paymentStatus === 'UNVERIFIED' || 
      ord.paymentStatus === 'PENDING_VERIFICATION'
    ).length;
  }, [myOrders]);

  const effectivePendingCount = Math.max(profilePendingCount, unverifiedCount);
  
  const handleAddToCart = (item: GameItem) => {
    setCart(prev => {
      const exist = prev.find(c => c.item.id === item.id && c.item.robloxUsername === item.robloxUsername);
      if (exist) {
        if (item.robloxUsername) {
          alert(`⚠️ Username Roblox @${item.robloxUsername} sudah ada di keranjang untuk paket ini!`);
          return prev;
        }
        return prev.map(c => (c.item.id === item.id && c.item.robloxUsername === item.robloxUsername) ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  

  
  const [showNotifBanner, setShowNotifBanner] = useState(true);

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) return;
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setShowNotifBanner(false);
        console.log('Notifikasi berhasil diaktifkan.');
      } else {
        console.warn('Notifikasi ditolak oleh pengguna.');
      }
    } catch (error) {
      console.warn('Error saat meminta izin notifikasi:', error);
    }
  };

  const customerKey = currentUser?.id || currentUser?.phone || 'customer-session';
  const isMutedCurrently = isUserMuted(customerKey);

  // Anti-spam state
  const [recentSentTimestamps, setRecentSentTimestamps] = useState<number[]>([]);
  const [showSpamWarning, setShowSpamWarning] = useState<boolean>(false);
  const [muteCountdown, setMuteCountdown] = useState<number>(0);

  // Live countdown timer when muted
  

  // Active chat messages for selected order with rigorous deduplication
  
  // PILAR 1: CENTRALIZED STATE - Use activeMessages from AppContext directly
  const currentOrderChats = useMemo(() => {
    return activeMessages || [];
  }, [activeMessages]);


  // Auto mark chats as read & auto scroll to bottom when in chat tab
  useEffect(() => {
    if (activeTab === 'chat' && customerMainRoomId) {
      markChatAsRead(customerMainRoomId, 'CUSTOMER');
      scrollToBottom();
    }
  }, [activeTab, customerMainRoomId, activeMessages.length]);

  const processMediaFile = async (file: File) => {
    if (!file || !customerMainRoomId) return;

    setIsUploadingMedia(true);
    try {
      if (file.type.startsWith('image/')) {
        const compressedUrl = await compressImage(file, 800, 0.7);
        await sendMessage(customerMainRoomId, '', compressedUrl, 'IMAGE');
      } else if (file.type.startsWith('video/')) {
        const compressedUrl = await compressVideo(file);
        await sendMessage(customerMainRoomId, '', compressedUrl, 'VIDEO');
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

  const handlePasteImage = (e: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          processMediaFile(file);
          break;
        }
      }
    }
  };

  // Cart helper functions
  const addToCart = (item: GameItem) => {
    if (item.is_closed) {
      alert('Produk tidak tersedia, tunggu admin open order lagi');
      return;
    }
    setCart(prev => {
      const existing = prev.find(c => c.item.id === item.id && c.item.robloxUsername === item.robloxUsername);
      if (existing) {
        if (item.robloxUsername) {
          alert(`⚠️ Username Roblox @${item.robloxUsername} sudah ada di keranjang untuk paket ini!`);
          return prev;
        }
        return prev.map(c => (c.item.id === item.id && c.item.robloxUsername === item.robloxUsername) ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  const updateCartQty = (itemId: string, delta: number) => {
    setCart(prev => prev.map(c => {
      if (c.item.id === itemId) {
        const newQty = c.qty + delta;
        return newQty > 0 ? { ...c, qty: newQty } : null;
      }
      return c;
    }).filter(Boolean) as CartEntry[]);
  };

  const removeFromCart = (itemId: string) => {
    setCart(prev => prev.filter(c => c.item.id !== itemId));
  };

  const cartTotalItems = cart.reduce((acc, c) => acc + c.qty, 0);
  const cartTotalPrice = cart.reduce((acc, c) => acc + (c.item.price * c.qty), 0);

  useEffect(() => {
    if (customerMainRoomId) {
      markChatAsRead(customerMainRoomId, 'CUSTOMER');
    }
  }, [customerMainRoomId, chats.length]);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isProcessingRef.current) return;

    const rawRobloxUser = gameUsername.trim();
    const cleanRobloxUsername = rawRobloxUser.toLowerCase();

    if (!currentUser) {
      alert("Silakan Login atau Daftar Akun Resmi terlebih dahulu sebelum melakukan pesanan!\n\nFitur Mode Tamu (Guest) sudah dinonaktifkan untuk keamanan pesanan Anda.");
      return;
    }

    if (cart.length === 0) {
      alert('Keranjang belanja Anda masih kosong.');
      return;
    }

    if (paymentMethod === 'TC') {
      const curBal = Number(currentUser?.tc_balance || 0);
      if (curBal < cartTotalPrice) {
        alert(`Saldo TongCoins Anda (${curBal.toLocaleString('id-ID')} TC) tidak cukup untuk membayar tagihan sebesar Rp ${cartTotalPrice.toLocaleString('id-ID')}!\n\nSilakan Top Up TC terlebih dahulu.`);
        return;
      }
    } else if (!paymentProof || !paymentProof.trim()) {
      alert('Wajib mengunggah screenshot / foto bukti transfer pembayaran sebelum melanjutkan!');
      return;
    }

    // 🔥 EARLY STATE LOCK: Prevent double-click immediately
    setIsSubmitting(true);
    isProcessingRef.current = true;

    const activeUser = currentUser || JSON.parse(localStorage.getItem('entong_active_user') || '{}');
    const loginProvider = activeUser.provider || ((activeUser.email || '').includes('gmail.com') ? 'GOOGLE' : 'MANUAL');
    const activeCustomerId = activeUser.id || activeUser.uid || currentUser?.id || 'GUEST';
    const activeCustomerName = activeUser.name || activeUser.username || activeUser.displayName || currentUser?.name || 'Pelanggan Entong Store';
    
    // Strict Guard Lock: Prevent Bot & Dummy Orders
    if (cartTotalPrice <= 0) {
      alert('Error: Total harga order tidak boleh Rp 0.');
      setIsSubmitting(false);
      isProcessingRef.current = false;
      return;
    }

    // =====================================================================
    // 🛑 KUNCI ANTI-DOBEL ORDER REALTIME (SISTEM VALIDASI KETAT)
    // =====================================================================
    const targetUser = (gameUsername || '').toString().trim().toLowerCase();

    if (targetUser && cart.length > 0) {
      try {
        const { collection, getDocs } = await import('firebase/firestore');
        const ordersRef = collection(db, 'orders');
        const snap = await getDocs(ordersRef);
        const finishedKeywords = ['selesai', 'completed', 'batal', 'cancelled', 'refund', 'done', 'ditolak'];

        for (const cartItem of cart) {
          const targetPkg = (cartItem.item.package_name || (cartItem.item as any).name || '').toString().trim().toLowerCase();
          const targetItemId = (cartItem.item.id || '').toString().trim().toLowerCase();

          const isDuplicate = snap.docs.some(docSnap => {
            const d = docSnap.data();
            if (!d) return false;
            
            const u = (d.game_username || d.robloxUsernameLower || d.robloxUsername || d.roblox_username || d.game_user_id || '').toString().trim().toLowerCase();
            const p = (d.package_name || d.packageNameLower || d.packageName || d.item_name || '').toString().trim().toLowerCase();
            const dItemId = (d.itemId || d.catalogId || '').toString().trim().toLowerCase();
            const currentStatus = (d.status || d.orderStatus || '').toString().trim().toLowerCase();

            // Cek apakah status sudah selesai / batal
            const isFinished = finishedKeywords.some(kw => currentStatus.includes(kw));
            
            // Cek apakah status masih berjalan ('Booking', 'Pending', 'Menunggu Pembayaran', atau 'Proses')
            const isPendingOrInProgress = !isFinished || ['booking', 'pending', 'menunggu pembayaran', 'menunggu_pembayaran', 'proses', 'in_progress', 'antrian_login', 'proses_worker', 'diorder', 'diproses', 'pending_verification'].some(kw => currentStatus.includes(kw));

            const isSameUser = (u === targetUser);
            const isSameItemOrPkg = (p === targetPkg) || (Boolean(targetItemId) && (dItemId === targetItemId || targetItemId.includes(dItemId)));

            // Jika username & paket/item sama, dan status masih berjalan -> DUPLIKAT!
            return isSameUser && isSameItemOrPkg && isPendingOrInProgress;
          });

          if (isDuplicate) {
            alert("Kamu masih memiliki pesanan aktif untuk item ini dengan username tersebut yang berstatus Booking/Proses. Selesaikan pesanan sebelumnya terlebih dahulu!");
            
            setIsSubmitting(false);
            isProcessingRef.current = false;
            return; // 🛑 EKSEKUSI DIBATALKAN & KUNCI DILEPAS!
          }
        }
      } catch (err) {
        console.error("Gagal melakukan verifikasi anti-dobel order:", err);
      }
    }
    // =====================================================================

    if (activeCustomerName === 'Customer' || activeCustomerName.trim() === '' || activeCustomerName === '-') {
      alert('Error: Nama customer tidak valid (masih placeholder). Silakan lengkapi profil Anda.');
      setIsSubmitting(false);
      isProcessingRef.current = false;
      return;
    }

    const customerRoomId = `room_${activeCustomerId}`;

    try {
      // Logic below is already inside a try-catch, states are set true above
      
      // Group all items in cart into 1 single order
      let combinedGameName = cart[0].item.game_name;
      const allSameGame = cart.every(c => c.item.game_name === cart[0].item.game_name);
      if (!allSameGame) {
        combinedGameName = 'Grup Multi-Game';
      }

      const combinedPackageName = cart.length === 1
        ? `${cart[0].item.package_name} (x${cart[0].qty})`
        : `Grup Paket (${cart.length} Item: ${cart.map(c => `${c.item.package_name} x${c.qty}`).join(', ')})`;

      const itemBreakdown = cart.map(c => `- ${c.item.game_name} (${c.item.package_name}) x${c.qty} = Rp ${((c.item.price ?? 0) * c.qty)?.toLocaleString?.('id-ID')}`).join('\n');
      const combinedNote = cart.length === 1
        ? orderNote
        : `[Rincian ${cart.length} Item Dalam 1 Order Group]:\n${itemBreakdown}${orderNote ? `\n\nCatatan Tambahan: ${orderNote}` : ''}`;

      const orderCatalogId = cart[0]?.item?.id?.includes('__') ? cart[0].item.id.split('__')[0] : (cart[0]?.item?.id || '');

      const rUsername = gameUsername ? gameUsername.trim() : '';
      const rDisplayName = rUsername || 'User Roblox';
      const rAvatarUrl = 'https://tr.rbxcdn.com/30df8184051d367a8644f8d77a561111/150/150/AvatarHeadshot/Png';

      const robloxUsernames = [rUsername];
      const robloxProfiles = [] as any[];

      const hasJoko = cart.some(c => {
        const cat = (c.item.category || '').toLowerCase();
        const game = (c.item.game_name || '').toLowerCase();
        const pkg = (c.item.package_name || '').toLowerCase();
        return cat.includes('joko') || cat.includes('joki') || game.includes('joko') || game.includes('joki') || pkg.includes('joko') || pkg.includes('joki');
      });
      const giftStatus = getGiftOperatingStatus();
      const isGiftOrder = !hasJoko;
      const initialStatus = (!giftStatus.isOperatingHours && isGiftOrder) ? 'Booking' : 'PENDING_VERIFICATION';

      const jPassword = hasJoko ? gamePassword : '';
      const wNote = hasJoko ? orderNote : '';
      const customerPhone = currentUser?.phone || '081234567890';
      const exactOrderTime = Date.now();
      const exactIsoString = new Date(exactOrderTime).toISOString();

      // Single-Source UNIQUE ORDER CREATION Logic (Always create a distinct order document for repeat orders)
      const { setDoc, doc, collection, addDoc, serverTimestamp } = await import('firebase/firestore');
      const chatRef = doc(db, 'chats', customerRoomId);

      // 1. 🚨 BUAT PREDICTABLE ID: Gabungan UID + Tanggal (Tanpa Garis Miring)
      const orderDate = new Date(exactOrderTime).toLocaleDateString('id-ID').replace(/\//g, '');
      const predictableDocId = `ORD_${activeCustomerId || currentUser?.id || 'GUEST'}_${orderDate}`; 

      // Generate unique display order ID (e.g. ORD-17128391283-921)
      const uniqueDisplayId = `ORD-${exactOrderTime}-${Math.floor(100 + Math.random() * 900)}`;
      const finalOrderId = uniqueDisplayId;

      const orderPayload = {
        orderId: uniqueDisplayId,
        id: uniqueDisplayId,
        docUniqueId: predictableDocId,
        userUid: activeCustomerId || currentUser?.id || 'GUEST',
        customerId: activeCustomerId,
        customer_id: activeCustomerId,
        customerName: activeCustomerName,
        customer_name: activeCustomerName,
        isGuest: false,
        customer_phone: customerPhone,
        whatsapp: customerPhone,
        gameName: combinedGameName,
        game_name: combinedGameName,
        packageName: combinedPackageName,
        package_name: combinedPackageName,
        packageNameLower: combinedPackageName.toLowerCase(),
        price: cartTotalPrice,
        totalPrice: cartTotalPrice,
        status: initialStatus,
        orderStatus: initialStatus,
        paymentStatus: paymentMethod === 'TC' ? 'PAID' : 'UNVERIFIED',
        category: isGiftOrder ? 'gift' : 'joko',
        service_type: isGiftOrder ? 'gift' : 'joko',
        is_off_hours_order: !giftStatus.isOperatingHours && isGiftOrder,
        off_hours_note: (!giftStatus.isOperatingHours && isGiftOrder) ? 'Order masuk di luar jam 13.00-20.50 WIB (Antrean Proses)' : '',
        loginMethod: loginProvider,
        login_provider: loginProvider,
        email: activeUser.email || currentUser?.email || '',
        payment_method: paymentMethod,
        paymentMethod: paymentMethod,
        payment_proof: paymentMethod === 'TC' ? 'TONGCOINS_INSTANT_PAYMENT' : paymentProof,
        proofOfPayment: paymentMethod === 'TC' ? 'TONGCOINS_INSTANT_PAYMENT' : paymentProof,
        catalogId: orderCatalogId,
        game_username: rUsername,
        robloxUsername: rUsername,
        robloxUsernameLower: rUsername.toLowerCase(),
        robloxDisplayName: rDisplayName,
        robloxAvatarUrl: rAvatarUrl,
        game_password: jPassword,
        jokoPassword: jPassword,
        robloxPassword: jPassword,
        uangSebelumJoko: hasJoko ? initialGameMoney : '',
        initialGameMoney: hasJoko ? initialGameMoney : '',
        login_method: hasJoko ? 'Roblox Login' : 'Direct Gift',
        note: combinedNote,
        catatanWorker: combinedNote,
        workerNote: wNote,
        roblox_usernames: robloxUsernames,
        roblox_profiles: robloxProfiles,

        // 🔒 PROPERTI TIMESTAMP KUNCI MATI
        orderTimestamp: exactOrderTime,
        timestamp: exactOrderTime,
        created: exactIsoString,
        createdAt: exactIsoString,
        updated: exactIsoString,
        updatedAt: exactIsoString,
        statusUpdatedAt: exactIsoString
      };

      // 2. 🚨 ZERO-DUPLICATE ENGINE: GUNAKAN setDoc DENGAN merge: true, BUKAN addDoc
      const orderRef = doc(db, 'orders', predictableDocId);
      await setDoc(orderRef, orderPayload, { merge: true });
      console.log('Order berhasil dibuat dengan Predictable Doc ID:', predictableDocId);
      setActiveOrderDocId(predictableDocId);

      // Potong saldo TongCoins (TC) secara realtime jika metode pembayaran adalah TC
      if (paymentMethod === 'TC' && activeCustomerId && activeCustomerId !== 'GUEST') {
        try {
          const userRef = doc(db, 'users', activeCustomerId);
          const uSnap = await (await import('firebase/firestore')).getDoc(userRef);
          if (uSnap.exists()) {
            const curBal = Number(uSnap.data().tc_balance || 0);
            const nextBal = Math.max(0, curBal - cartTotalPrice);
            await setDoc(userRef, {
              tc_balance: nextBal,
              updatedAt: exactIsoString
            }, { merge: true });

            // Catat di ledger coin_transactions
            const txRef = doc(collection(db, 'coin_transactions'));
            await setDoc(txRef, {
              id: txRef.id,
              userId: activeCustomerId,
              userEmail: activeUser.email || '',
              userName: activeCustomerName,
              userPhone: customerPhone,
              type: 'PAYMENT',
              amount: -cartTotalPrice,
              orderId: predictableDocId,
              description: `Pembayaran Order #${predictableDocId.slice(-6)}: ${combinedPackageName}`,
              status: 'SUCCESS',
              paymentMethod: 'TONGCOINS',
              createdAt: exactIsoString,
              updatedAt: exactIsoString
            });
          }
        } catch (tcErr) {
          console.error('Gagal potong saldo TC:', tcErr);
        }
      }

      // Incremental catalog total sold
      if (orderCatalogId) {
        try {
          const { updateDoc, increment } = await import('firebase/firestore');
          const catalogRef = doc(db, 'catalogs', orderCatalogId);
          await updateDoc(catalogRef, {
            totalSold: increment(1)
          });
        } catch (catErr) {
          console.error('Gagal increment totalSold:', catErr);
        }
      }

      // 2. 🟢 INJEKSI AUTO CHAT SISTEM KE SUB-KOLEKSI MESSAGES ROOM
      const autoSystemText = `📦 **Form Gamepass / Order Gift**\n\nPaket: ${combinedPackageName}\nUsername Target: ${rUsername || '-'}\nTotal: Rp ${cartTotalPrice.toLocaleString('id-ID')}\nStatus: **${!giftStatus.isOperatingHours && isGiftOrder ? 'Booking (Diluar Jam Operasional 13.00-20.50 WIB - Diproses mulai pukul 13.00 WIB)' : 'Menunggu Verifikasi Pembayaran'}**`;
      
      try {
        const systemChatMessage = {
          text: autoSystemText,
          message: autoSystemText,
          senderName: 'SYSTEM ORDER',
          sender_name: 'SYSTEM ORDER',
          senderRole: 'system',
          sender_role: 'system',
          senderUid: 'SYSTEM',
          sender_id: 'system',
          roomId: customerRoomId,
          isSystemMessage: true,
          isSystem: true,
          is_system: true,
          orderId: finalOrderId,
          order_id: finalOrderId,
          orderDocId: predictableDocId,
          timestamp: exactOrderTime,
          orderTimestamp: exactOrderTime,
          createdAt: exactIsoString,
          created: exactIsoString
        };

        const msgRef = doc(collection(db, 'chats', customerRoomId, 'messages'));
        await setDoc(msgRef, {
          id: msgRef.id,
          ...systemChatMessage
        });

        // Mirror write ke collection rooms/ messages juga
        try {
          const roomMsgRef = doc(collection(db, 'rooms', customerRoomId, 'messages'));
          await setDoc(roomMsgRef, {
            id: roomMsgRef.id,
            ...systemChatMessage
          });
        } catch (_) {}

        const lastMsgText = `Form Order Joko #${finalOrderId} - Menunggu Pembayaran`;
        await setDoc(chatRef, {
          activeOrderDocId: predictableDocId,
          activeDisplayOrderId: finalOrderId,
          orderDocId: predictableDocId,
          orderId: finalOrderId,
          packageName: combinedPackageName,
          gameName: combinedGameName,
          totalPrice: cartTotalPrice,
          robloxUsername: rUsername,
          customerName: activeCustomerName,
          customerPhone: customerPhone,
          hasOrder: true,
          updatedAt: exactIsoString,
          updated: exactIsoString,
          lastMessage: lastMsgText,
          lastMessageTimestamp: exactOrderTime
        }, { merge: true });

        try {
          const roomRef = doc(db, 'rooms', customerRoomId);
          await setDoc(roomRef, {
            activeOrderDocId: predictableDocId,
            activeDisplayOrderId: finalOrderId,
            orderDocId: predictableDocId,
            orderId: finalOrderId,
            packageName: combinedPackageName,
            lastMessage: lastMsgText,
            lastMessageTimestamp: exactOrderTime,
            updatedAt: exactIsoString
          }, { merge: true });
        } catch (_) {}
      } catch (sysMsgErr) {
        console.error('Error sending automated checkout chat message:', sysMsgErr);
      }

      setCart([]);
      setShowCheckoutModal(false);
      setGameUsername('');
      setGamePassword('');
      setOrderNote('');
      setPaymentProof('');
      setOrderSuccessNotice(true);
      setActiveTab('tracking');

      setTimeout(() => setOrderSuccessNotice(false), 5000);
    } catch (err) {
      console.error('Error creating order:', err);
      alert('Terjadi kendala saat memproses pesanan. Silakan coba beberapa saat lagi.');
    } finally {
      setIsSubmitting(false);
      isProcessingRef.current = false;
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerMainRoomId || !msgInput.trim()) return;

    if (isMutedCurrently) {
      alert(`Akun Anda sedang di-mute selama 15 menit karena melakukan spam. Tersisa: ${formatCountdown(muteCountdown)}.`);
      return;
    }

    const now = Date.now();
    // Window time: 2 minutes (120,000 ms)
    const windowMs = 120000;
    const filtered = [...recentSentTimestamps, now].filter(t => now - t <= windowMs);
    setRecentSentTimestamps(filtered);

    // Anti-Spam threshold checks
    if (filtered.length >= 12) {
      // Sent >= 12 chats in 2 minutes (7 chats initial + 5 more chats during spam)
      muteUser(customerKey, 15);
      setShowSpamWarning(false);
      setRecentSentTimestamps([]);
      setMsgInput('');
      alert(`⚠️ SPAM TERDETEKSI! Anda mengirim ${filtered.length} pesan dalam kurun waktu kurang dari 2 menit.\n\nAkun Anda OTOMATIS DI-MUTE selama 15 menit.`);
      return;
    } else if (filtered.length >= 7) {
      // 7 chats threshold reached in 2 minutes
      setShowSpamWarning(true);
    }

    try {
      await sendMessage(customerMainRoomId, msgInput.trim());
      setMsgInput('');
    } catch (err: any) {
      alert("Gagal mengirim pesan: " + (err.message || 'Silakan coba lagi.'));
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedDana(true);
    setTimeout(() => setCopiedDana(false), 2000);
  };

  const getStatusBadge = (status: OrderStatus | string) => {
    const sUpper = (status || '').toUpperCase();
    if (sUpper === 'PENDING_VERIFICATION' || sUpper === 'NEW' || sUpper === 'UNVERIFIED') {
      return (
        <span className="px-2.5 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-full text-xs font-extrabold flex items-center gap-1.5 animate-pulse shadow-sm">
          ⏳ Menunggu Verifikasi Admin
        </span>
      );
    }
    switch (sUpper) {
      case 'BOOKING':
        return <span className="px-2.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-xs font-semibold flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Booking</span>;
      case 'DIORDER':
        return <span className="px-2.5 py-1 bg-blue-500/20 text-blue-300 border border-blue-500/40 rounded-full text-xs font-semibold flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Diorder</span>;
      case 'PROSES':
      case 'PROSES_WORKER':
      case 'ANTRIAN_LOGIN':
        return <span className="px-2.5 py-1 bg-purple-500/20 text-purple-300 border border-purple-500/40 rounded-full text-xs font-semibold flex items-center gap-1.5 animate-pulse"><Gamepad2 className="w-3.5 h-3.5" /> Proses</span>;
      case 'BUTUH_LOGIN_ULANG':
        return <span className="px-2.5 py-1 bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded-full text-xs font-semibold flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5 text-rose-400" /> Butuh Login Ulang (OTP)</span>;
      case 'SELESAI':
      case 'COMPLETED':
        return <span className="px-2.5 py-1 bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 rounded-full text-xs font-semibold flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Selesai</span>;
      default:
        return <span className="px-2.5 py-1 bg-slate-700 text-slate-300 rounded-full text-xs">{status}</span>;
    }
  };

  // Orders Filtering & Statistics (Derived State: displayedOrders)
  const displayedOrders = useMemo(() => {
    return myOrders.filter((order: any) => {
      if (orderSearchQuery.trim()) {
        const searchLower = orderSearchQuery.toLowerCase();
        const idMatch = (order.id || order.orderId || '').toLowerCase().includes(searchLower);
        const usernameMatch = (
          order.gameUsername || 
          order.game_username || 
          order.robloxUsername || 
          order.username || 
          order.customerName || 
          order.customer_name || 
          ''
        ).toLowerCase().includes(searchLower);
        const gameMatch = (order.game_name || order.gameName || '').toLowerCase().includes(searchLower);
        const packageMatch = (order.package_name || order.packageName || '').toLowerCase().includes(searchLower);

        if (!idMatch && !usernameMatch && !gameMatch && !packageMatch) return false;
      }

      if (orderStatusFilter !== 'ALL') {
        const s = (order.status || '').toUpperCase();
        if (orderStatusFilter === 'PENDING' && !['PENDING', 'MENUNGGU_PEMBAYARAN', 'UNPAID', 'PENDING_VERIFICATION', 'BOOKING'].includes(s)) return false;
        if (orderStatusFilter === 'ANTRIAN_LOGIN' && !['ANTRIAN_LOGIN', 'QUEUE', 'MENUNGGU_VERIFIKASI'].includes(s)) return false;
        if (orderStatusFilter === 'PROSES_WORKER' && !['PROSES_WORKER', 'PROCESSING', 'BUTUH_LOGIN_ULANG', 'PROSES'].includes(s)) return false;
        if (orderStatusFilter === 'SELESAI' && !['SELESAI', 'COMPLETED', 'SUCCESS'].includes(s)) return false;
        if (orderStatusFilter === 'BATAL' && !['BATAL', 'BATAL_TOLAK', 'CANCEL', 'REJECTED', 'CANCELED'].includes(s)) return false;
      }

      if (orderDateFilter) {
        const orderTime = order.pureTime || getPureCreationTime(order);
        if (orderTime > 0) {
          const orderDateStr = new Date(orderTime).toISOString().slice(0, 10);
          if (orderDateStr !== orderDateFilter) return false;
        } else if (order.created) {
          const orderDateStr = new Date(order.created).toISOString().slice(0, 10);
          if (orderDateStr !== orderDateFilter) return false;
        }
      }

      return true;
    });
  }, [myOrders, orderSearchQuery, orderStatusFilter, orderDateFilter]);

  const filteredOrders = displayedOrders;

  const completedOrdersCount = useMemo(() => {
    return myOrders.filter((o: any) => (o.status || '').toUpperCase() === 'SELESAI').length;
  }, [myOrders]);

  const totalSpent = useMemo(() => {
    return myOrders
      .filter((o: any) => (o.status || '').toUpperCase() === 'SELESAI')
      .reduce((sum: number, o: any) => sum + (Number(o.price) || 0), 0);
  }, [myOrders]);

  const lastOrderDateText = useMemo(() => {
    if (!myOrders || myOrders.length === 0) return 'Belum Ada';
    const latest = myOrders[0];
    const time = latest.pureTime || getPureCreationTime(latest) || (latest.created ? new Date(latest.created).getTime() : 0);
    if (time > 0) {
      return new Date(time).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return 'Baru saja';
  }, [myOrders]);

  const currentTab = activeTab as string;
  if (currentTab === 'chat') {
    return (
      <CustomerChat 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        cartTotalItems={cartTotalItems} 
      />
    );
  }

  return (
    <div className="relative min-h-screen w-full flex flex-col bg-[#0B0F19] text-white font-sans overflow-x-hidden pb-32">
      
      {/* Web Notification Banner when logged in */}
      {showNotifBanner && currentUser && typeof window !== 'undefined' && 'Notification' in window && Notification.permission !== 'granted' && (
        <>
          {/* Desktop Notification Banner */}
          <div className="hidden md:flex bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 border-b border-blue-500/30 px-5 py-3 items-center justify-between gap-4 text-xs z-40 shadow-xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 text-lg shrink-0">
                🔔
              </div>
              <div className="min-w-0">
                <span className="font-extrabold text-slate-100 text-sm block">Aktifkan Notifikasi Web Real-Time</span>
                <span className="text-xs text-slate-400 block truncate">Dapatkan pemberitahuan instan saat status pesanan joko berubah atau admin membalas pesan Anda di browser ini.</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs shadow-md transition-transform active:scale-95 cursor-pointer"
              >
                Aktifkan Sekarang
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNotifBanner(false);
                  try {
                    sessionStorage.setItem('entong_notif_dismissed_session', 'true');
                  } catch {}
                }}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs border border-slate-700 transition-all cursor-pointer"
              >
                Nanti
              </button>
            </div>
          </div>

          {/* Mobile Notification Banner */}
          <div className="flex md:hidden bg-slate-900 border-b border-blue-500/30 px-3 py-2 items-center justify-between gap-2 text-xs z-45 shadow-md">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base shrink-0">🔔</span>
              <span className="font-bold text-slate-200 text-xs truncate">Aktifkan Notifikasi Status Order</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="px-2.5 py-1 bg-blue-600 text-white font-black rounded-lg text-[11px]"
              >
                Aktifkan
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNotifBanner(false);
                  try {
                    sessionStorage.setItem('entong_notif_dismissed_session', 'true');
                  } catch {}
                }}
                className="px-2 py-1 bg-slate-800 text-slate-300 font-bold rounded-lg text-[11px] border border-slate-700"
              >
                Nanti
              </button>
            </div>
          </div>
        </>
      )}
      
      {/* 🚀 ENTONG STORE NAVBAR */}
      <header className="sticky top-0 z-[100] bg-[#0B0F19]/90 backdrop-blur-md border-b border-slate-800/80 px-4 md:px-8 py-3.5 flex items-center justify-between shadow-lg">
        {/* Brand Logo */}
        <div className="flex items-center gap-3 cursor-pointer select-none" onClick={() => setActiveTab('home')}>
          <div className="w-9 h-9 rounded-xl bg-slate-800/80 border border-slate-700/60 p-0.5 flex items-center justify-center overflow-hidden shrink-0">
            <img 
              src={storeAvatarUrl || "/logo-entong.png"} 
              alt="Entong Store Logo" 
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-black tracking-tight text-white">ENTONG</span>
              <span className="text-[10px] font-black px-1.5 py-0.5 bg-blue-600 text-white rounded tracking-widest uppercase">STORE</span>
            </div>
            <span className="text-[10px] text-slate-400 font-medium tracking-wide">Pusat Layanan Game Terpercaya</span>
          </div>
        </div>

        {/* Center Desktop Navigation (Clean without bulky background box) */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-2">
          <button
            onClick={() => setActiveTab('home')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'home' 
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30' 
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <HomeIcon className="w-3.5 h-3.5" />
            <span>Beranda</span>
          </button>
          <button
            onClick={() => { setActiveTab('catalog'); setHomeCategoryFilter('all'); }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'catalog' 
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30' 
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Produk</span>
          </button>
          <button
            onClick={() => setActiveTab('testimoni')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'testimoni' 
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30' 
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Star className="w-3.5 h-3.5 text-amber-400" />
            <span>Testimoni</span>
          </button>
          <button
            onClick={() => setActiveTab('leaderboard')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'leaderboard' 
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' 
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Leaderboard</span>
          </button>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* PWA Install Button */}
          <InstallPwaButton className="hidden sm:flex" />

          {/* Notification Bell */}
          <button
            onClick={handleEnableNotifications}
            className="p-2 bg-slate-900/90 hover:bg-slate-800 text-blue-400 border border-slate-800 hover:border-blue-500/30 rounded-xl transition-all shadow active:scale-95 flex items-center justify-center relative cursor-pointer"
            title="Aktifkan / Tes Notifikasi Web"
            aria-label="Notifikasi"
          >
            <Bell className="w-4 h-4 text-blue-400" />
            {typeof window !== 'undefined' && 'Notification' in window && Notification.permission !== 'granted' && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-blue-500 rounded-full animate-ping" />
            )}
          </button>

          {/* Cart Button */}
          {cartTotalItems > 0 && (
            <button
              onClick={() => handleRequestCheckout(true)}
              className="relative px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 border border-blue-400/40 shadow-lg shadow-blue-600/20 transition-all active:scale-95 cursor-pointer"
              title="Keranjang Belanja"
            >
              <ShoppingCart className="w-4 h-4 text-white" />
              <span className="w-4 h-4 rounded-full bg-white text-blue-900 text-[10px] font-black flex items-center justify-center">
                {cartTotalItems}
              </span>
            </button>
          )}

          {/* Auth State Button & Dropdown */}
          {currentUser ? (
            <div className="relative" ref={profileDropdownRef}>
              <button
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                className="flex items-center gap-2 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-blue-500/40 text-slate-200 rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <div className="w-6 h-6 rounded-lg bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-[11px] font-black text-blue-400">
                  {(currentUser.name || currentUser.username || 'U').charAt(0).toUpperCase()}
                </div>
                <span className="truncate max-w-[90px] sm:max-w-[120px]">{currentUser.name || currentUser.username || 'User'}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showProfileDropdown ? 'rotate-180 text-blue-400' : ''}`} />
              </button>

              {/* Profile Dropdown Box */}
              {showProfileDropdown && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-[#0F172A] border border-slate-800 rounded-2xl shadow-2xl z-[9999] p-4 text-left animate-in fade-in zoom-in-95 duration-150">
                  {/* Header Dropdown */}
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-sky-500 flex items-center justify-center text-white font-black text-base shadow-md">
                      {(currentUser.name || currentUser.username || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-white truncate">{currentUser.name || currentUser.username || 'User'}</div>
                      <div className="text-[11px] text-slate-400 truncate">{currentUser.email || `@${currentUser.username}`}</div>
                      <div className="inline-block mt-0.5 px-2 py-0.5 bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[9px] font-black rounded-md uppercase">
                        {currentUser.role || 'CUSTOMER'}
                      </div>
                    </div>
                  </div>

                  {/* List Menu Vertikal */}
                  <div className="space-y-1 mt-3">
                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                        setActiveTab('tongcoins');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/10 hover:text-amber-200 rounded-xl transition-all cursor-pointer border border-amber-500/20 bg-amber-500/5"
                    >
                      <div className="flex items-center gap-2.5">
                        <Coins className="w-4 h-4 text-amber-400" />
                        <span>TongCoins (TC)</span>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-md">
                        {typeof currentUser?.tc_balance === 'number' ? currentUser.tc_balance.toLocaleString('id-ID') : '0'} TC
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                        setActiveTab('tracking');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800 hover:text-white rounded-xl transition-all cursor-pointer"
                    >
                      <Clock className="w-4 h-4 text-blue-400" />
                      <span>Pesanan</span>
                    </button>

                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                        openChatAdmin();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800 hover:text-white rounded-xl transition-all cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 text-blue-400" />
                      <span>Chat Admin</span>
                    </button>

                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                        navigateTab('profile');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800 hover:text-white rounded-xl transition-all cursor-pointer"
                    >
                      <User className="w-4 h-4 text-blue-400" />
                      <span>Profil</span>
                    </button>

                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                        navigateTab('settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800 hover:text-white rounded-xl transition-all cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-blue-400" />
                      <span>Pengaturan</span>
                    </button>

                    <div className="h-px bg-slate-800 my-1.5" />

                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-rose-400" />
                      <span>Keluar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => setShowAuthModal(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs transition-all shadow-lg shadow-blue-500/20 active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Masuk / Daftar</span>
            </button>
          )}
        </div>
      </header>

      {/* 📢 BAR NOTIFIKASI INFORMASI REAL-TIME DARI FIRESTORE */}
      {announcementText && announcementText.trim().length > 0 && (
        <div className="w-full bg-[#0F172A] border-b border-slate-800 px-4 py-2 text-xs text-slate-300">
          <div className="flex items-center gap-2.5 overflow-hidden min-w-0 max-w-6xl mx-auto">
            <Bell className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span className="truncate text-xs font-medium text-slate-300">
              {announcementText.trim()}
            </span>
          </div>
        </div>
      )}

      {/* 🔴 STORE CLOSED BANNER REAL-TIME SYNCED WITH ADMIN PANEL */}
      {isStoreClosed && (
        <div className="w-full bg-amber-950/95 border-b border-amber-600/60 px-4 py-2.5 text-xs text-amber-200 animate-fade-in shadow-md">
          <div className="flex items-center gap-2.5 max-w-6xl mx-auto">
            <div className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
              <Clock className="w-3.5 h-3.5 animate-pulse" />
            </div>
            <div className="flex-1 min-w-0 flex items-center gap-2">
              <span className="px-2 py-0.5 bg-rose-600 text-white font-black text-[9px] rounded uppercase shrink-0">
                🔴 TOKO TUTUP
              </span>
              <span className="truncate text-xs font-semibold text-amber-200">
                {storeClosedNoticeText?.trim() || `Toko sedang tutup. Buka kembali pukul ${String(storeOpenHour || 9).padStart(2, '0')}:00 - ${String(storeCloseHour || 23).padStart(2, '0')}:00 WIB`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 w-full mx-auto min-h-0 relative max-w-5xl p-4 md:p-6 pb-28 md:pb-12">
        
        {/* Success Toast Notice */}
        {orderSuccessNotice && (
          <div className="mb-6 p-4 bg-blue-900/80 border border-blue-500 rounded-2xl text-white text-xs font-semibold flex items-center justify-between shadow-xl animate-bounce">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-blue-400" />
              <span>Pesanan Anda berhasil dibuat! Tim Admin Entong Store siap memproses secepat kilat.</span>
            </div>
            <button onClick={() => setOrderSuccessNotice(false)} className="text-white font-bold p-1">✕</button>
          </div>
        )}

        {/* ============================================================== */}
        {/* 🔥 0. LANDING PAGE UTAMA (BERANDA / HOME - RIERBUX DARK BLUE) */}
        {/* ============================================================== */}
        {activeTab === 'home' && (
          <div className="space-y-10 animate-fade-in">
            
            {/* HERO SECTION (ENTONG STORE EXCLUSIVE BRANDING) */}
            <div className="relative pt-4 sm:pt-8 pb-3 text-center max-w-4xl mx-auto space-y-6">

              
              {/* Headline Teks */}
              <div className="space-y-2">
                <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-white leading-none">
                  Entong <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-sky-400 to-indigo-400">Store</span>
                </h1>
                <p className="text-sm sm:text-lg md:text-xl font-semibold text-slate-300 tracking-wide max-w-2xl mx-auto">
                  Seluruh Kebutuhan Robloxmu Ada Disini
                </p>
              </div>

              {/* 4 Feature Highlights */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1">
                <span className="px-4 py-2 rounded-xl bg-[#0F172A] border border-slate-800 text-slate-200 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm hover:border-blue-500/40 transition-colors">
                  <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" /> Terpercaya
                </span>
                <span className="px-4 py-2 rounded-xl bg-[#0F172A] border border-slate-800 text-slate-200 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm hover:border-amber-500/40 transition-colors">
                  <Zap className="w-4 h-4 text-amber-400 shrink-0" /> Proses Cepat
                </span>
                <span className="px-4 py-2 rounded-xl bg-[#0F172A] border border-slate-800 text-slate-200 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm hover:border-rose-500/40 transition-colors">
                  <Flame className="w-4 h-4 text-rose-400 shrink-0" /> Ribuan Transaksi
                </span>
                <span className="px-4 py-2 rounded-xl bg-[#0F172A] border border-slate-800 text-slate-200 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm hover:border-emerald-500/40 transition-colors">
                  <Headphones className="w-4 h-4 text-emerald-400 shrink-0" /> Admin Ramah
                </span>
              </div>

              {/* Beli Sekarang CTA Button */}
              <div className="pt-2 sm:pt-3">
                <button
                  id="hero-order-joko-btn"
                  onClick={() => setActiveTab('catalog')}
                  className="px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-black text-base sm:text-lg rounded-2xl shadow-xl shadow-blue-600/30 transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-3 mx-auto border border-blue-400/40 cursor-pointer"
                >
                  <ShoppingBag className="w-5 h-5" />
                  <span>Beli Sekarang</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* STATISTIK TOKO SECTION */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto">
              <div className="bg-slate-900/80 border border-slate-800 hover:border-blue-500/40 rounded-2xl p-5 text-center transition-all shadow-lg hover:shadow-blue-500/5">
                <div className="text-3xl sm:text-4xl font-black text-blue-400 mb-1">
                  {(6427 + totalOrders).toLocaleString('id-ID')}+
                </div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Total Pesanan Selesai
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-800 hover:border-blue-500/40 rounded-2xl p-5 text-center transition-all shadow-lg hover:shadow-blue-500/5">
                <div className="text-3xl sm:text-4xl font-black text-blue-400 mb-1">
                  {totalReviews.toLocaleString('id-ID')}+
                </div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Total Ulasan Pelanggan
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-800 hover:border-blue-500/40 rounded-2xl p-5 text-center transition-all shadow-lg hover:shadow-blue-500/5">
                <div className="flex items-center justify-center gap-1.5 text-3xl sm:text-4xl font-black text-amber-400 mb-1">
                  <Star className="w-7 h-7 fill-amber-400 text-amber-400" />
                  <span>{rating ? Number(rating).toFixed(1) : '4.9'}</span>
                  <span className="text-base text-slate-500 font-bold self-end mb-1">/ 5.0</span>
                </div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Rating Kepuasan Toko
                </div>
              </div>
            </div>

            {/* TRANSAKSI SUKSES TERBARU SECTION */}
            <div className="max-w-4xl mx-auto space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping" />
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    ⚡ Transaksi Sukses Terbaru
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">Realtime Update</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {recentTransactions.map((tx: any, idx: number) => {
                  const maskedName = maskCustomerName(tx.customer_name || tx.customerName || tx.userName || tx.robloxUsername || 'Pelanggan');
                  const gameTitle = tx.game_name || tx.gameName || tx.gameTitle || 'Roblox';
                  const pkgName = tx.package_name || tx.packageName || tx.title || 'Layanan Game / Robux';
                  const priceVal = tx.price || tx.totalPrice || 50000;
                  
                  return (
                    <div 
                      key={tx.id || `tx-${idx}`}
                      className="bg-slate-900/90 border border-slate-800/90 hover:border-blue-500/40 rounded-2xl p-4 transition-all shadow-md flex flex-col justify-between space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-xs font-black text-blue-400 shrink-0">
                            {maskedName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-200 truncate">{maskedName}</div>
                            <div className="text-[10px] text-slate-400 truncate">{gameTitle}</div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[9px] font-black rounded-md uppercase shrink-0">
                          SUKSES
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between pt-2 border-t border-slate-800/60 text-xs">
                        <span className="text-slate-300 font-medium truncate max-w-[130px]" title={pkgName}>
                          {pkgName}
                        </span>
                        <span className="font-mono font-black text-blue-400 shrink-0">
                          Rp {Number(priceVal).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PRODUCT SHOWCASE SECTION */}
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Flame className="w-5 h-5 text-amber-400" />
                    <h2 className="text-xl font-black text-white tracking-wide">
                      Produk & Layanan Terpopuler
                    </h2>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Pilihan item game & joko paling banyak diorder hari ini
                  </p>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-xl self-start">
                  <button
                    onClick={() => setHomeCategoryFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${homeCategoryFilter === 'all' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    Semua
                  </button>
                  <button
                    onClick={() => setHomeCategoryFilter('gift')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${homeCategoryFilter === 'gift' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    Roblox & Gift
                  </button>
                  <button
                    onClick={() => setHomeCategoryFilter('joko')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${homeCategoryFilter === 'joko' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    Joko
                  </button>
                </div>
              </div>

              {/* PRODUCT GRID (TOP 3) */}
              {isProductsLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 animate-pulse">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 h-64 space-y-3 flex flex-col justify-between">
                      <div className="w-full h-32 bg-slate-800 rounded-xl" />
                      <div className="space-y-2">
                        <div className="h-3 bg-slate-800 rounded w-1/3" />
                        <div className="h-4 bg-slate-800 rounded w-3/4" />
                      </div>
                      <div className="h-8 bg-slate-800 rounded-xl w-full" />
                    </div>
                  ))}
                </div>
              ) : filteredTopProducts.length === 0 ? (
                <div className="text-center py-12 bg-slate-900 rounded-2xl border border-slate-800 p-6 max-w-md mx-auto">
                  <Gamepad2 className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                  <h4 className="text-sm font-bold text-slate-300">Belum ada katalog item yang ditambahkan.</h4>
                  <p className="text-xs text-slate-500 mt-1">Katalog produk untuk kategori ini belum tersedia.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {filteredTopProducts.map((item, itIdx) => {
                    const isGiftProduct = isProductGift(item.rawGame || item) || item.category === 'gift';
                    const isGiftCurrentlyClosed = isGiftProduct && isGiftClosedTime();

                    return (
                    <div
                      key={item.id ? `top-prod-${item.id}-${itIdx}` : `top-prod-${itIdx}`}
                      onClick={() => handleSelectProductFromHome(item)}
                      className="group bg-slate-900 border border-slate-800 hover:border-blue-500/60 rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-blue-500/10 transition-all flex flex-col justify-between cursor-pointer"
                    >
                      {/* Image Thumbnail - Full Cover without padding */}
                      <div className="relative h-40 w-full overflow-hidden bg-slate-950 rounded-t-2xl">
                        <img
                          src={item.img}
                          alt={item.title}
                          className="w-full h-40 object-cover rounded-t-2xl group-hover:scale-105 transition-transform duration-300"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent opacity-80 pointer-events-none" />
                        
                        {/* Populer Badge */}
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 bg-blue-600 text-white text-[10px] font-black tracking-wide rounded-lg uppercase shadow-md flex items-center gap-1 z-10">
                          <span>👑</span> {item.tag}
                        </span>

                        {/* Gift Closed or Process Badge */}
                        {isGiftCurrentlyClosed ? (
                          <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 bg-rose-950/90 border border-rose-700/60 text-rose-400 text-[10px] font-black rounded-lg uppercase tracking-wider backdrop-blur-sm shadow-md z-10">
                            🔴 Buka {GIFT_OPERATIONAL_HOURS}
                          </span>
                        ) : (
                          <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 bg-slate-950/80 border border-slate-800 text-blue-300 text-[10px] font-bold rounded-md backdrop-blur-sm z-10">
                            {item.badge}
                          </span>
                        )}
                      </div>

                      {/* Content */}
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div>
                          <span className="text-[10px] text-blue-400 font-extrabold uppercase tracking-wider block">
                            {item.game}
                          </span>
                          <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug mt-0.5">
                            {item.title}
                          </h3>
                        </div>

                        <div className="pt-2.5 border-t border-slate-800/80 space-y-2.5">
                          <div className="flex items-baseline justify-between">
                            <div>
                              {item.originalPrice && item.originalPrice > item.price && (
                                <span className="text-[10px] text-slate-500 line-through block font-mono">
                                  Rp {item.originalPrice.toLocaleString('id-ID')}
                                </span>
                              )}
                              <span className="text-base font-black text-blue-400 font-mono">
                                Rp {item.price.toLocaleString('id-ID')}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-bold bg-slate-800/60 px-2 py-0.5 rounded-md border border-slate-700/40">
                              🔥 {item.sold}+ Terjual
                            </span>
                          </div>

                          {isGiftCurrentlyClosed ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectProductFromHome(item);
                              }}
                              className="w-full py-2.5 bg-rose-950/60 hover:bg-rose-900/60 border border-rose-800/60 text-rose-400 rounded-xl text-xs font-black transition-all shadow-md active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              🔴 GIFT TUTUP ({GIFT_OPERATIONAL_HOURS})
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectProductFromHome(item);
                              }}
                              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-blue-600/20 active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              Beli Sekarang <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* WHY CHOOSE ENTONG STORE */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
              <div className="text-center max-w-xl mx-auto space-y-1">
                <h3 className="text-lg sm:text-xl font-black text-white">
                  Kenapa Harus Memilih Entong Store?
                </h3>
                <p className="text-xs text-slate-400">
                  Komitmen kami memberikan pengalaman belanja item & joko game terbaik dan teraman.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800/80 hover:border-blue-500/40 transition-all space-y-2.5 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold">
                    <Zap className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-extrabold text-white">Proses Super Kilat</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">Pesanan Anda langsung diproses secara instan hanya dalam waktu 5-15 menit.</p>
                </div>

                <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800/80 hover:border-blue-500/40 transition-all space-y-2.5 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-extrabold text-white">Live Chat Real-Time</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">Layanan bantuan pelanggan siap sedia membantu Anda via chat interaktif 24/7.</p>
                </div>

                <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800/80 hover:border-blue-500/40 transition-all space-y-2.5 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-extrabold text-white">Pembayaran Lengkap</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">Mendukung QRIS instan dari semua E-Wallet (DANA, OVO, GoPay, ShopeePay) & Bank.</p>
                </div>
              </div>
            </div>

            {/* TESTIMONI PREVIEW BANNER */}
            <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-slate-950 border border-blue-900/40 rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
              <div className="space-y-1 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-1 text-amber-400">
                  <Star className="w-4 h-4 fill-amber-400" />
                  <Star className="w-4 h-4 fill-amber-400" />
                  <Star className="w-4 h-4 fill-amber-400" />
                  <Star className="w-4 h-4 fill-amber-400" />
                  <Star className="w-4 h-4 fill-amber-400" />
                  <span className="text-xs font-extrabold text-white ml-1.5">4.9 / 5.0 Rating Pelanggan</span>
                </div>
                <h4 className="text-sm font-black text-white">Sudah Dipercaya Lebih Dari 10.000+ Gamers</h4>
                <p className="text-xs text-slate-400">Lihat bukti kepuasan dan testimoni asli langsung dari pembeli kami.</p>
              </div>

              <button
                onClick={() => setActiveTab('testimoni')}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-extrabold transition-all shadow-md shrink-0 flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                Lihat Semua Ulasan <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* PWA INSTALLATION BANNER (SINGLE CLEAN CARD) */}
            <PwaInstallPrompt />

          </div>
        )}

        {/* 1. PESANAN / TRACKING TAB (ORDERS GRID) */}
        {activeTab === 'tracking' && (
          <div className="space-y-6 max-w-7xl mx-auto pb-16 animate-fade-in px-4">
            {/* Header Pesanan */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-white">Daftar Riwayat Pesanan</h1>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Pantau proses pengerjaan dan status transaksi joko game & layanan Entong Store.
                </p>
              </div>
              <button
                onClick={() => navigateTab('catalog')}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-red-600/20 shrink-0 w-fit cursor-pointer active:scale-95 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Order Paket Baru</span>
              </button>
            </div>

            {/* Toolbar Filter & Search */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                {/* Search Bar (Span 6 on LG) */}
                <div className="lg:col-span-6 relative">
                  <input
                    type="text"
                    value={orderSearchQuery}
                    onChange={e => setOrderSearchQuery(e.target.value)}
                    placeholder="Cari ID pesanan, username game, atau paket..."
                    className="w-full bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl pl-9 pr-8 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none transition"
                  />
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  {orderSearchQuery && (
                    <button 
                      onClick={() => setOrderSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Status Dropdown (Span 3 on LG) */}
                <div className="lg:col-span-3">
                  <select
                    value={orderStatusFilter}
                    onChange={e => setOrderStatusFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-red-500 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none transition font-medium cursor-pointer"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="PENDING">Menunggu Pembayaran</option>
                    <option value="ANTRIAN_LOGIN">Antrian Login</option>
                    <option value="PROSES_WORKER">Sedang Diproses</option>
                    <option value="SELESAI">Selesai</option>
                    <option value="BATAL">Dibatalkan</option>
                  </select>
                </div>

                {/* Date Filter (Span 3 on LG) */}
                <div className="lg:col-span-3 flex items-center gap-2">
                  <input
                    type="date"
                    value={orderDateFilter}
                    onChange={e => setOrderDateFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-red-500 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none transition cursor-pointer [color-scheme:dark]"
                  />
                  {orderDateFilter && (
                    <button
                      onClick={() => setOrderDateFilter('')}
                      title="Reset filter tanggal"
                      className="p-2.5 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 rounded-xl text-xs transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Status summary */}
              <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                <span>Menampilkan <strong>{filteredOrders.length}</strong> dari <strong>{myOrders.length}</strong> pesanan</span>
                {(orderSearchQuery || orderStatusFilter !== 'ALL' || orderDateFilter) && (
                  <button
                    onClick={() => {
                      setOrderSearchQuery('');
                      setOrderStatusFilter('ALL');
                      setOrderDateFilter('');
                    }}
                    className="text-red-400 hover:underline font-semibold cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            </div>

            {/* Orders Grid (3 Columns on Desktop, 1 on Mobile) */}
            {filteredOrders.length === 0 ? (
              <div className="text-center py-16 bg-slate-900 rounded-3xl border border-slate-800 p-8 shadow-xl">
                <Gamepad2 className="w-12 h-12 text-slate-700 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-300">Tidak Ada Pesanan Ditemukan</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {myOrders.length === 0 
                    ? "Kamu belum memiliki riwayat pesanan. Silakan pilih paket game di katalog dan mulai order sekarang!"
                    : "Tidak ada pesanan yang sesuai dengan filter pencarian Anda."}
                </p>
                {myOrders.length === 0 ? (
                  <button
                    onClick={() => navigateTab('catalog')}
                    className="mt-5 px-6 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-red-600/20 cursor-pointer"
                  >
                    Buka Katalog Game
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setOrderSearchQuery('');
                      setOrderStatusFilter('ALL');
                      setOrderDateFilter('');
                    }}
                    className="mt-4 px-4 py-2 bg-slate-950 hover:bg-slate-800 text-slate-300 font-bold rounded-xl text-xs border border-slate-800 cursor-pointer"
                  >
                    Hapus Filter
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {filteredOrders.map((order: any, idx: number) => {
                  const uniqueKey = order.docUniqueId || order.firestoreId || `${order.id || order.orderId || 'ord'}-${idx}`;
                  const displayId = order.orderId || (order.id?.startsWith('ORD-') ? order.id : `#${order.id?.substring(0, 8)}`);
                  const rawPureTime = order.pureTime || getPureCreationTime(order);
                  const orderDateStr = rawPureTime > 0 
                    ? new Date(rawPureTime).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':')
                    : (order.created ? new Date(order.created).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');

                  return (
                    <div 
                      key={uniqueKey} 
                      className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-lg flex flex-col justify-between relative overflow-hidden transition-all group"
                    >
                      {/* Top Row: ID & Waktu */}
                      <div>
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[11px] font-mono font-bold text-slate-400 truncate">
                              ID: {displayId}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyOrderId(displayId);
                              }}
                              title="Salin ID Pesanan"
                              className="p-1 hover:text-white text-slate-500 rounded transition cursor-pointer"
                            >
                              {copiedOrderId === displayId ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {copiedOrderId === displayId && (
                              <span className="text-[10px] font-bold text-emerald-400 animate-pulse">Salin!</span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500 font-medium shrink-0">
                            {orderDateStr}
                          </span>
                        </div>

                        {/* Price & Status Pill */}
                        <div className="flex items-center justify-between gap-2 mt-3">
                          <div>
                            <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-medium">Total Biaya</span>
                            <span className="text-base font-black text-white">
                              Rp {(order.price || 0).toLocaleString('id-ID')}
                            </span>
                          </div>
                          <div>
                            {getStatusBadge(order.status)}
                          </div>
                        </div>

                        {/* Detail: Game & Paket */}
                        <div className="flex items-center gap-3 py-3 my-3 bg-slate-950/60 rounded-xl px-3 border border-slate-800/60">
                          <div className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700/50 flex items-center justify-center text-red-400 shrink-0">
                            <Gamepad2 className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold text-slate-400 truncate uppercase tracking-wider">
                              {order.game_name || 'Game'}
                            </div>
                            <div className="text-xs sm:text-sm font-black text-white truncate">
                              {order.package_name || 'Paket Layanan'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Footer: Stepper & Button Detail */}
                      <div className="space-y-3 pt-2">
                        {/* Interactive mini progress bar */}
                        {(() => {
                          const statusUpper = (order.status || '').toUpperCase();
                          const isCanceled = ['BATAL', 'BATAL_TOLAK', 'CANCEL', 'REJECTED'].includes(statusUpper);
                          if (isCanceled) {
                            return (
                              <div className="p-2 bg-red-950/40 border border-red-500/30 rounded-xl text-[11px] text-red-400 text-center font-bold">
                                ❌ Pesanan Dibatalkan
                              </div>
                            );
                          }

                          let activeStep = 0;
                          if (statusUpper === 'BOOKING') activeStep = 0;
                          else if (statusUpper === 'DIORDER') activeStep = 1;
                          else if (['PROSES', 'PROSES_WORKER', 'ANTRIAN_LOGIN', 'BUTUH_LOGIN_ULANG'].includes(statusUpper)) activeStep = 2;
                          else if (['SELESAI', 'COMPLETED'].includes(statusUpper)) activeStep = 3;

                          const stepLabels = ['Booking', 'Diorder', 'Proses', 'Selesai'];

                          return (
                            <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800/80">
                              <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mb-1.5">
                                <span>Tahapan</span>
                                <span className="text-red-400 font-extrabold">{stepLabels[activeStep]} ({activeStep + 1}/4)</span>
                              </div>
                              <div className="grid grid-cols-4 gap-1.5">
                                {[0, 1, 2, 3].map(sIdx => (
                                  <div 
                                    key={sIdx}
                                    className={`h-1.5 rounded-full transition-all ${
                                      sIdx <= activeStep ? 'bg-red-500' : 'bg-slate-800'
                                    }`} 
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Full-width Button */}
                        <button
                          onClick={() => setSelectedOrderDetail(order)}
                          className="w-full py-2.5 px-4 bg-slate-950 hover:bg-red-600 text-slate-200 hover:text-white border border-slate-800 hover:border-red-500 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer group/btn"
                        >
                          <span>Lihat Detail</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 2. CATALOG TAB */}
        {activeTab === 'catalog' && (
          <div className="space-y-4 pb-16 overflow-y-auto px-4 py-2">
            <Catalog 
              onAddToCart={addToCart} 
              cart={cart} 
              onViewCart={() => handleRequestCheckout(true)}
              onBuyNow={handleBuyNowItem}
              selectedGameId={selectedCatalogIdForView}
              onClearSelectedGame={() => setSelectedCatalogIdForView(null)}
            />
          </div>
        )}

        {/* TESTIMONI TAB */}
        {activeTab === 'testimoni' && (
          <div className="space-y-4 pb-16 overflow-y-auto px-4 py-2">
            <ReviewsSection />
          </div>
        )}

        {/* LEADERBOARD TAB */}
        {activeTab === 'leaderboard' && (
          <div className="space-y-4 pb-16 overflow-y-auto px-4 py-2">
            <LeaderboardSection />
          </div>
        )}

        {/* TONGCOINS (TC) TAB */}
        {activeTab === 'tongcoins' && (
          <div className="space-y-4 pb-16 overflow-y-auto px-4 py-2">
            <TongCoinsPage 
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenAuthModal={() => setShowAuthModal(true)}
            />
          </div>
        )}

        {/* PROFIL TAB (PROFILE DASHBOARD) */}
        {activeTab === 'profile' && (
          <div className="space-y-6 max-w-4xl mx-auto pb-16 animate-fade-in px-4">
            {!currentUser ? (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
                <div className="w-16 h-16 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center mx-auto text-blue-400">
                  <User className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-black text-white">Akun Pelanggan Entong Store</h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                  Silakan masuk dengan akun Google atau email Anda untuk melihat profil, memantau riwayat pesanan, dan mengumpulkan peringkat belanja.
                </p>
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm shadow-xl shadow-blue-600/30 transition active:scale-95 cursor-pointer"
                >
                  Masuk / Daftar Akun
                </button>
              </div>
            ) : (
              <>
                {/* 1. KARTU PROFIL UTAMA (bg-slate-900, Tanpa badge sultan) */}
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left min-w-0">
                      {/* Avatar Dynamic */}
                      <div className="relative group shrink-0">
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-slate-950 border-2 border-slate-700/80 overflow-hidden flex items-center justify-center text-white font-black text-3xl shadow-xl">
                          {currentUser?.avatar || (currentUser as any)?.photoURL ? (
                            <img 
                              src={optimizeGoogleAvatarUrl(currentUser?.avatar || (currentUser as any)?.photoURL)} 
                              alt="Avatar" 
                              className="w-full h-full object-cover" 
                            />
                          ) : (
                            <span className="text-slate-400">{(currentUser?.name || currentUser?.username || 'U').charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <label 
                          title="Ganti Foto Profil"
                          className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-bold rounded-2xl cursor-pointer"
                        >
                          <Camera className="w-4 h-4 mb-0.5 text-slate-200" />
                          <span>Ganti</span>
                          <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            onChange={async e => {
                              const file = e.target.files?.[0];
                              if (file && currentUser?.id) {
                                try {
                                  const newAvatarUrl = await handleUploadAvatar(file, currentUser.id);
                                  if (typeof setCurrentUser === 'function') {
                                    setCurrentUser({ ...currentUser, avatar: newAvatarUrl, photoURL: newAvatarUrl });
                                  }
                                } catch (err) {
                                  console.error("Error uploading avatar:", err);
                                  alert("Gagal mengunggah foto profil. Silakan coba lagi.");
                                }
                              }
                            }}
                          />
                        </label>
                      </div>

                      {/* Detail Nama & Tanggal Gabung */}
                      <div className="min-w-0 flex-1">
                        <h2 className="text-xl sm:text-2xl font-black text-white truncate">
                          {currentUser?.name || currentUser?.username || 'Pelanggan Entong Store'}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-400 mt-1 truncate">
                          {currentUser?.email ? currentUser.email : `@${currentUser?.username || 'user'}`}
                        </p>
                        <p className="text-xs text-slate-500 mt-1.5 font-medium">
                          Gabung sejak {currentUser?.created || (currentUser as any)?.createdAt ? new Date(currentUser.created || (currentUser as any).createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Baru saja'}
                        </p>
                      </div>
                    </div>

                    {/* Tombol Pengaturan */}
                    <button
                      onClick={() => navigateTab('settings')}
                      className="px-4 py-2.5 bg-slate-950 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-700/80 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm shrink-0 active:scale-95 cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-slate-400" />
                      <span>Pengaturan Akun</span>
                    </button>
                  </div>

                  {/* 🌟 KARTU / WIDGET SALDO TONGCOINS (TC) - POSISI PALING ATAS */}
                  <div className="mt-6 bg-gradient-to-r from-emerald-950/70 via-slate-950 to-teal-950/50 border border-emerald-500/40 rounded-2xl p-4 sm:p-5 shadow-lg relative overflow-hidden">
                    <div className="absolute right-0 top-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                            <Coins className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300">SALDO TONGCOINS</span>
                          <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 text-[9px] font-bold rounded border border-emerald-500/30">1 TC = Rp 1</span>
                        </div>
                        <div className="flex items-baseline gap-2 pt-1">
                          <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-white">
                            {(Number(currentUser?.tc_balance) || 0).toLocaleString('id-ID')}
                          </span>
                          <span className="text-base font-black text-emerald-400">TC</span>
                          <span className="text-xs text-slate-400 font-mono">
                            (Rp {(Number(currentUser?.tc_balance) || 0).toLocaleString('id-ID')})
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:self-center">
                        <button
                          onClick={() => setActiveTab('tongcoins')}
                          className="flex-1 sm:flex-initial px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-[#0a101b] font-black rounded-xl text-xs transition shadow-md shadow-emerald-500/20 active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5 text-[#0a101b]" />
                          <span>Top Up TC</span>
                        </button>
                        <button
                          onClick={() => setActiveTab('tongcoins')}
                          className="px-3.5 py-2 bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/30 hover:border-emerald-400/60 text-emerald-300 text-xs font-bold rounded-xl transition active:scale-95 flex items-center gap-1 cursor-pointer"
                        >
                          <span>Riwayat & Dompet</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 2. BARIS STATISTIK (3 KOLOM) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-8">
                    {/* Kolom 1: Total Pesanan Selesai */}
                    <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Pesanan Selesai</span>
                        <span className="text-xl font-black text-white mt-1 block">{completedOrdersCount} Pesanan</span>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                    </div>

                    {/* Kolom 2: Total Transaksi */}
                    <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Transaksi</span>
                        <span className="text-xl font-black text-blue-400 mt-1 block">Rp {totalSpent.toLocaleString('id-ID')}</span>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                        <Coins className="w-5 h-5" />
                      </div>
                    </div>

                    {/* Kolom 3: Pesanan Terakhir */}
                    <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Pesanan Terakhir</span>
                        <span className="text-base sm:text-lg font-bold text-slate-200 mt-1 block truncate">{lastOrderDateText}</span>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                        <Clock className="w-5 h-5" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. BANNER LEADERBOARD (Tombol Lebar Biru Terang) */}
                <button
                  onClick={() => navigateTab('leaderboard')}
                  className="w-full py-4 px-6 bg-blue-600 hover:bg-blue-500 text-white font-black text-sm sm:text-base rounded-2xl shadow-xl shadow-blue-600/25 transition-all flex items-center justify-center gap-3 cursor-pointer active:scale-[0.99] group"
                >
                  <Trophy className="w-5 h-5 text-amber-300 group-hover:scale-110 transition-transform" />
                  <span>🏆 Lihat Leaderboard & Peringkat Belanja</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </button>

                {/* Kartu Bantuan & Sesi Akun */}
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-center sm:text-left">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                      <Headphones className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Butuh Bantuan Kendala Akun?</div>
                      <div className="text-xs text-slate-400">Tim Customer Care Entong Store siap membantu 24/7.</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <a
                      href="https://www.sientong.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition shadow-md"
                    >
                      <img src="https://upload.wikimedia.org/wikipedia/commons/6/6b/WhatsApp.svg" alt="WA" className="w-4 h-4" />
                      <span>Chat CS Sientong</span>
                    </a>
                    <button
                      onClick={logout}
                      className="px-4 py-2.5 bg-slate-950 hover:bg-slate-800 text-red-400 hover:text-red-300 border border-red-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Keluar</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="max-w-4xl mx-auto pb-16 animate-fade-in px-4">
            <CustomerSettings onBack={() => navigateTab('profile')} />
          </div>
        )}
      </main>

      {/* SHOPPING CART & DYNAMIC CHECKOUT MODAL */}
      {showCheckoutModal && (
        <CheckoutModal
          onClose={() => setShowCheckoutModal(false)}
          cart={cart}
          cartTotalPrice={cartTotalPrice}
          updateCartQty={updateCartQty}
          removeFromCart={removeFromCart}
          gameUsername={gameUsername}
          setGameUsername={setGameUsername}
          gamePassword={gamePassword}
          setGamePassword={setGamePassword}
          initialGameMoney={initialGameMoney}
          setInitialGameMoney={setInitialGameMoney}
          orderNote={orderNote}
          setOrderNote={setOrderNote}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          qrisImageUrl={qrisImageUrl}
          danaNumber={danaNumber}
          danaName={danaName}
          paymentProof={paymentProof}
          setPaymentProof={setPaymentProof}
          onSubmit={handleCheckoutSubmit}
          isSubmitting={isSubmitting}
          setShowQrisExpand={setShowQrisExpand}
          currentUser={currentUser}
          onOpenTongCoins={() => setActiveTab('tongcoins')}
        />
      )}

      {/* RULES AGREEMENT INTERCEPTOR MODAL */}
      <RulesAgreementModal
        isOpen={showRulesModal}
        onClose={() => {
          setShowRulesModal(false);
          setPendingBuyItem(null);
        }}
        onAgree={handleAgreeRules}
      />

      {/* ORDER DETAIL POPUP MODAL */}
      {selectedOrderDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 p-5 sm:p-6 rounded-3xl max-w-lg w-full text-left shadow-2xl relative max-h-[90vh] overflow-y-auto space-y-5 animate-in zoom-in-95 duration-200">
            {/* Header Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-red-600/10 border border-red-500/30 flex items-center justify-center text-red-500 shrink-0">
                  <Gamepad2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-white font-black text-sm uppercase tracking-wide truncate">
                    Detail Pesanan
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[11px] font-mono text-slate-400">
                      ID: {selectedOrderDetail.orderId || (selectedOrderDetail.id?.startsWith('ORD-') ? selectedOrderDetail.id : `#${selectedOrderDetail.id?.substring(0, 8)}`)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyOrderId(selectedOrderDetail.orderId || selectedOrderDetail.id)}
                      className="p-1 text-slate-500 hover:text-white rounded cursor-pointer"
                      title="Salin ID"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedOrderDetail(null)}
                className="p-1.5 text-slate-400 hover:text-white bg-slate-950 hover:bg-slate-800 rounded-xl border border-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Game & Package Card */}
            <div className="bg-slate-950 border border-slate-800 p-4 rounded-2xl flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-red-400 block tracking-wider">
                  {selectedOrderDetail.game_name || 'Game'}
                </span>
                <h4 className="text-base font-black text-white truncate">
                  {selectedOrderDetail.package_name || 'Paket Joko'}
                </h4>
              </div>
              <div className="shrink-0">
                {getStatusBadge(selectedOrderDetail.status)}
              </div>
            </div>

            {/* Stepper Progress */}
            {(() => {
              const statusUpper = (selectedOrderDetail.status || '').toUpperCase();
              const isCanceled = ['BATAL', 'BATAL_TOLAK', 'CANCEL', 'REJECTED'].includes(statusUpper);
              if (isCanceled) {
                return (
                  <div className="p-3 bg-red-950/40 border border-red-500/30 rounded-2xl text-xs text-red-400 text-center font-bold">
                    ❌ Pesanan Dibatalkan
                  </div>
                );
              }

              let activeStep = 0;
              if (statusUpper === 'BOOKING') activeStep = 0;
              else if (statusUpper === 'DIORDER') activeStep = 1;
              else if (['PROSES', 'PROSES_WORKER', 'ANTRIAN_LOGIN', 'BUTUH_LOGIN_ULANG'].includes(statusUpper)) activeStep = 2;
              else if (['SELESAI', 'COMPLETED'].includes(statusUpper)) activeStep = 3;

              const steps = [
                { label: 'Booking', desc: 'Pesanan Dibuat' },
                { label: 'Diorder', desc: 'Diproses Admin' },
                { label: 'Proses', desc: 'Dalam Pengerjaan' },
                { label: 'Selesai', desc: 'Pesanan Selesai' }
              ];

              return (
                <div className="p-4 bg-slate-950/90 rounded-2xl border border-slate-800">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-3">
                    <span className="text-slate-400 text-[11px] uppercase font-bold">Tahapan Pengerjaan</span>
                    <span className="text-xs text-red-400 font-extrabold">
                      {steps[activeStep]?.label} ({activeStep + 1}/{steps.length})
                    </span>
                  </div>

                  {/* Stepper points */}
                  <div className="grid grid-cols-4 gap-2 relative">
                    {steps.map((step, sIdx) => {
                      const isPassed = sIdx < activeStep;
                      const isCurrent = sIdx === activeStep;
                      return (
                        <div key={sIdx} className="flex flex-col items-center text-center">
                          <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold transition-all shadow-sm ${
                            isPassed 
                              ? 'bg-emerald-500 text-slate-950 font-black' 
                              : isCurrent 
                              ? 'bg-red-600 text-white ring-4 ring-red-500/20' 
                              : 'bg-slate-800 text-slate-500 border border-slate-700'
                          }`}>
                            {isPassed ? '✓' : sIdx + 1}
                          </div>
                          <span className={`text-[10px] mt-1.5 font-bold truncate max-w-full ${
                            isCurrent ? 'text-red-400 font-black' : isPassed ? 'text-slate-300' : 'text-slate-500'
                          }`}>
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Detail Grid Information */}
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-800">
                <span className="text-slate-400">Total Harga</span>
                <span className="font-black text-red-400 text-sm">
                  Rp {(selectedOrderDetail.price || 0).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-800">
                <span className="text-slate-400">Metode Pembayaran</span>
                <span className="font-semibold text-slate-200 uppercase">
                  {selectedOrderDetail.payment_method || 'QRIS'}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-800">
                <span className="text-slate-400">Worker Bertugas</span>
                <span className="font-semibold text-slate-200">
                  {selectedOrderDetail.worker_name || 'Menunggu Penugasan Worker'}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-800">
                <span className="text-slate-400">Metode Login Akun</span>
                <span className="font-medium text-slate-300">
                  {selectedOrderDetail.login_method || 'Password'}
                </span>
              </div>
              {selectedOrderDetail.notes && (
                <div className="py-1 border-b border-slate-800">
                  <span className="text-slate-400 block mb-0.5">Catatan Pesanan</span>
                  <p className="text-slate-200 text-xs bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                    {selectedOrderDetail.notes}
                  </p>
                </div>
              )}
              <div className="flex justify-between items-center py-1">
                <span className="text-slate-400">Waktu Order</span>
                <span className="text-slate-400 text-[11px]">
                  {(() => {
                    const pureTime = selectedOrderDetail.pureTime || getPureCreationTime(selectedOrderDetail);
                    if (pureTime > 0) {
                      const d = new Date(pureTime);
                      return `${d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })} ${d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':')}`;
                    }
                    return selectedOrderDetail.created ? new Date(selectedOrderDetail.created).toLocaleDateString('id-ID') : '-';
                  })()}
                </span>
              </div>
            </div>

            {/* Bukti Transfer Action */}
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold text-slate-300 block">Bukti Transfer Pembayaran</span>
                <span className="text-[10px] text-slate-500">
                  {selectedOrderDetail.payment_proof ? '✅ Bukti transfer telah diupload' : '⚠️ Belum ada bukti transfer'}
                </span>
              </div>
              <button
                onClick={() => {
                  setViewingProofOrder(selectedOrderDetail);
                }}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition cursor-pointer"
              >
                {selectedOrderDetail.payment_proof ? 'Lihat Bukti' : 'Upload Bukti'}
              </button>
            </div>

            {/* Footer Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
              {selectedOrderDetail.status === 'SELESAI' && (
                <button
                  onClick={() => {
                    setReviewOrder(selectedOrderDetail);
                    setReviewRating(5);
                    setReviewComment('');
                    setShowReviewModal(true);
                  }}
                  className="w-full sm:flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-lg cursor-pointer"
                >
                  <Star className="w-4 h-4 fill-slate-950" />
                  <span>Beri Ulasan</span>
                </button>
              )}
              <button
                onClick={() => {
                  setSelectedOrderDetail(null);
                  openChatAdmin();
                }}
                className="w-full sm:flex-1 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-red-600/20 transition cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Chat Admin</span>
              </button>
              <button
                onClick={() => setSelectedOrderDetail(null)}
                className="w-full sm:w-auto px-5 py-2.5 bg-slate-950 hover:bg-slate-800 text-slate-300 font-bold rounded-xl text-xs border border-slate-800 transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX MODAL BUKTI TRANSFER CUSTOMER */}
      {viewingProofOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="relative bg-[#111b21] p-5 rounded-2xl border border-slate-700 text-center max-w-md w-full shadow-2xl">
            <button 
              onClick={() => setViewingProofOrder(null)}
              className="absolute top-3 right-3 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-sm font-bold text-slate-100 mb-1">Bukti Transfer Order #{viewingProofOrder.id}</h3>
            <p className="text-xs text-slate-400 mb-4">{viewingProofOrder.game_name} - {viewingProofOrder.package_name}</p>
            
            {viewingProofOrder.payment_proof ? (
              <div className="space-y-3">
                <SafeImage 
                  src={viewingProofOrder.payment_proof} 
                  alt="Bukti Transfer Customer" 
                  className="w-full max-h-96 object-contain bg-slate-900 rounded-xl border border-slate-700 shadow-md p-1 mx-auto" 
                />
                <label className="block w-full text-center py-2 px-3 bg-[#202c33] hover:bg-slate-700 text-[#00E676] font-bold rounded-xl text-xs cursor-pointer border border-dashed border-[#00E676]/50 transition-all">
                  <Upload className="w-3.5 h-3.5 inline mr-1" /> Ganti / Upload Ulang Bukti
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = async () => {
                          const base64 = reader.result as string;
                          await handleUploadPaymentProof(base64, viewingProofOrder.docUniqueId || viewingProofOrder.id);
                          setViewingProofOrder((prev: any) => prev ? { ...prev, payment_proof: base64, proofOfPayment: base64 } : null);
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-8 bg-slate-900 rounded-xl text-slate-500 text-xs italic">
                  Belum ada foto bukti transfer yang diunggah untuk orderan ini.
                </div>
                <label className="block w-full text-center py-3 px-4 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-black rounded-xl text-xs cursor-pointer shadow-lg transition-all">
                  <Upload className="w-4 h-4 inline mr-1" /> Upload Bukti Pembayaran Sekarang
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = async () => {
                          const base64 = reader.result as string;
                          await handleUploadPaymentProof(base64, viewingProofOrder.docUniqueId || viewingProofOrder.id);
                          setViewingProofOrder((prev: any) => prev ? { ...prev, payment_proof: base64, proofOfPayment: base64 } : null);
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                </label>
              </div>
            )}
            
            <div className="mt-4 flex items-center justify-between text-xs text-slate-400 pt-3 border-t border-slate-800">
              <span>Metode: <strong className="text-slate-200">{viewingProofOrder.payment_method || 'QRIS'}</strong></span>
              <span>Total: <strong className="text-emerald-400">Rp {(viewingProofOrder?.price ?? 0)?.toLocaleString?.('id-ID')}</strong></span>
            </div>
          </div>
        </div>
      )}

      {/* FULL EXPANDED QRIS MODAL */}
      {showQrisExpand && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setShowQrisExpand(false)}>
          <div className="relative bg-[#111b21] p-4 sm:p-6 rounded-2xl border border-slate-700 text-center max-w-lg w-full max-h-[95vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <button 
              onClick={() => setShowQrisExpand(false)}
              className="absolute top-3 right-3 text-slate-400 hover:text-white p-1 bg-[#202c33] rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-sm font-bold text-slate-100 mb-3">Barcode QRIS Resmi Entong Store</h3>
            <SafeImage 
              src={qrisImageUrl} 
              alt="QRIS Expanded" 
              className="w-full max-h-[75vh] object-contain mx-auto bg-white p-3 rounded-xl shadow-2xl" 
            />
            <p className="text-xs text-slate-400 mt-3">Scan menggunakan GoPay, OVO, DANA, ShopeePay, BCA Mobile, Mandiri, dll.</p>
          </div>
        </div>
      )}

      {/* LIGHTBOX MODAL CHAT MEDIA (FOTO/VIDEO) */}
      {expandedMediaUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setExpandedMediaUrl(null)}>
          <div className="relative max-w-2xl w-full text-center" onClick={e => e.stopPropagation()}>
            <button 
              onClick={() => setExpandedMediaUrl(null)}
              className="absolute -top-10 right-0 text-slate-300 hover:text-white p-2"
            >
              <X className="w-6 h-6" />
            </button>
            <SafeImage 
              src={expandedMediaUrl} 
              alt="Preview Gambar Chat" 
              className="w-full max-h-[85vh] object-contain rounded-2xl border border-slate-700 shadow-2xl mx-auto" 
            />
          </div>
        </div>
      )}

      {/* MODAL BERI ULASAN REALTIME */}
      {showReviewModal && reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-[#111b21] border border-slate-700 p-6 rounded-2xl max-w-md w-full shadow-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Background design */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#00E676]/5 rounded-bl-full pointer-events-none" />
            
            <button 
              type="button"
              onClick={() => {
                setShowReviewModal(false);
                setReviewOrder(null);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 bg-slate-800/60 rounded-xl hover:bg-slate-700/80 transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-4">
              <span className="px-2.5 py-1 bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[10px] font-black rounded-lg uppercase tracking-wider inline-block mb-2">
                ✍️ Berikan Review
              </span>
              <h3 className="text-base font-black text-slate-100">Ulasan Pengerjaan Joko</h3>
              <p className="text-xs text-slate-400 mt-1">
                Berikan ulasan Anda untuk pesanan <strong className="text-white">{reviewOrder.package_name}</strong> pada game <strong className="text-blue-400">{reviewOrder.game_name}</strong>.
              </p>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              {/* Star rating picker */}
              <div className="bg-[#1e293b]/30 p-4 rounded-xl border border-slate-800/60 text-center space-y-2">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Rating Bintang ({reviewRating} / 5)
                </label>
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="p-1 hover:scale-125 transition-all focus:outline-none cursor-pointer"
                    >
                      <Star 
                        className={`w-8 h-8 ${
                          star <= reviewRating 
                            ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.4)]' 
                            : 'text-slate-600'
                        }`} 
                      />
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500">
                  {reviewRating === 5 ? '🔥 Sangat Puas / Satset Gacor!' :
                   reviewRating === 4 ? '✨ Puas / Fast Respon!' :
                   reviewRating === 3 ? '👍 Cukup / Standar' :
                   reviewRating === 2 ? '⚠️ Kurang Puas' : '❌ Kecewa'}
                </p>
              </div>

              {/* Comment text input */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Komentar / Catatan Ulasan
                </label>
                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Contoh: fast respon mantap, satset langsung masuk!..."
                  rows={3}
                  required
                  maxLength={200}
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-blue-500 transition-all resize-none"
                />
                <div className="text-right text-[10px] text-slate-500">
                  {reviewComment.length} / 200 karakter
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowReviewModal(false);
                    setReviewOrder(null);
                  }}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition-all border border-slate-700/50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingReview ? 'Mengirim...' : 'Kirim Ulasan Realtime'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP MODAL TERIMA KASIH */}
      {showThankYouModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-blue-500/40 p-6 rounded-2xl max-w-sm w-full text-center shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="absolute top-0 right-0 w-24 h-24 bg-blue-600/10 rounded-bl-full pointer-events-none" />
            <div className="text-4xl mb-3">🎉</div>
            <h3 className="text-blue-400 font-extrabold text-sm uppercase tracking-wide mb-2">
              TERIMA KASIH ATAS ULASAN ANDA!
            </h3>
            <p className="text-slate-300 text-xs mb-5 leading-relaxed">
              Ulasan Anda telah berhasil terkirim dan sangat berharga bagi peningkatan kualitas pelayanan <strong>Entong Store</strong>.
            </p>
            <button
              onClick={() => setShowThankYouModal(false)}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              [ ✅ Tutup ]
            </button>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION BAR (5 ITEMS: BERANDA, PRODUK, PESANAN, TESTIMONI, PROFIL) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 w-full z-[100] bg-slate-950/95 backdrop-blur-lg border-t border-slate-800 px-1 py-1.5 flex items-center justify-around shadow-2xl">
        <button
          onClick={() => navigateTab('home')}
          className={`flex-1 flex flex-col items-center gap-1 py-1 rounded-xl text-[10px] font-bold transition-all ${activeTab === 'home' ? 'text-blue-400 font-extrabold' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <HomeIcon className="w-5 h-5" />
          <span>Beranda</span>
        </button>

        <button
          onClick={() => navigateTab('catalog')}
          className={`flex-1 flex flex-col items-center gap-1 py-1 rounded-xl text-[10px] font-bold transition-all relative ${activeTab === 'catalog' ? 'text-blue-400 font-extrabold' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5" />
            {cartTotalItems > 0 && (
              <span className="absolute -top-1 -right-2.5 w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center">
                {cartTotalItems}
              </span>
            )}
          </div>
          <span>Produk</span>
        </button>

        <button
          onClick={() => handleProtectedAction(() => navigateTab('tracking'))}
          className={`flex-1 flex flex-col items-center gap-1 py-1 rounded-xl text-[10px] font-bold transition-all relative ${activeTab === 'tracking' ? 'text-blue-400 font-extrabold' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <div className="relative">
            <Clock className="w-5 h-5" />
            {myOrders.length > 0 && (
              <span className="absolute -top-1 -right-2.5 w-4 h-4 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[9px] font-bold flex items-center justify-center">
                {myOrders.length}
              </span>
            )}
          </div>
          <span>Pesanan</span>
        </button>

        <button
          onClick={() => navigateTab('testimoni')}
          className={`flex-1 flex flex-col items-center gap-1 py-1 rounded-xl text-[10px] font-bold transition-all ${activeTab === 'testimoni' ? 'text-blue-400 font-extrabold' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <Star className="w-5 h-5" />
          <span>Testimoni</span>
        </button>

        <button
          onClick={() => handleProtectedAction(() => navigateTab('profile'))}
          className={`flex-1 flex flex-col items-center gap-1 py-1 rounded-xl text-[10px] font-bold transition-all ${activeTab === 'profile' || activeTab === 'settings' ? 'text-blue-400 font-extrabold' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <User className="w-5 h-5" />
          <span>Profil</span>
        </button>
      </nav>

      {/* MODAL ADD FRIEND OFFICIAL */}
      {showAddFriendModal && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#151B2B] border border-slate-800 p-6 rounded-2xl max-w-sm w-full text-left shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-blue-400" />
                <h3 className="text-white font-black text-sm uppercase tracking-wide">
                  Add Friend Game Official
                </h3>
              </div>
              <button
                onClick={() => setShowAddFriendModal(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 my-3 leading-relaxed">
              Silakan add friend akun resmi kami untuk mempercepat proses joko atau gift item in-game:
            </p>

            <div className="space-y-2.5">
              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Roblox Username</span>
                  <span className="text-xs font-mono font-bold text-blue-400">EntongStoreOfficial</span>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText('EntongStoreOfficial');
                    alert('Roblox username berhasil disalin!');
                  }}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold rounded-lg transition cursor-pointer"
                >
                  Salin
                </button>
              </div>

              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Mobile Legends ID</span>
                  <span className="text-xs font-mono font-bold text-blue-400">889123019 (2102)</span>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText('889123019');
                    alert('Mobile Legends ID berhasil disalin!');
                  }}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold rounded-lg transition cursor-pointer"
                >
                  Salin
                </button>
              </div>

              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Valorant Riot ID</span>
                  <span className="text-xs font-mono font-bold text-blue-400">EntongStore#ID1</span>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText('EntongStore#ID1');
                    alert('Riot ID berhasil disalin!');
                  }}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold rounded-lg transition cursor-pointer"
                >
                  Salin
                </button>
              </div>
            </div>

            <button
              onClick={() => setShowAddFriendModal(false)}
              className="w-full mt-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs transition shadow-lg cursor-pointer"
            >
              Selesai / Tutup
            </button>
          </div>
        </div>
      )}

      {/* FLOATING CHAT BUTTON (BOTTOM RIGHT) */}
      {!isChatPopupOpen && !showCheckoutModal && (
        <button
          onClick={openChatAdmin}
          className="fixed z-[999] right-4 bottom-24 md:bottom-8 md:right-8 bg-blue-600 hover:bg-blue-500 text-white rounded-full shadow-2xl p-3.5 md:px-5 md:py-3.5 flex items-center gap-2.5 transition-all transform hover:scale-105 active:scale-95 border border-blue-400/40 cursor-pointer group"
          title="Buka Chat Admin"
        >
          <div className="relative">
            <MessageSquare className="w-5 h-5 text-white" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-blue-600 animate-pulse" />
          </div>
          <span className="hidden md:inline font-bold text-xs tracking-wide">
            Chat Admin
          </span>
        </button>
      )}

      {/* CHAT ADMIN POPUP WIDGET (MOBILE FULLSCREEN, DESKTOP FLOATING MODAL) */}
      {isChatPopupOpen && (
        <CustomerChat
          isFloating={true}
          onClose={() => setIsChatPopupOpen(false)}
          cartTotalItems={cartTotalItems}
        />
      )}

      {/* AUTH MODAL DIALOG */}
      {showAuthModal && (
        <AuthModal 
          onClose={() => setShowAuthModal(false)} 
        />
      )}

      {/* POST-LOGIN PROFILE COMPLETION MODAL (WHATSAPP NUMBER) */}
      <PostLoginProfileModal
        isOpen={showPostLoginModal}
        onSuccess={() => setShowPostLoginModal(false)}
      />

    </div>
  );
};
