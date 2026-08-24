const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const sIdx = content.indexOf(`{/* Header with Back Button (3 Baris Compact untuk Mobile) */}`);
const eIdx = content.indexOf(`{/* END OF HEADER MOBILE */}`);

// We don't have "END OF HEADER MOBILE" comment. I will search for the end of the header.
const endOfHeader = content.indexOf(`{/* Area Scroll Chat (Mobile) */}`);

if (sIdx !== -1 && endOfHeader !== -1) {
  const replacement = `{/* Header with Back Button (3 Baris Compact untuk Mobile) */}
                  <div className="flex flex-col gap-2 p-3 bg-slate-900/95 border-b border-slate-800 rounded-t-2xl w-full text-xs shrink-0 z-10 flex-none transition-all duration-300">
                    
                    {/* Baris 1: Navigasi & Quick Actions */}
                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                      {/* Sisi Kiri: Nav & Name */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setMobileChatView('LIST')}
                          className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-extrabold rounded-lg text-xs shrink-0 border border-slate-700 shadow flex items-center justify-center"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <div className="flex items-center gap-1.5" onClick={() => setShowMobileTopbar(!showMobileTopbar)}>
                          <h3 className="truncate max-w-[100px] sm:max-w-[150px] font-bold text-emerald-400">
                            {displayHeaderUsername}
                          </h3>
                          {showMobileTopbar ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                        </div>
                        {isMutedActive && (
                          <span className="w-4 h-4 bg-rose-600 rounded-full border border-slate-900 flex items-center justify-center text-[8px]" title="Muted">🚫</span>
                        )}
                      </div>

                      {/* Sisi Kanan: Actions */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isOwner ? (
                          <>
                            <select
                              value={
                                activeOrder.status === 'BELUM_ORDER' ? 'NEW' :
                                activeOrder.status === 'PROSES_WORKER' ? 'PROSES PUSH' :
                                activeOrder.status === 'BATAL' ? 'CANCEL' :
                                (activeOrder.status || 'NEW')
                              }
                              onChange={e => handleStatusChange(activeOrder.id, e.target.value)}
                              className="bg-slate-800 border border-slate-700 text-[10px] text-[#00E676] rounded-lg px-2 py-1.5 font-bold shadow cursor-pointer max-w-[85px] sm:max-w-[100px] truncate focus:outline-none"
                            >
                              <option value="NEW">NEW</option>
                              <option value="BOOKING">BOOKING</option>
                              <option value="PROSES PUSH">PROSES PUSH</option>
                              <option value="SELESAI">SELESAI</option>
                              <option value="CANCEL">CANCEL</option>
                            </select>
                            <button
                              type="button"
                              onClick={handleRequestReview}
                              className="p-1.5 bg-amber-500/20 hover:bg-amber-500 text-amber-400 hover:text-white rounded-lg border border-amber-500/30 transition-colors shadow"
                              title="Minta Ulasan"
                            >
                              ⭐
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteChat(activeOrder.id)}
                              className="p-1.5 bg-red-500/20 hover:bg-red-500 text-red-400 hover:text-white rounded-lg border border-red-500/30 transition-colors shadow"
                              title="Hapus Chat"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        ) : (
                          <span className="px-2 py-1 bg-slate-800 text-[#00E676] rounded-lg text-[10px] font-bold border border-slate-700 shadow text-center">
                            {activeOrder.status}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Expandable Content (Baris 2 & 3) */}
                    {showMobileTopbar && (
                      <div className="flex flex-col gap-2 pt-2 border-t border-slate-800 animate-in fade-in slide-in-from-top-2">
                        
                        {/* Baris 2: Data Customer & Game */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 overflow-hidden">
                            <span className="px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded font-mono text-[9px] shrink-0">
                              #{activeOrder.id.slice(-6).toUpperCase()}
                            </span>
                            <span className="truncate text-xs font-semibold text-slate-200">
                              {activeOrder.game_name} - {activeOrder.package_name}
                            </span>
                          </div>
                          <span className="text-xs font-black text-emerald-400 shrink-0">
                            Rp {(activeOrder.price ?? 0).toLocaleString('id-ID')}
                          </span>
                        </div>

                        {/* Cek Bukti Pembayaran */}
                        {(() => {
                           const matchingOrder = orders.find(o => o.id === selectedOrderId || o.customer_id === activeCustId);
                           const proofUrl = activeOrder.proofOfPayment || activeOrder.payment_proof || matchingOrder?.proofOfPayment || matchingOrder?.payment_proof;
                           const targetOrderForProof = foundOrder || matchingOrder || activeOrder;
                           if (proofUrl) {
                             return (
                               <button
                                 type="button"
                                 onClick={() => setViewingProofOrder(targetOrderForProof as any)}
                                 className="w-full py-1.5 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-bold rounded-lg text-[11px] flex items-center justify-center gap-1.5 shadow transition-transform active:scale-95"
                               >
                                 💳 Cek Bukti Pembayaran
                               </button>
                             );
                           }
                           return null;
                        })()}

                        {/* Baris 3: Catatan Pelanggan Compact */}
                        <div className="bg-slate-800/60 p-2 rounded-xl w-full text-[10px] text-slate-300 flex flex-col gap-2">
                          <div className="flex items-center justify-between">
                            <span className="text-amber-400 font-bold flex items-center gap-1"><Edit2 className="w-3 h-3"/> Catatan Order:</span>
                            <button 
                              onClick={() => {
                                saveChatNote(selectedOrderId, currentChatNoteInput);
                                alert('Catatan berhasil disimpan!');
                              }}
                              className="text-[#00E676] font-bold px-2 py-0.5 bg-[#00E676]/10 rounded hover:bg-[#00E676]/20 transition-colors"
                            >
                              Simpan
                            </button>
                          </div>
                          <textarea
                            value={currentChatNoteInput}
                            onChange={e => setCurrentChatNoteInput(e.target.value)}
                            placeholder="Tulis detail login / request khusus di sini..."
                            rows={2}
                            className="w-full bg-slate-900/80 border border-slate-700 rounded-lg p-2 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                          />
                        </div>

                      </div>
                    )}
                  </div>
                  
                  `;
  content = content.substring(0, sIdx) + replacement + content.substring(endOfHeader);
  fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
  console.log('Mobile topbar replaced.');
} else {
  console.log('Failed to find mobile topbar boundaries.');
}

