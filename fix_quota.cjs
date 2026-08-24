const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const targetMenu = `          <button
            onClick={() => setActiveMenu('database-quota')}
            title="Monitor Kuota DB"
            className={\`w-full flex items-center \${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all \${activeMenu === 'database-quota' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}\`}
          >
            <Database className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Monitor Kuota DB</span>}
          </button>`;
          
content = content.replace(targetMenu, "");

const qIdx = content.indexOf("{activeMenu === 'database-quota' && (");
if (qIdx > -1) {
  const endMarker = "        {activeMenu === 'payment-methods' && (";
  const eIdx = content.indexOf(endMarker, qIdx);
  if (eIdx > -1) {
    content = content.substring(0, qIdx) + content.substring(eIdx);
    console.log("Removed Quota Menu View");
  } else {
    // maybe end is different
    const altEnd = "        {/* Mobile Sidebar Overlay */}";
    const aeIdx = content.indexOf(altEnd, qIdx);
    if (aeIdx > -1) {
        content = content.substring(0, qIdx) + content.substring(aeIdx);
        console.log("Removed Quota Menu View (alt end)");
    }
  }
}

fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
console.log("Quota clean done");
