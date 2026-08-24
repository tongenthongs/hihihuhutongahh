import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../../lib/firebase';
import { 
  collection, onSnapshot, doc, setDoc, addDoc, deleteDoc, query, orderBy, writeBatch
} from 'firebase/firestore';
import { GameCatalog, ReviewItem } from '../../types';
import { 
  Star, Trash2, Edit2, Plus, MessageSquare, Check, X, RefreshCw, User, Gamepad2, Tag, AlertCircle, Sparkles, Zap
} from 'lucide-react';

const RANDOM_CUSTOMER_NAMES = [
  'DimasPratama', 'RizkyGamer', 'BintangStore99', 'Aditya_R', 'FarelAkun2',
  'Farhan28813', 'Ghiyast1209', 'Naufal_R', 'IbassGamer', 'AbidDaff',
  'RieStar', 'F1ZRAG2', 'AlGamer', 'VinzUser', 'Hakkakaka',
  'DafaJoko', 'RehanGamerz', 'GilangX', 'RianStore', 'BayuRoblox',
  'KevinPratama', 'AlfiGamer', 'Bagus_Pro', 'RafiGamer99', 'Aris_DDS'
];

const maskUsername = (name: string) => {
  if (!name || name.length <= 3) return (name || 'User') + '***';
  const start = name.slice(0, 3);
  const end = name.slice(-2);
  return `${start}***${end}`;
};

// Bank Kosa Kata Kontekstual Berdasarkan Kategori Produk (Dynamic Sentence Mutation Engine)
const REVIEW_MUTATION_DICTIONARY: Record<string, { openers: string[]; coreDetails: string[]; impressions: string[]; closings: string[] }> = {
  JOKO: {
    openers: ["Gokil joko disini", "Sumpah ngebut banget jokonya", "Proses push rank rapih", "Awalnya sempet ragu joko disini tapi", "Proses joko mantap", "Gak usah ragu joko disini", "Beneran kaget liat hasilnya"],
    coreDetails: ["rank/stats langsung naik drastis.", "pengerjaannya rapih banget no minus.", "worker-nya pro banget ga pake lama.", "proses joko kilat ga nyampe berapa jam udah kelar.", "stats akun naik pesat tanpa kendala.", "di-push sampe tuntas sesuai request."],
    impressions: ["Admin fast respon dan ramah.", "Entong Store emang spesialis joko terbaik.", "Worker-nya amanah banget.", "Pelayanan jempolan bintang lima.", "Komunikasi lancar jaya."],
    closings: ["Fix auto langganan joko lagi! 🔥", "Mantap Entong Store 👍", "Recomended joko disini! ⭐⭐⭐⭐⭐", "Bintang 5 meluncur!", "Top seller x joko!"]
  },
  GIFT: {
    openers: ["Wah parah sih", "Gak usah ragu beli gift disini", "Pemberian item kilat banget", "Beneran amanah", "Item mendarat mulus", "Proses kirim item ga pake lama"],
    coreDetails: ["item gift langsung mendarat di akun.", "proses pengiriman item ga nyampe 2 menit.", "item sesuai pesanan tanpa minus.", "seller fast respon langsung kirim itemnya.", "gift item sukses diterima instan."],
    impressions: ["Seler ramah parah.", "Entong Store mantap gercepnya.", "Proses simpel no ribet.", "Sistem otomatisnya josss."],
    closings: ["Tengkyu bonusnya mas! 👍", "Next order item lain lagi!", "Top banget dah ⭐⭐⭐⭐⭐", "Bintang 5 murni!"]
  },
  CURRENCY: { // Uang / Money CDID / DDS / Gold / Cash / Coins
    openers: ["Beli currency paling murah", "Uang/Cash game langsung masuk", "Mantap jiwa", "Auto kaya mendadak", "Transfer uang game kilat", "Miring banget harganya"],
    coreDetails: ["nominal sesuai bahkan dapat bonus lebihan.", "proses transfer uang in-game super kilat.", "langsung bisa beli mobil/item impian.", "aman banget ga kena banned.", "uang game mendarat utuh."],
    impressions: ["Adminnya sabar dan gercep.", "Entong Store memang nomor satu.", "Pelayanan memuaskan banget."],
    closings: ["Fix langganan uang game disini! 🔥", "Makasih Entong Store 👍", "Sukses terus usahanya bang!", "Bintang 5 poll! ⭐"]
  },
  GAMEPASS: {
    openers: ["Beli gamepass disini terpercaya", "Gak pake ribet beli gamepass", "Sesuai ekspektasi banget", "Prosesnya simpel", "Gamepass langsung aktif"],
    coreDetails: ["gamepass otomatis aktif di akun.", "langsung ke-unlock semua fiturnya.", "harga miring tapi proses detikan.", "admin sabar banget bantu prosesnya."],
    impressions: ["Penjual ramah dan amanah.", "Entong Store terbaik emang.", "Fast respon parah."],
    closings: ["Tengkyu mas admin! 👍", "Recommended seller 100%!", "Mantap poll! ⭐⭐⭐⭐⭐", "Bintang 5 meluncur!"]
  },
  GENERAL: {
    openers: ["Proses cepat banget", "Pelayanan ramah banget", "Harga paling murah se-Indonesia tapi", "Gak pernah kecewa beli disini", "Awalnya ragu tapi ternyata"],
    coreDetails: ["admin fast respon malam2 tetap diservis.", "proses kilat no ribet-ribet.", "kualitas pelayanan nomor satu.", "transaksi amanah 100%."],
    impressions: ["Seller terpercaya.", "Entong Store top banget.", "Layanan Bintang 5."],
    closings: ["Tengkyu Entong Store 👍", "Next order lagi kesini!", "Sangat puas belanja disini ⭐⭐⭐⭐⭐", "Top seller!"]
  }
};

