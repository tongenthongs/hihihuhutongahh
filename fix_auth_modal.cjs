const fs = require('fs');
let content = fs.readFileSync('src/components/auth/AuthModal.tsx', 'utf8');

// replace the button at the bottom
const oldFooter = `        {/* Footer Bantuan */}
        <div className="p-4 bg-[#0b141a] border-t border-slate-800 flex justify-center">
          <a
            href="https://wa.me/628561141659?text=Halo%20Admin%20Entong%20Store,%20saya%20butuh%20bantuan%20login%20ke%20portal."
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20 border border-[#25D366]/30 rounded-xl text-sm font-bold transition-colors shadow-sm"
          >
            💬 Butuh Bantuan Login?
          </a>
        </div>`;

const newFooter = `        {/* Footer Bantuan */}
        <div className="p-4 bg-[#0b141a] border-t border-slate-800 flex flex-col sm:flex-row gap-3 items-center justify-center">
          <a
            href="https://www.youtube.com/shorts/BnWe-v5mI2M?feature=share"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 border border-rose-500/30 rounded-xl text-xs font-bold transition-colors shadow-sm w-full sm:w-auto justify-center"
          >
            🎬 Tutorial Cara Order
          </a>
          <a
            href="https://www.sientong.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20 border border-[#25D366]/30 rounded-xl text-xs font-bold transition-colors shadow-sm w-full sm:w-auto justify-center"
          >
            💬 Butuh Bantuan Login?
          </a>
        </div>`;

content = content.replace(oldFooter, newFooter);
fs.writeFileSync('src/components/auth/AuthModal.tsx', content, 'utf8');
console.log('Done AuthModal.tsx');
