const fs = require('fs');
let content = fs.readFileSync('src/components/customer/CustomerChat.tsx', 'utf8');

// We need to find useEffect for prevChatsLengthRef
const oldEffect = `  const prevChatsLengthRef = useRef(0);
  useEffect(() => {
    if (currentOrderChats.length > prevChatsLengthRef.current && prevChatsLengthRef.current !== 0) {
      if (chatEndRef.current) {
        chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }
    prevChatsLengthRef.current = currentOrderChats.length;
  }, [currentOrderChats]);`;

const newEffect = `  const [showNotifBanner, setShowNotifBanner] = useState(false);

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
                registration.showNotification('Pesan Baru - Entong Store', {
                  body: lastMessage.message || 'Pesan gambar/video/file',
                  icon: '/icon-192x192.png',
                  badge: '/icon-192x192.png',
                  vibrate: [200, 100, 200],
                });
              });
            } else {
              new Notification('Pesan Baru - Entong Store', {
                body: lastMessage.message || 'Pesan gambar/video/file',
                icon: '/icon-192x192.png',
              });
            }
          }
        }
      }
    }
    prevChatsLengthRef.current = currentOrderChats.length;
  }, [currentOrderChats]);`;

if (content.includes(oldEffect)) {
  content = content.replace(oldEffect, newEffect);
} else {
  // If not found, let's just search and replace a smaller block
  const smallerBlock = `  const prevChatsLengthRef = useRef(0);
  useEffect(() => {
    if (currentOrderChats.length > prevChatsLengthRef.current && prevChatsLengthRef.current !== 0) {`;
  const endBlock = `  }, [currentOrderChats]);`;
  
  const startIdx = content.indexOf(smallerBlock);
  if (startIdx !== -1) {
    const endIdx = content.indexOf(endBlock, startIdx) + endBlock.length;
    content = content.substring(0, startIdx) + newEffect + content.substring(endIdx);
  }
}

// Add banner UI to CustomerChat right below Top Header
const uiAnchor = `{/* Top Header */}`;
const topHeaderEnd = `      </div>`;
const bannerUi = `

      {showNotifBanner && (
        <div className="bg-amber-950/80 border-b border-amber-500/50 p-3 flex items-center justify-between z-10 sticky top-[65px]">
          <div className="flex-1 mr-3">
            <h4 className="text-amber-400 font-bold text-xs">Aktifkan Notifikasi</h4>
            <p className="text-[10px] text-amber-200/80">Agar tidak ketinggalan balasan chat dari admin saat aplikasi ditutup.</p>
          </div>
          <button onClick={requestNotifPermission} className="px-3 py-1.5 bg-amber-500 text-amber-950 font-bold rounded-lg text-xs shrink-0 shadow-lg">
            Izinkan
          </button>
        </div>
      )}`;

const split1 = content.split(`{/* Area Messages Chat */}`);
if (split1.length === 2) {
  content = split1[0] + bannerUi + `\n      {/* Area Messages Chat */}` + split1[1];
}

fs.writeFileSync('src/components/customer/CustomerChat.tsx', content, 'utf8');
console.log('CustomerChat Notification UI & Hook applied.');
