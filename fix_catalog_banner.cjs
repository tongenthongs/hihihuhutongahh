const fs = require('fs');
let content = fs.readFileSync('src/components/customer/Catalog.tsx', 'utf8');

const anchor = `    <div className="space-y-6">`;

const replacement = `    <div className="space-y-6">
      {/* WARNING BANNER */}
      <div className="bg-rose-950/40 border border-rose-800/50 p-4 rounded-2xl flex gap-3 shadow-lg">
        <div className="p-2 bg-rose-900/50 rounded-xl h-fit text-rose-400">
          <HelpCircle className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-xs font-bold text-rose-300 mb-1 flex items-center gap-1.5">
            ⚠️ PERINGATAN PENTING!
          </h4>
          <p className="text-[10px] text-rose-200/80 leading-relaxed">
            Jika Anda sudah melakukan order, <strong className="text-rose-100">TIDAK PERLU</strong> membuat orderan baru lagi! Silakan langsung hubungi admin melalui fitur Chat. Tindakan iseng atau mempermainkan fitur order secara berulang akan mengakibatkan <strong>AKUN DIBLOKIR / BANNED PERMANEN</strong> dari Entong Store!
          </p>
        </div>
      </div>
`;

content = content.replace(anchor, replacement);
fs.writeFileSync('src/components/customer/Catalog.tsx', content, 'utf8');
console.log('Done Catalog.tsx');
