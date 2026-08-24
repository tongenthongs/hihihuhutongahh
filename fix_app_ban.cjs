const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

const returnAnchor = `  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#0b141a] text-slate-100 font-sans relative">`;
const returnReplace = `  if (currentUser && currentUser.isBanned) {
    return (
      <div className="min-h-screen w-full bg-[#0b141a] flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-red-950/20 border border-red-500/30 p-6 rounded-2xl text-center space-y-4">
          <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto">
            <span className="text-4xl">🚫</span>
          </div>
          <h2 className="text-xl font-black text-red-400">AKUN ANDA DIBLOKIR</h2>
          <p className="text-sm text-red-200/80 leading-relaxed">
            Akses ke Entong Store telah dibatasi karena pelanggaran terhadap kebijakan layanan atau tindakan spam order secara berulang.
          </p>
          <p className="text-xs text-slate-400">
            Jika ini adalah sebuah kesalahan, hubungi Admin melalui WhatsApp.
          </p>
          <a
            href="https://www.sientong.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-5 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl text-sm font-bold mt-4"
          >
            Hubungi Admin
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#0b141a] text-slate-100 font-sans relative">`;

content = content.replace(returnAnchor, returnReplace);
fs.writeFileSync('src/App.tsx', content, 'utf8');
console.log('Done App.tsx ban');
