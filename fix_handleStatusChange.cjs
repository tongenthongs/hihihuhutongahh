const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

// I will find where handleStatusChange is and change it to use selectedChatRoom.firestoreDocId
const sIdx = content.indexOf('const handleStatusChange = async');
const eIdx = content.indexOf('  const handleRequestReview', sIdx);

const replacement = `  const handleStatusChange = async (chatOrOrderId: string, newStatus: string) => {
    try {
      const { doc, updateDoc, serverTimestamp } = await import('firebase/firestore');
      const { db } = await import('../../lib/firebase');
      
      const targetChatId = selectedChatRoom?.firestoreDocId || selectedChatRoom?.id || chatOrOrderId;
      
      // 1. Update Chat Document (prevent duplicate addDoc)
      try {
        await updateDoc(doc(db, 'chats', targetChatId), { 
          orderStatus: newStatus, 
          status: newStatus, 
          updatedAt: serverTimestamp() 
        });
      } catch (err) {
        console.warn('Chat doc update failed', err);
      }

      // 2. Update Order Document (If applicable, fallback for direct orders)
      try {
        let orderId = chatOrOrderId;
        if (chatOrOrderId.startsWith('room_')) {
          orderId = chatOrOrderId.replace('room_', '');
        }
        await updateDoc(doc(db, 'orders', orderId), { 
          status: newStatus,
          updated: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Order doc update failed', err);
      }

      // 3. Send Status Notification
      const statusMsg = \`📌 [STATUS UPDATE] Status pesanan Anda telah diperbarui menjadi: \${newStatus}\`;
      await sendMessage(targetChatId, statusMsg, undefined, undefined, true);

      // 4. If SELESAI, send Review Prompt
      if (newStatus === 'SELESAI') {
        await sendMessage(targetChatId, 'Mohon tinggalkan ulasan untuk pelayanan kami!', undefined, undefined, true, 'review_prompt');
      }
    } catch (error: any) {
      alert("Gagal mengupdate status: " + error.message);
    }
  };

`;

content = content.substring(0, sIdx) + replacement + content.substring(eIdx);
fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
console.log('Done handleStatusChange update');
