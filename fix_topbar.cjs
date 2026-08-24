const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const sIdx = content.indexOf('{isOwner ? (');
const eIdx = content.indexOf(')}', content.indexOf('</span>', content.indexOf('{activeOrder.status}'))) + 2;

if (sIdx !== -1 && eIdx > sIdx) {
  const replacement = `{(() => {
                        const s = (activeOrder.status || 'NEW').toUpperCase();
                        let val = 'NEW';
                        let colorClass = 'bg-blue-900/50 text-blue-400 border-blue-700/50';
                        
                        if (s === 'NEW' || s === 'BELUM_ORDER' || s === 'BELUM ORDER') { val = 'NEW'; colorClass = 'bg-blue-900/50 text-blue-400 border-blue-700/50'; }
                        else if (s === 'BOOKING' || s === 'ANTRIAN_LOGIN' || s === 'ANTRIAN') { val = 'BOOKING'; colorClass = 'bg-amber-900/50 text-amber-400 border-amber-700/50'; }
                        else if (s === 'PROSES WORKER' || s === 'PROSES_WORKER' || s === 'PROSES PUSH' || s === 'PROSES_PUSH' || s === 'PROSES') { val = 'PROSES WORKER'; colorClass = 'bg-fuchsia-900/50 text-fuchsia-400 border-fuchsia-700/50'; }
                        else if (s === 'SELESAI') { val = 'SELESAI'; colorClass = 'bg-emerald-900/50 text-emerald-400 border-emerald-700/50'; }
                        else if (s === 'CANCEL' || s === 'BATAL') { val = 'CANCEL'; colorClass = 'bg-rose-900/50 text-rose-400 border-rose-700/50'; }
                        else { val = s; colorClass = 'bg-slate-700 text-slate-200 border-slate-600'; }

                        return isOwner ? (
                          <>
                            <select
                              value={val}
                              onChange={e => handleStatusChange(activeOrder.id, e.target.value)}
                              className={\`border text-[10px] sm:text-xs rounded-lg px-2 py-1.5 font-bold shadow cursor-pointer min-w-[110px] focus:outline-none shrink-0 \${colorClass}\`}
                            >
                              <option value="NEW" className="bg-slate-800 text-blue-400">NEW</option>
                              <option value="BOOKING" className="bg-slate-800 text-amber-400">BOOKING</option>
                              <option value="PROSES WORKER" className="bg-slate-800 text-fuchsia-400">PROSES WORKER</option>
                              <option value="SELESAI" className="bg-slate-800 text-emerald-400">SELESAI</option>
                              <option value="CANCEL" className="bg-slate-800 text-rose-400">CANCEL</option>
                            </select>
                            <button
                              type="button"
                              onClick={handleRequestReview}
                              className="p-1.5 sm:px-2.5 sm:py-1.5 bg-amber-500/20 hover:bg-amber-500 text-amber-400 hover:text-white rounded-lg border border-amber-500/30 transition-colors shadow shrink-0 flex items-center gap-1"
                              title="Minta Ulasan"
                            >
                              ⭐ <span className="hidden sm:inline text-xs font-bold">Ulasan</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteChat(activeOrder.id)}
                              className="p-1.5 bg-red-500/20 hover:bg-red-500 text-red-400 hover:text-white rounded-lg border border-red-500/30 transition-colors shadow shrink-0"
                              title="Hapus Chat"
                            >
                              <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className={\`px-2 py-1 rounded-lg text-[10px] sm:text-xs font-bold border shadow text-center shrink-0 \${colorClass}\`}>
                            {val}
                          </span>
                        );
                      })()}`;
  content = content.substring(0, sIdx) + replacement + content.substring(eIdx);
  fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
  console.log('Topbar badge fixed.');
} else {
  console.log('Failed to find boundaries.', sIdx, eIdx);
}