const detectProductCategory = (gameName: string, productName?: string): string => {
  const name = `${gameName || ''} ${productName || ''}`.toLowerCase();
  if (name.includes('joko') || name.includes('push') || name.includes('rank') || name.includes('level')) return 'JOKO';
  if (name.includes('gift') || name.includes('item') || name.includes('spin') || name.includes('car') || name.includes('fruit') || name.includes('pet')) return 'GIFT';
  if (name.includes('juta') || name.includes('miliar') || name.includes('money') || name.includes('cash') || name.includes('yen') || name.includes('coin') || name.includes('currency') || name.includes('gold') || name.includes('robux')) return 'CURRENCY';
  if (name.includes('gamepass') || name.includes('vip') || name.includes('paycheck') || name.includes('pass')) return 'GAMEPASS';
  return 'GENERAL';
};

// Unique Dynamic Sentence Generator (Anti-Duplicate Reviews)
const generateUniqueMutatedReview = (gameName: string, productName?: string, existingSentencesSet?: Set<string>): string => {
  const cat = detectProductCategory(gameName, productName);
  const dict = REVIEW_MUTATION_DICTIONARY[cat] || REVIEW_MUTATION_DICTIONARY.GENERAL;

  let generatedText = "";
  let attempts = 0;

  do {
    const opener = dict.openers[Math.floor(Math.random() * dict.openers.length)];
    const detail = dict.coreDetails[Math.floor(Math.random() * dict.coreDetails.length)];
    const impression = dict.impressions[Math.floor(Math.random() * dict.impressions.length)];
    const closing = dict.closings[Math.floor(Math.random() * dict.closings.length)];

    // Acak Pola Struktur Tata Bahasa
    const pattern = Math.floor(Math.random() * 4);
    if (pattern === 0) {
      generatedText = `${opener}, ${detail} ${closing}`;
    } else if (pattern === 1) {
      generatedText = `${opener}! ${impression}. ${detail}`;
    } else if (pattern === 2) {
      generatedText = `${detail} ${impression}. ${closing}`;
    } else {
      generatedText = `${opener}, ${impression} - ${detail} ${closing}`;
    }

    // Variasi Kapitalisasi & Typo Alami Acak (15% chance lowercase)
    if (Math.random() < 0.15) {
      generatedText = generatedText.toLowerCase();
    }

    attempts++;
  } while (existingSentencesSet && existingSentencesSet.has(generatedText) && attempts < 30);

  if (existingSentencesSet) {
    existingSentencesSet.add(generatedText);
  }

  return generatedText;
};

const generateContextualReviewText = (selectedGame: string, productName?: string, usedSet?: Set<string>): string => {
  return generateUniqueMutatedReview(selectedGame, productName, usedSet);
};

const generateNaturalReviewText = () => generateUniqueMutatedReview('General', 'Package');

