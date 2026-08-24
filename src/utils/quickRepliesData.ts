import { QuickReplyTemplate } from '../types';

export const DEFAULT_QUICK_REPLIES: QuickReplyTemplate[] = [
  {
    id: 'qr-dragdrive',
    shortcut: 'dragdrive',
    title: 'Server Drag Drive',
    message: `Join ke private server *Drag Drive Simulator* mimin kaak 😊

https://www.roblox.com/share?code=8c049ef34908e04bacef1ee2b1629203&type=Server

Kabarin yaa kalau udah join, terus stay di server 🙌

✨ Kalau itemnya udah masuk, langsung keluar dari server yaa biar gak penuh. Makasihh 💖`
  },
  {
    id: 'qr-salam',
    shortcut: 'salam',
    title: 'Salam Pembuka',
    message: `Halo kak! Selamat datang di *Entong Store* 😊
Ada yang bisa mimin bantu untuk pesanan joko atau gift Roblox hari ini?`
  },
  {
    id: 'qr-proses',
    shortcut: 'proses',
    title: 'Pesanan Diproses',
    message: `Pesanan kakak saat ini sedang diproses oleh worker kami yaa! 🚀
Mohon ditunggu dan jangan login ke akun terlebih dahulu jika sedang dijoko. Terima kasih!`
  },
  {
    id: 'qr-selesai',
    shortcut: 'selesai',
    title: 'Pesanan Selesai',
    message: `Pesanan kakak sudah selesai 100% yaa! 🎉✨
Silakan cek akun kakak. Jangan lupa beri rating bintang 5 dan ulasan terbaiknya di web kami ya kak. Makasih banyak! 💖`
  },
  {
    id: 'qr-login',
    shortcut: 'login',
    title: 'Minta Info Login',
    message: `Halo kak, untuk melanjutkan proses joko, mohon pastikan verifikasi 2 langkah (2FA/Passkey) sudah dinonaktifkan sementara ya kak agar worker kami bisa login tanpa hambatan. Terima kasih!`
  }
];
