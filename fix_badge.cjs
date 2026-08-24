const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const sIdx = content.indexOf('const renderWaStatusBadge = (statusStr: string) => {');
const eIdx = content.indexOf('return (', sIdx);
const retEnd = content.indexOf(');', eIdx) + 2;
const endOfFunc = content.indexOf('};', retEnd) + 2;

const newFunc = `const renderWaStatusBadge = (statusStr: string) => {
    const s = (statusStr || 'NEW').toUpperCase();
    let label = 'NEW';
    let colorClass = 'bg-blue-900/50 text-blue-400 border-blue-700/50';

    if (s === 'NEW' || s === 'BELUM_ORDER' || s === 'BELUM ORDER') {
      label = 'NEW';
      colorClass = 'bg-blue-900/50 text-blue-400 border-blue-700/50';
    } else if (s === 'BOOKING' || s === 'ANTRIAN_LOGIN' || s === 'ANTRIAN') {
      label = 'BOOKING';
      colorClass = 'bg-amber-900/50 text-amber-400 border-amber-700/50';
    } else if (s === 'PROSES WORKER' || s === 'PROSES_WORKER' || s === 'PROSES PUSH' || s === 'PROSES_PUSH' || s === 'PROSES') {
      label = 'PROSES WORKER';
      colorClass = 'bg-fuchsia-900/50 text-fuchsia-400 border-fuchsia-700/50';
    } else if (s === 'SELESAI') {
      label = 'SELESAI';
      colorClass = 'bg-emerald-900/50 text-emerald-400 border-emerald-700/50';
    } else if (s === 'CANCEL' || s === 'BATAL') {
      label = 'CANCEL';
      colorClass = 'bg-rose-900/50 text-rose-400 border-rose-700/50';
    } else {
      label = s;
      colorClass = 'bg-slate-700 text-slate-200 border-slate-600';
    }

    return (
      <span className={\`px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold border \${colorClass} shadow-sm shrink-0 whitespace-nowrap\`}>
        {label}
      </span>
    );
  };`;

content = content.substring(0, sIdx) + newFunc + content.substring(endOfFunc);
fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
console.log('Sidebar badge fixed.');