export const formatReviewDate = (dateVal: any): string => {
  if (!dateVal) return 'Baru saja';
  try {
    if (typeof dateVal?.toDate === 'function') {
      return dateVal.toDate().toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
    if (dateVal?.seconds) {
      return new Date(dateVal.seconds * 1000).toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
    const parsed = new Date(dateVal);
    if (!isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
  } catch (e) {
    console.error("Date Format Error:", e);
  }
  return 'Baru saja';
};

export const maskCustomerName = (name: string): string => {
  if (!name || name.trim() === '') return 'Anonim';
  const clean = name.trim();
  if (clean.length <= 2) return `${clean.charAt(0)}***`;
  const first = clean.charAt(0);
  const last = clean.charAt(clean.length - 1);
  const middle = '*'.repeat(Math.min(clean.length - 2, 3));
  return `${first}${middle}${last}`;
};

export const AdminReviewsManager: React.FC = () => {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [catalogs, setCatalogs] = useState<GameCatalog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  
  // Sub-filter tab: 'all' | 'latest' | 'real' | 'fictional' | 'star5'
  const [filterTab, setFilterTab] = useState<'all' | 'latest' | 'real' | 'fictional' | 'star5'>('all');

  // Bulk Generator States
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkCatalogId, setBulkCatalogId] = useState('');
  const [bulkCount, setBulkCount] = useState<number>(10);
  const [bulkRatingMode, setBulkRatingMode] = useState<'5' | '4-5'>('4-5');
  const [isBulkGenerating, setIsBulkGenerating] = useState(false);

  // Form states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<ReviewItem | null>(null);
  
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [selectedProductName, setSelectedProductName] = useState('');
  const [customProductName, setCustomProductName] = useState('');
  const [useCustomProduct, setUseCustomProduct] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Realtime catalogs reader
  useEffect(() => {
    const unsubCatalogs = onSnapshot(collection(db, 'catalogs'), (snapshot) => {
      const fetched: GameCatalog[] = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      } as GameCatalog));
      setCatalogs(fetched);
    }, (err) => {
      console.error("Error loading catalogs:", err);
    });

    // Realtime reviews reader
    const unsubReviews = onSnapshot(
      query(collection(db, 'reviews'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        const fetched: ReviewItem[] = snapshot.docs.map(d => ({
          id: d.id,
          ...d.data()
        } as ReviewItem));
        setReviews(fetched);
        setLoading(false);
      },
      (err) => {
        console.error("Error loading reviews:", err);
        setLoading(false);
      }
    );

    return () => {
      unsubCatalogs();
      unsubReviews();
    };
  }, []);

  // Selected catalog object
  const activeCatalog = catalogs.find(c => c.id === selectedCatalogId);

  // Automatically update product name dropdown option when catalog changes
  useEffect(() => {
    if (activeCatalog && activeCatalog.pricelists && activeCatalog.pricelists.length > 0) {
      setSelectedProductName(activeCatalog.pricelists[0].name);
      setUseCustomProduct(false);
    } else {
      setSelectedProductName('');
      setUseCustomProduct(true);
    }
  }, [selectedCatalogId]);

  const handleOpenForm = (review: ReviewItem | null = null) => {
    if (review) {
      setEditingReview(review);
      setSelectedCatalogId(review.catalogId || '');
      
      // Determine if product name matches catalog items or is custom
      const matchedCatalog = catalogs.find(c => c.id === review.catalogId);
      const isPkgMatch = matchedCatalog?.pricelists?.some(p => p.name === review.productName);
      
      if (isPkgMatch) {
        setSelectedProductName(review.productName);
        setCustomProductName('');
        setUseCustomProduct(false);
      } else {
        setSelectedProductName('');
        setCustomProductName(review.productName);
        setUseCustomProduct(true);
      }
      
      setCustomerName(review.userName);
      setRating(review.rating);
      setComment(review.comment);
    } else {
      setEditingReview(null);
      setSelectedCatalogId(catalogs[0]?.id || '');
      setSelectedProductName('');
      setCustomProductName('');
      setUseCustomProduct(false);
      setCustomerName('');
      setRating(5);
      setComment('');
    }
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCatalogId) {
      showToast("Silakan pilih Game terlebih dahulu!", "error");
      return;
    }

    const finalProductName = useCustomProduct ? customProductName.trim() : selectedProductName;
    if (!finalProductName || finalProductName.trim().length === 0) {
      showToast("Nama Produk / Paket tidak boleh kosong!", "error");
      return;
    }

    if (!customerName.trim()) {
      showToast("Nama Customer tidak boleh kosong!", "error");
      return;
    }

    if (!comment.trim()) {
      showToast("Komentar ulasan tidak boleh kosong!", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedGameObj = catalogs.find(c => c.id === selectedCatalogId);
      const gameTitle = selectedGameObj ? selectedGameObj.title : 'Game';

      const payload: Omit<ReviewItem, 'id'> = {
        userName: customerName.trim(),
        customerName: customerName.trim(),
        rating: rating,
        comment: comment.trim(),
        catalogId: selectedCatalogId,
        gameTitle: gameTitle,
        productName: finalProductName.trim(),
        createdAt: editingReview ? editingReview.createdAt : new Date().toISOString(),
        isDummy: true, // Mark as fiktif/custom review
        isFictional: true,
        helpfulCount: editingReview?.helpfulCount || 0
      };

      if (editingReview) {
        // Edit existing review
        await setDoc(doc(db, 'reviews', editingReview.id), payload, { merge: true });
        showToast("Ulasan fiktif berhasil diperbarui!", "success");
      } else {
        // Add new dummy review
        await addDoc(collection(db, 'reviews'), payload);
        showToast("Ulasan fiktif baru berhasil ditambahkan!", "success");
      }

      setIsFormOpen(false);
    } catch (err: any) {
      console.error("Gagal menyimpan ulasan:", err);
      showToast(`Gagal menyimpan ulasan: ${err.message}`, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateBulkReviews = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (bulkCount <= 0) {
      showToast("Jumlah ulasan harus lebih dari 0!", "error");
      return;
    }
    const finalCount = Math.min(1000, Math.max(1, bulkCount));

    setIsBulkGenerating(true);
    try {
      const selectedCatalog = catalogs.find(c => c.id === bulkCatalogId);
      const reviewsData = [];
      const usedComments = new Set<string>();

      for (let i = 0; i < finalCount; i++) {
        const currentCatalog = selectedCatalog || (catalogs.length > 0 ? catalogs[Math.floor(Math.random() * catalogs.length)] : null);
        const gameTitle = currentCatalog ? currentCatalog.title : 'Roblox General';
        const catalogId = currentCatalog ? currentCatalog.id : '';

        let productName = 'Layanan Joko / Gamepass';
        if (currentCatalog && currentCatalog.pricelists && currentCatalog.pricelists.length > 0) {
          const randomPkg = currentCatalog.pricelists[Math.floor(Math.random() * currentCatalog.pricelists.length)];
          productName = randomPkg.name;
        }

        const rawName = RANDOM_CUSTOMER_NAMES[Math.floor(Math.random() * RANDOM_CUSTOMER_NAMES.length)];
        const censoredName = maskUsername(rawName);
        const randomComment = generateContextualReviewText(gameTitle, productName, usedComments);

        let randomRating = 5;
        if (bulkRatingMode === '4-5') {
          randomRating = Math.random() > 0.15 ? 5 : 4; // 85% Bintang 5, 15% Bintang 4
        }

        const randomDaysAgo = Math.floor(Math.random() * 30);
        const createdAtDate = new Date(Date.now() - randomDaysAgo * 24 * 60 * 60 * 1000 - Math.floor(Math.random() * 3600000 * 12));

        reviewsData.push({
          userName: censoredName,
          customerName: censoredName,
          realName: rawName,
          gameName: gameTitle,
          gameTitle: gameTitle,
          catalogId: catalogId,
          productName: productName,
          rating: randomRating,
          comment: randomComment,
          createdAt: createdAtDate.toISOString(),
          isGenerated: true,
          isFiktif: true,
          isDummy: true,
          isFictional: true,
          type: 'fiktif',
          isApproved: true,
          helpfulCount: Math.floor(Math.random() * 8),
          updatedAt: new Date().toISOString()
        });
      }

      // Chunk processing (400 items per batch)
      const chunkSize = 400;
      const reviewsRef = collection(db, 'reviews');
      for (let i = 0; i < reviewsData.length; i += chunkSize) {
        const chunk = reviewsData.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((item) => {
          const newDocRef = doc(reviewsRef);
          batch.set(newDocRef, item);
        });
        await batch.commit();
      }

      showToast(`Berhasil membuat ${finalCount} ulasan fiktif otomatis untuk ${selectedCatalog ? selectedCatalog.title : 'Katalog Game'}!`, 'success');
      setIsBulkModalOpen(false);
    } catch (error: any) {
      console.error("Gagal generate ulasan fiktif:", error);
      showToast(`Gagal generate ulasan: ${error.message}`, 'error');
    } finally {
      setIsBulkGenerating(false);
    }
  };

  const handleDelete = async (reviewId: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus ulasan ini? Tindakan ini permanen.")) return;

    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
      showToast("Ulasan berhasil dihapus secara realtime!", "success");
    } catch (err: any) {
      console.error("Gagal menghapus ulasan:", err);
      showToast(`Gagal menghapus ulasan: ${err.message}`, "error");
    }
  };

  const isFictionalReview = (r: any) => {
    return Boolean(
      r.isGenerated === true ||
      r.isFiktif === true ||
      r.isDummy === true ||
      r.isFictional === true ||
      r.isFake === true ||
      r.type === 'fiktif' ||
      r.generatedBy === 'tools'
    );
  };

  const totalCount = reviews.length;
  const realCount = reviews.filter(r => !isFictionalReview(r)).length;
  const fictionalCount = reviews.filter(r => isFictionalReview(r)).length;
  const star5Count = reviews.filter(r => r.rating === 5).length;

  const handleDeleteAllFictional = async () => {
    if (!confirm(`Apakah Anda yakin ingin menghapus SEMUA ${fictionalCount} ulasan fiktif / hasil tools generate? Tindakan ini tidak dapat dibatalkan!`)) return;

    try {
      const fictionalDocs = reviews.filter(r => isFictionalReview(r));
      if (fictionalDocs.length === 0) {
        showToast("Tidak ada ulasan fiktif untuk dihapus.", "error");
        return;
      }
      const chunkSize = 400;
      for (let i = 0; i < fictionalDocs.length; i += chunkSize) {
        const chunk = fictionalDocs.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((item) => {
          batch.delete(doc(db, 'reviews', item.id));
        });
        await batch.commit();
      }
      showToast(`Berhasil menghapus ${fictionalDocs.length} ulasan fiktif!`, 'success');
    } catch (err: any) {
      console.error("Gagal menghapus ulasan fiktif:", err);
      showToast(`Gagal menghapus ulasan fiktif: ${err.message}`, 'error');
    }
  };

  const handleCleanupAutoSeedReviews = async () => {
    if (!confirm("Apakah Anda yakin ingin membersihkan semua ulasan auto-seed duplikat (seperti 'SATSET. DUARR')?")) return;

    try {
      const autoSeedDocs = reviews.filter(r => {
        const comment = (r.comment || '').trim().toLowerCase();
        const userId = (r.userId || '').toLowerCase();
        return (
          comment.includes("satset") ||
          comment.includes("sat set") ||
          userId.startsWith("u-dummy") ||
          r.isDummy === true
        );
      });

      if (autoSeedDocs.length === 0) {
        showToast("Tidak ditemukan ulasan auto-seed duplikat.", "success");
        return;
      }

      const chunkSize = 400;
      for (let i = 0; i < autoSeedDocs.length; i += chunkSize) {
        const chunk = autoSeedDocs.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((item) => {
          batch.delete(doc(db, 'reviews', item.id));
        });
        await batch.commit();
      }

      showToast(`Berhasil membersihkan ${autoSeedDocs.length} ulasan auto-seed duplikat!`, "success");
    } catch (err: any) {
      console.error("Gagal membersihkan ulasan duplikat:", err);
      showToast(`Gagal membersihkan ulasan duplikat: ${err.message}`, "error");
    }
  };

  // Filter & Sort list (Always sorted by latest timestamp descending)
  const filteredReviews = useMemo(() => {
    let result = reviews.filter(rev => {
      const isToolsGenerated = isFictionalReview(rev);

      if (filterTab === 'real') return !isToolsGenerated;
      if (filterTab === 'fictional') return isToolsGenerated;
      if (filterTab === 'star5') return rev.rating === 5;
      return true; // 'all' or 'latest'
    });

    return result.sort((a: any, b: any) => {
      const timeA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : new Date(a.createdAt || 0).getTime();
      const timeB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : new Date(b.createdAt || 0).getTime();
      return timeB - timeA; // Descending (Terbaru di atas)
    });
  }, [reviews, filterTab]);

  return (
    <div className="space-y-6">
      {/* Toast Notice */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-2xl border text-xs font-semibold animate-in fade-in slide-in-from-top-4 duration-200 ${
          toast.type === 'success' 
            ? 'bg-[#005C4B] text-[#00E676] border-[#00E676]/30' 
            : 'bg-red-950 text-red-400 border-red-500/30'
        }`}>
          {toast.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></span>
            <span className="text-[10px] text-amber-400 font-extrabold uppercase tracking-wider">Testimoni & Ulasan Manager</span>
          </div>
          <h2 className="text-xl font-black text-slate-100 flex items-center gap-2">
            ⭐ Kelola Ulasan & Log Aktivitas
          </h2>
          <p className="text-xs text-slate-400 mt-1">Pantau log ulasan pelanggan realtime dan kelola ulasan toko Entong Store.</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            onClick={() => setIsBulkModalOpen(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 active:scale-95 shrink-0"
          >
            <Zap className="w-4 h-4 fill-slate-950" /> ⚡ Generate Ulasan Otomatis
          </button>
          <button
            onClick={() => handleOpenForm(null)}
            className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-[#111b21] font-black rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" /> Tambah Ulasan Manual
          </button>
        </div>
      </div>

      {/* 📜 LOG AKTIVITAS ULASAN TERBARU STATS BAR */}
      <div className="bg-[#111b21] border border-amber-500/30 rounded-2xl p-4 shadow-lg space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-2">
            📜 Log Aktivitas Ulasan Terbaru
          </h3>
          <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live Sync
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800">
            <p className="text-[10px] text-slate-400 font-bold uppercase">Total Ulasan</p>
            <p className="text-lg font-black text-white mt-0.5">{totalCount}</p>
          </div>
          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800">
            <p className="text-[10px] text-slate-400 font-bold uppercase">Rata-rata Rating</p>
            <p className="text-lg font-black text-amber-400 mt-0.5 flex items-center justify-center gap-1">
              ⭐ {totalCount > 0 ? (reviews.reduce((acc, r) => acc + (r.rating || 5), 0) / totalCount).toFixed(1) : '5.0'}
            </p>
          </div>
          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800">
            <p className="text-[10px] text-slate-400 font-bold uppercase">Ulasan Asli</p>
            <p className="text-lg font-black text-[#00E676] mt-0.5">{realCount}</p>
          </div>
          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800">
            <p className="text-[10px] text-slate-400 font-bold uppercase">Ulasan Fiktif</p>
            <p className="text-lg font-black text-amber-400 mt-0.5">{fictionalCount}</p>
          </div>
        </div>
      </div>

      {/* Main Sub-Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/60 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilterTab('all')}
            className={`px-3.5 py-2 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 ${
              filterTab === 'all'
                ? 'bg-[#00E676]/20 border border-[#00E676]/40 text-[#00E676]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            📑 Semua ({totalCount})
          </button>
          <button
            onClick={() => setFilterTab('latest')}
            className={`px-3.5 py-2 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 ${
              filterTab === 'latest'
                ? 'bg-blue-500/20 border border-blue-500/40 text-blue-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            🆕 Terbaru
          </button>
          <button
            onClick={() => setFilterTab('fictional')}
            className={`px-3.5 py-2 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 ${
              filterTab === 'fictional'
                ? 'bg-amber-500/20 border border-amber-500/40 text-amber-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            ⚡ Hasil Tools Generate ({fictionalCount})
          </button>
          <button
            onClick={() => setFilterTab('real')}
            className={`px-3.5 py-2 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 ${
              filterTab === 'real'
                ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            ✅ Ulasan Asli / Customer ({realCount})
          </button>
          <button
            onClick={() => setFilterTab('star5')}
            className={`px-3.5 py-2 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 ${
              filterTab === 'star5'
                ? 'bg-yellow-500/20 border border-yellow-500/40 text-yellow-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            ⭐ Rating 5 ({star5Count})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCleanupAutoSeedReviews}
            className="px-3.5 py-2 bg-amber-950/40 hover:bg-amber-900/60 border border-amber-500/30 text-amber-300 font-extrabold text-xs rounded-xl transition-all flex items-center gap-1.5 shrink-0 shadow-md"
            title="Hapus ulasan auto-seed duplikat seperti SATSET. DUARR"
          >
            🧹 Clean Auto-Seed Reviews
          </button>
          {fictionalCount > 0 && (
            <button
              onClick={handleDeleteAllFictional}
              className="px-3.5 py-2 bg-red-950/40 hover:bg-red-900/60 border border-red-500/30 text-red-400 hover:text-red-300 font-extrabold text-xs rounded-xl transition-all flex items-center gap-1.5 shrink-0 shadow-md"
            >
              <Trash2 className="w-3.5 h-3.5" /> 🗑️ Hapus Semua Tools ({fictionalCount})
            </button>
          )}
        </div>
      </div>

      {/* ⚡ BULK FAKE REVIEW GENERATOR MODAL */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#111b21] border border-emerald-500/40 p-6 rounded-2xl max-w-lg w-full shadow-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-bl-full pointer-events-none" />

            <button 
              type="button"
              onClick={() => setIsBulkModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 bg-slate-800/60 rounded-xl hover:bg-slate-700/80 transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-4">
              <span className="px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/30 text-[#00E676] text-[10px] font-black rounded-lg uppercase tracking-wider inline-flex items-center gap-1 mb-2">
                <Zap className="w-3 h-3 fill-[#00E676]" /> Bulk Setup Engine
              </span>
              <h3 className="text-base font-black text-slate-100 flex items-center gap-2">
                ⚡ Generate Ulasan Fiktif Otomatis
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Buat banyak ulasan realistis sekaligus terintegrasi dengan katalog game resmi & langsung tersinkron secara realtime ke halaman customer.
              </p>
            </div>

            <form onSubmit={handleGenerateBulkReviews} className="space-y-4">
              {/* 1. Catalog Dropdown */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Target Katalog Game *
                </label>
                <select
                  value={bulkCatalogId}
                  onChange={(e) => setBulkCatalogId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-[#00E676] transition-all"
                >
                  <option value="">-- Semua Katalog Game (Acak / Random) --</option>
                  {catalogs.map(cat => (
                    <option key={cat.id} value={cat.id}>
                      {cat.title} ({cat.category === 'joko' ? 'Joko' : 'Gift Item'})
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Count Preset Selection */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Jumlah Ulasan Sekaligus (Maksimal 1000) *
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[10, 50, 100, 500, 1000].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setBulkCount(num)}
                      className={`py-2 rounded-xl border text-xs font-black transition-all ${
                        bulkCount === num
                          ? 'bg-[#00E676]/20 border-[#00E676] text-[#00E676] shadow-md shadow-[#00E676]/10'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
                <div className="pt-1">
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={bulkCount}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 0;
                      setBulkCount(val > 1000 ? 1000 : val);
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-[#00E676] transition-all"
                    placeholder="Atau masukkan jumlah ulasan custom (1 - 1000)..."
                  />
                </div>
              </div>

              {/* 3. Rating Scheme */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Skema Rating Bintang *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkRatingMode('4-5')}
                    className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all ${
                      bulkRatingMode === '4-5'
                        ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                  >
                    <div className="font-extrabold flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> Acak 4 - 5 Bintang
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 font-normal">85% Bintang 5, 15% Bintang 4 (Sangat Natural)</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBulkRatingMode('5')}
                    className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all ${
                      bulkRatingMode === '5'
                        ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                  >
                    <div className="font-extrabold flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> 100% Bintang 5
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 font-normal">Seluruh ulasan sempurna 5 Bintang</div>
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(false)}
                  className="flex-1 py-3 bg-slate-850 hover:bg-slate-800 text-slate-300 font-bold rounded-xl text-xs transition-all border border-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isBulkGenerating}
                  className="flex-1 py-3 bg-gradient-to-r from-[#00E676] to-emerald-400 hover:from-emerald-400 hover:to-emerald-500 text-[#111b21] font-black rounded-xl text-xs shadow-lg shadow-[#00E676]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isBulkGenerating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Menggenerate...
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 fill-[#111b21]" /> Proses Generate {bulkCount} Ulasan
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Form Dialog Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#111b21] border border-slate-700/80 p-6 rounded-2xl max-w-lg w-full shadow-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Design accents */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-bl-full pointer-events-none" />

            <button 
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 bg-slate-800/60 rounded-xl hover:bg-slate-700/80 transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-4">
              <span className="px-2.5 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-black rounded-lg uppercase tracking-wider inline-block mb-2">
                ✍️ {editingReview ? 'Edit Ulasan Fiktif' : 'Tambah Ulasan Fiktif'}
              </span>
              <h3 className="text-base font-black text-slate-100">Ulasan / Testimoni Custom</h3>
              <p className="text-xs text-slate-400 mt-1">
                Isi form di bawah untuk membuat ulasan instan yang langsung sinkron ke katalog.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Game Catalog Dropdown */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Pilih Game Katalog *
                  </label>
                  <select
                    value={selectedCatalogId}
                    onChange={(e) => setSelectedCatalogId(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-amber-500 transition-all"
                  >
                    <option value="" disabled>-- Pilih Game --</option>
                    {catalogs.map(cat => (
                      <option key={cat.id} value={cat.id}>
                        {cat.title} ({cat.category === 'joko' ? 'Joko' : 'Gift Item'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Customer Name input */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Nama Customer Custom *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: Sultan FF, King Joko"
                    required
                    className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-500 transition-all"
                  />
                </div>
              </div>

              {/* 3. Package Pricelist Selection */}
              <div className="space-y-2 bg-[#1e293b]/20 p-4 rounded-xl border border-slate-800/40">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Paket / Layanan Game *
                  </label>
                  {activeCatalog && activeCatalog.pricelists && activeCatalog.pricelists.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setUseCustomProduct(!useCustomProduct)}
                      className="text-[10px] text-amber-400 hover:underline font-bold"
                    >
                      {useCustomProduct ? 'Pilih dari Pricelist' : 'Tulis Custom Manual'}
                    </button>
                  )}
                </div>

                {useCustomProduct || !activeCatalog || !activeCatalog.pricelists || activeCatalog.pricelists.length === 0 ? (
                  <input
                    type="text"
                    value={customProductName}
                    onChange={(e) => setCustomProductName(e.target.value)}
                    placeholder="Masukkan nama paket (misal: 100 Diamond + Bonus)"
                    required
                    className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-500 transition-all"
                  />
                ) : (
                  <select
                    value={selectedProductName}
                    onChange={(e) => setSelectedProductName(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-amber-500 transition-all"
                  >
                    {activeCatalog.pricelists.map((pkg, idx) => (
                      <option key={idx} value={pkg.name}>
                        {pkg.name} - Rp {pkg.price.toLocaleString('id-ID')}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* 4. Rating Picker (4-5 Stars only) */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Rating Bintang (4-5 Bintang Saja) *
                </label>
                <div className="flex gap-4">
                  {[4, 5].map((stars) => (
                    <button
                      key={stars}
                      type="button"
                      onClick={() => setRating(stars)}
                      className={`flex-1 py-2.5 rounded-xl border text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                        rating === stars
                          ? 'bg-amber-500/20 border-amber-500 text-amber-400 shadow-md shadow-amber-500/10'
                          : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${rating === stars ? 'fill-amber-400' : ''}`} />
                      {stars} Bintang {stars === 5 ? '🔥 (Sangat Puas)' : '✨ (Puas)'}
                    </button>
                  ))}
                </div>
              </div>

              {/* 5. Comment Content */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Isi Komentar Ulasan *
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Masukkan ulasan bebas. Contoh: Proses sangat cepat, seller ramah bintang 5!"
                  required
                  rows={3}
                  maxLength={200}
                  className="w-full px-3.5 py-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500 transition-all resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="flex-1 py-3 bg-slate-850 hover:bg-slate-800 text-slate-300 font-bold rounded-xl text-xs transition-all border border-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-[#111b21] font-black rounded-xl text-xs shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isSubmitting ? 'Mengirim...' : (editingReview ? 'Perbarui Ulasan' : 'Simpan Ulasan')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grid List view of reviews */}
      {loading ? (
        <div className="text-center py-12 bg-[#111b21] rounded-2xl border border-slate-800 p-8">
          <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate-400">Memuat data ulasan secara realtime...</p>
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="text-center py-12 bg-[#111b21] rounded-2xl border border-slate-800 p-8">
          <MessageSquare className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-300">Belum ada Ulasan yang Cocok</h3>
          <p className="text-xs text-slate-500 mt-1">Mulai tambahkan ulasan fiktif dengan mengklik tombol "Tambah Ulasan Fiktif" di atas.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredReviews.map((rev, idx) => {
            const isFic = isFictionalReview(rev);
            const isAnon = (rev as any).isAnonymous === true;
            const displayName = isAnon
              ? ((rev as any).maskedName || maskCustomerName(rev.userName || (rev as any).customerName || '') || 'Anonim')
              : (rev.userName || (rev as any).customerName || 'Customer');

            const getAvatarInitial = (name: string) => {
              if (!name) return 'U';
              const cleanName = name.replace(/[*]/g, '').trim();
              return (cleanName[0] || name[0] || 'U').toUpperCase();
            };

            return (
              <div 
                key={rev.id ? `rev-${rev.id}-${idx}` : `rev-${idx}`}
                className="bg-[#111b21] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between transition-all hover:bg-slate-800/20 shadow-md relative group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-xs font-bold text-amber-400 uppercase shrink-0">
                        {getAvatarInitial(displayName)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-xs font-bold text-slate-200 truncate">{displayName}</h4>
                          {isFic ? (
                            <span className="px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded text-[8px] font-extrabold text-amber-400 uppercase shrink-0">
                              🪄 FIKTIF
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-[#00E676]/10 border border-[#00E676]/20 rounded text-[8px] font-extrabold text-[#00E676] uppercase shrink-0">
                              👤 ASLI
                            </span>
                          )}
                          {isAnon && (
                            <span className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-[8px] font-extrabold text-amber-400 uppercase shrink-0">
                              SENSOR
                            </span>
                          )}
                        </div>
                        <p className="text-[9px] text-slate-500 mt-0.5 font-mono">
                          {formatReviewDate(rev.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0 bg-slate-950 px-1.5 py-0.5 rounded-lg border border-slate-800">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      <span className="text-[10px] font-black text-amber-400">{rev.rating}</span>
                    </div>
                  </div>

                  <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/40 mb-3">
                    <p className="text-xs text-slate-300 italic break-words">
                      "{rev.comment}"
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800/60">
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-900 border border-slate-800 text-slate-400 text-[9px] font-bold rounded-lg truncate uppercase max-w-full">
                      <Gamepad2 className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                      {rev.productName} <span className="text-slate-600 font-normal">({rev.gameTitle})</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleOpenForm(rev)}
                      title="Edit Ulasan"
                      className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-lg hover:text-amber-400 transition-all"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(rev.id)}
                      title="Hapus Ulasan"
                      className="p-1.5 bg-red-950/20 hover:bg-red-950/60 border border-red-900/30 hover:border-red-500/40 text-red-400 rounded-lg transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
