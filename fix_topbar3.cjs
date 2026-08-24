const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const sIdx = content.indexOf('<div className="bg-[#202c33] px-5 py-3 border-b border-slate-700 flex items-center justify-between flex-none z-10">');
if (sIdx > -1) {
  const eIdx = content.indexOf('{/* Chat Bubbles */}', sIdx);
  if (eIdx > -1) {
    const replacementStr = `<div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 p-3 bg-slate-900/90 border-b border-slate-800 rounded-t-2xl w-full flex-none z-10">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-[#005C4B] text-white font-bold flex items-center justify-center relative shrink-0">
                              {String(activeOrder?.customer_name || 'C')?.charAt?.(0)?.toUpperCase?.()}
                              {isMutedActive && (
                                <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-600 rounded-full border border-[#111b21] flex items-center justify-center text-[10px]" title="Muted">🚫</span>
                              )}
                            </div>
                            <div className="flex flex-col gap-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                                  {activeCustomerName}
                                  {activeUsername && <span className="text-[#00E676] font-extrabold">@{activeUsername}</span>}
                                </h3>
                                {isMutedActive && (
                                  <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-extrabold rounded-full animate-pulse flex items-center gap-1">
                                    🚫 Muted ({formatCountdown(muteSecsActive)})
                                  </span>
                                )}
                                {(() => {
                                  const matchingOrder = orders.find(o => o.id === selectedOrderId || o.customer_id === activeCustId);
                                  const targetOrderForProof = matchingOrder || activeOrder;
                                  if (targetOrderForProof.status === 'BATAL' || targetOrderForProof.status === 'CANCEL' || (targetOrderForProof as any).orderStatus === 'CANCEL') {
                                    return <span className="px-2 py-0.5 bg-red-500/20 text-red-400 border border-red-500/40 text-[10px] font-extrabold rounded-full flex items-center gap-1 shadow-sm">🔴 DIBATALKAN</span>;
                                  } else if ((targetOrderForProof as any).paymentStatus === 'PAID' || ['BOOKING', 'PROSES PUSH', 'PROSES_WORKER', 'SELESAI'].includes(targetOrderForProof.status)) {
                                    return <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-extrabold rounded-full flex items-center gap-1 shadow-sm">✅ LUNAS</span>;
                                  } else {
                                    return <span className="px-2 py-0.5 bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[10px] font-extrabold rounded-full flex items-center gap-1 shadow-sm">⏳ Belum Diverifikasi</span>;
                                  }
                                })()}
                              </div>
                              <p className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                                <span className="text-emerald-400">{activeOrder.game_name} ({activeOrder.package_name})</span>
                                <span className="opacity-50">•</span>
                                <span>WA: {activeOrder.customer_phone || '-'}</span>
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {isMutedActive && (
                              <button
                                type="button"
                                onClick={() => {
                                  unmuteUser(activeCustId);
                                  if (activeCustPhone) unmuteUser(activeCustPhone);
                                  alert(\`Mute untuk \${activeOrder.customer_name} telah berhasil dibuka.\`);
                                }}
                                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow transition-all flex items-center gap-1"
                                title="Unmute Customer Sekarang"
                              >
                                <span>Unmute Customer</span>
                              </button>
                            )}
                            {(() => {
                              const matchingOrder = orders.find(o => o.id === selectedOrderId || o.customer_id === activeCustId);
                              const proofUrl = activeOrder.proofOfPayment || activeOrder.payment_proof || matchingOrder?.proofOfPayment || matchingOrder?.payment_proof;
                              const targetOrderForProof = matchingOrder || activeOrder;
                              if (proofUrl) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() => setViewingProofOrder(targetOrderForProof as GameOrder)}
                                    className="px-3 py-1.5 bg-[#111b21] hover:bg-slate-700 text-[#00E676] font-bold text-xs rounded-xl border border-slate-700 shadow-sm transition-colors flex items-center gap-1.5"
                                  >
                                    💳 Cek Bukti
                                  </button>
                                );
                              }
                              return null;
                            })()}
                            {isAdmin ? (
                              <>
                                <button
                                  type="button"
                                  onClick={handleRequestReview}
                                  className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30 transition-colors text-xs font-bold flex items-center gap-1.5 shadow"
                                  title="Minta Ulasan dari Customer"
                                >
                                  ⭐ Minta Ulasan
                                </button>
                                <select
                                  value={
                                    activeOrder.status === 'BELUM_ORDER' ? 'NEW' :
                                    activeOrder.status === 'PROSES_WORKER' ? 'PROSES PUSH' :
                                    activeOrder.status === 'BATAL' ? 'CANCEL' :
                                    (activeOrder.status || 'NEW')
                                  }
                                  onChange={e => handleStatusChange(activeOrder.id, e.target.value)}
                                  className="bg-slate-800 border border-slate-700 text-xs text-[#00E676] rounded-xl px-3 py-1.5 font-bold cursor-pointer shadow focus:outline-none focus:border-[#00E676]"
                                >
                                  <option value="NEW">NEW</option>
                                  <option value="BOOKING">BOOKING</option>
                                  <option value="PROSES PUSH">PROSES PUSH</option>
                                  <option value="SELESAI">SELESAI</option>
                                  <option value="CANCEL">CANCEL</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteChat(activeOrder.id)}
                                  className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl border border-red-500/30 transition-colors text-xs font-bold flex items-center gap-1.5 shadow"
                                  title="Hapus Semua Chat"
                                >
                                  🗑️ Hapus Chat
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShowRightSidebar(!showRightSidebar)}
                                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-[#00E676] rounded-xl border border-slate-700 transition-colors text-xs font-bold flex items-center gap-1.5 shadow"
                                  title="Sembunyikan / Tampilkan Sidebar Kanan"
                                >
                                  <span>📑 {showRightSidebar ? 'Hide Info' : 'Show Info'}</span>
                                </button>
                              </>
                            ) : (
                              <div className="flex flex-col items-end">
                                <span className="px-3 py-1.5 bg-slate-800 text-[#00E676] rounded-xl text-xs font-bold border border-slate-700 shadow">
                                  Status: {activeOrder.status}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        `;
    content = content.substring(0, sIdx) + replacementStr + content.substring(eIdx);
    fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
    console.log("Replaced topbar successfully");
  } else {
    console.log("End index not found");
  }
} else {
  console.log("Start index not found");
}
