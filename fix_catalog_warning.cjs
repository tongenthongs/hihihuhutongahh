const fs = require('fs');
let content = fs.readFileSync('src/components/customer/Catalog.tsx', 'utf8');

// Find the warning banner we added before
const oldBanner = `      {/* WARNING BANNER */}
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
content = content.replace(oldBanner, '');

// Add the modal state and hook
const componentStart = `export const Catalog: React.FC<CatalogProps> = ({ onAddToCart, cart, onViewCart }) => {`;
const componentStartReplace = `export const Catalog: React.FC<CatalogProps> = ({ onAddToCart, cart, onViewCart }) => {
  const [showWarningModal, setShowWarningModal] = useState(false);

  useEffect(() => {
    const hasSeen = localStorage.getItem('hasSeenOrderWarning');
    if (!hasSeen) {
      setShowWarningModal(true);
    }
  }, []);

  const handleDismissWarning = () => {
    localStorage.setItem('hasSeenOrderWarning', 'true');
    setShowWarningModal(false);
  };
`;
content = content.replace(componentStart, componentStartReplace);

// Add the modal UI
const returnStart = `  return (
    <div className="space-y-6">`;
const returnReplace = `  return (
    <div className="space-y-6">
      {/* Peringatan Modal Interaktif */}
      {showWarningModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#111b21] border border-rose-500/50 p-6 rounded-3xl max-w-sm w-full text-center shadow-2xl animate-in fade-in zoom-in duration-300">
            <div className="w-16 h-16 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-4 text-rose-400 border border-rose-500/20 shadow-inner">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h3 className="text-base font-black text-rose-400 mb-2 uppercase tracking-wide">⚠️ PERINGATAN PENTING<br/>ENTONG STORE</h3>
            <p className="text-xs text-slate-300 mb-6 leading-relaxed">
              Jika Anda sudah melakukan order, <strong className="text-rose-400">TIDAK PERLU</strong> membuat orderan baru lagi! Silakan langsung hubungi admin melalui fitur Chat. Tindakan iseng atau mempermainkan fitur order secara berulang akan mengakibatkan <strong>AKUN DIBLOKIR / BANNED PERMANEN</strong> dari Entong Store!
            </p>
            <button
              onClick={handleDismissWarning}
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/20 flex justify-center items-center gap-2"
            >
              <CheckCircle className="w-5 h-5" />
              Saya Mengerti
            </button>
          </div>
        </div>
      )}`;
content = content.replace(returnStart, returnReplace);

fs.writeFileSync('src/components/customer/Catalog.tsx', content, 'utf8');
console.log('Catalog Warning Modal Done');
