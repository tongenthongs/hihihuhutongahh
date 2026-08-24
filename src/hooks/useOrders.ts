import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, extractTimeMs } from '../lib/firebase';
import { isJunkBotOrder, isTopUpTcOrder } from '../lib/orderRefund';

export { isJunkBotOrder, isTopUpTcOrder };

export const useOrders = () => {
  const [rawOrders, setRawOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const ordersCol = collection(db, 'orders'); 
    
    const unsubscribe = onSnapshot(ordersCol, (snapshot) => {
      const docs = snapshot.docs.map(docSnap => {
        const doc = docSnap.data() || {};
        const docId = docSnap.id;
        const pureTime = extractTimeMs(doc);
        const officialOrderId = doc.orderId || (docId.startsWith('ORD-') ? docId : `#ORD-${docId.slice(-6).toUpperCase()}`);

        // 1. STANDARISASI PEMBACAAN DATA FIRESTORE (NORMALISASI 100%)
        const customer_name = doc.customer_name || doc.customer_username || doc.name || doc.userName || doc.customerName || 'Customer';
        const roblox_username = doc.roblox_username || doc.game_user_id || doc.username_roblox || doc.username || doc.robloxUsername || doc.game_username || doc.targetUsername || '-';
        const package_name = doc.package_name || doc.item_name || doc.game_name || doc.product_name || doc.packageName || doc.gameName || 'Item Joko/Gift';
        const game_name = doc.game_name || doc.gameName || doc.product_name || doc.category || 'Gamepass / Joko';
        const price = Number(doc.price || doc.total_price || doc.amount || doc.totalPrice || 0);
        const status = doc.status || doc.orderStatus || 'Booking';
        const payment_proof = doc.payment_proof || doc.proof_url || doc.image_proof || doc.proofUrl || doc.proofOfPayment || null;
        const payment_status = doc.payment_status || doc.status_pembayaran || doc.paymentStatus || (doc.is_paid ? 'Lunas' : 'Menunggu Verifikasi');
        const customer_phone = doc.customer_phone || doc.customerPhone || doc.whatsapp || doc.phone || '';
        const note = doc.note || doc.catatanWorker || doc.workerNote || '';
        const cloud_number = doc.cloud_number || doc.assignedCloudName || '';

        return { 
          ...doc,
          docUniqueId: docId, 
          firestoreId: docId,
          id: docId,
          orderId: officialOrderId,
          customer_name,
          customerName: customer_name,
          roblox_username,
          robloxUsername: roblox_username,
          game_username: roblox_username,
          targetUsername: roblox_username,
          package_name,
          packageName: package_name,
          game_name,
          gameName: game_name,
          price,
          totalPrice: price,
          status,
          orderStatus: status,
          payment_proof,
          proofUrl: payment_proof,
          proofOfPayment: payment_proof,
          payment_status,
          paymentStatus: payment_status,
          customer_phone,
          customerPhone: customer_phone,
          whatsapp: customer_phone,
          note,
          catatanWorker: note,
          cloud_number,
          pureTime,
          initialCreationTime: pureTime,
          createdTimestamp: pureTime,
          sortTime: pureTime,
          created: doc.created || doc.createdAt || (pureTime > 0 ? new Date(pureTime).toISOString() : ''),
          createdAt: doc.createdAt || doc.created || (pureTime > 0 ? new Date(pureTime).toISOString() : '')
        };
      });

      // 🚨 SORTING KRONOLOGIS AKURAT: TERBARU KE TERLAMA (DESCENDING)
      docs.sort((a, b) => (extractTimeMs(b) || b.pureTime || 0) - (extractTimeMs(a) || a.pureTime || 0));
      
      setRawOrders(docs);
      setIsLoading(false);
    }, (err) => {
      console.error("Gagal load orders:", err);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const cleanOrders = useMemo(() => {
    return rawOrders.filter(ord => !isJunkBotOrder(ord) && !isTopUpTcOrder(ord));
  }, [rawOrders]);

  return { rawOrders, cleanOrders, isLoading };
};
