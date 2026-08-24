const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const oldHeaderStart = `{/* Header with Back Button (3 Baris Compact untuk Mobile) */}`;
const oldHeaderEnd = `{/* Chat Bubbles */}`;

const sIdx = content.indexOf(oldHeaderStart);
const eIdx = content.indexOf(oldHeaderEnd);

if (sIdx !== -1 && eIdx !== -1) {
  const replacement = `{/* Header with Back Button (3 Baris Compact untuk Mobile) */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-3 bg-slate-900/95 border-b border-slate-800 rounded-t-2xl w-full text-xs shrink-0 z-10 flex-none transition-all duration-300">
                    
                    {/* Sisi Kiri: Nav & Name */}
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setMobileChatView('LIST')}
                        className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-extrabold rounded-lg text-xs shrink-0 border border-slate-700 shadow flex items-center justify-center md:hidden"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 flex-1 overflow-hidden">
                        <div className="flex items-center gap-1.5 cursor-pointer" onClick={() => setShowMobileTopbar(!showMobileTopbar)}>
                          <h3 className="truncate max-w-[150px] sm:max-w-[200px] font-bold text-emerald-400">
                            {displayHeaderUsername}
                          </h3>
                          <div className="sm:hidden">
                            {showMobileTopbar ? <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                          </div>
                        </div>
                        {isMutedActive && (
                          <span className="px-1.5 py-0.5 bg-rose-600/20 text-rose-400 border border-rose-600/50 rounded text-[9px] font-bold shrink-0 flex items-center gap-1">🚫 Muted</span>
                        )}
                        <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400 overflow-hidden">
                           <span className="px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded font-mono shrink-0">
                             #{activeOrder.id.slice(-6).toUpperCase()}
                           </span>
                           <span className="truncate">
                             {activeOrder.game_name} - {activeOrder.package_name}
                           </span>
                           <span className="font-black text-emerald-400 shrink-0 ml-1">
                             Rp {(activeOrder.price ?? 0).toLocaleString('id-ID')}
                           </span>
                        </div>
                      </div>
                    </div>

                    {/* Sisi Kanan: Actions */}
                    <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto mt-2 sm:mt-0 overflow-x-auto pb-1 sm:pb-0 custom-scrollbar">
                      {(() => {
                         const matchingOrder = orders.find(o => o.id === selectedOrderId || o.customer_id === activeCustId);
                         const proofUrl = activeOrder.proofOfPayment || activeOrder.payment_proof || matchingOrder?.proofOfPayment || matchingOrder?.payment_proof;
                         const targetOrderForProof = foundOrder || matchingOrder || activeOrder;
                         if (proofUrl) {
                           return (
                             <button
                               type="button"
                               onClick={() => setViewingProofOrder(targetOrderForProof as any)}
                               className="px-2.5 py-1.5 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-bold rounded-lg text-[10px] sm:text-xs flex items-center justify-center gap-1 shadow transition-transform active:scale-95 shrink-0"
                             >
                               💳 Bukti
                             </button>
                           );
                         }
                         return null;
                      })()}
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
                            className="bg-slate-800 border border-slate-700 text-[10px] sm:text-xs text-[#00E676] rounded-lg px-2 py-1.5 font-bold shadow cursor-pointer min-w-[90px] focus:outline-none shrink-0"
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
                        <span className="px-2 py-1 bg-slate-800 text-[#00E676] rounded-lg text-[10px] sm:text-xs font-bold border border-slate-700 shadow text-center shrink-0">
                          {activeOrder.status}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Mobile Dropdown Info Details */}
                  {showMobileTopbar && (
                    <div className="sm:hidden flex flex-col gap-2 p-3 bg-slate-900 border-b border-slate-800 text-xs shrink-0 z-10 flex-none animate-in fade-in slide-in-from-top-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 overflow-hidden">
                          <span className="px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded font-mono text-[9px] shrink-0">
                            #{activeOrder.id.slice(-6).toUpperCase()}
                          </span>
                          <span className="truncate text-[11px] font-semibold text-slate-200">
                            {activeOrder.game_name} - {activeOrder.package_name}
                          </span>
                        </div>
                        <span className="text-[11px] font-black text-emerald-400 shrink-0">
                          Rp {(activeOrder.price ?? 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="bg-slate-800/60 p-2 rounded-xl w-full text-[10px] text-slate-300 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-amber-400 font-bold flex items-center gap-1"><Edit2 className="w-3 h-3"/> Catatan Order:</span>
                          <button 
                            onClick={() => {
                              saveChatNote(selectedOrderId, currentChatNoteInput);
                              alert('Catatan pelanggan berhasil disimpan!');
                            }}
                            className="text-[#00E676] font-bold px-2 py-0.5 bg-[#00E676]/10 rounded hover:bg-[#00E676]/20 transition-colors"
                          >
                            Simpan
                          </button>
                        </div>
                        <textarea
                          value={currentChatNoteInput}
                          onChange={e => setCurrentChatNoteInput(e.target.value)}
                          placeholder="Tulis detail catatan khusus di sini..."
                          rows={2}
                          className="w-full bg-slate-900/80 border border-slate-700 rounded-lg p-2 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Desktop Catatan Order Pane */}
                  <div className="hidden sm:flex p-2 bg-slate-900 border-b border-slate-800 items-start gap-2">
                    <span className="text-amber-400 font-bold flex items-center gap-1 text-[10px] shrink-0 pt-1.5 whitespace-nowrap"><Edit2 className="w-3.5 h-3.5"/> Catatan:</span>
                    <input
                      type="text"
                      value={currentChatNoteInput}
                      onChange={e => setCurrentChatNoteInput(e.target.value)}
                      placeholder="Tulis catatan order/login..."
                      className="flex-1 min-w-0 bg-slate-900/80 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200 text-xs placeholder-slate-500 focus:outline-none focus:border-amber-500"
                    />
                    <button 
                      onClick={() => {
                        saveChatNote(selectedOrderId, currentChatNoteInput);
                        alert('Catatan pelanggan berhasil disimpan!');
                      }}
                      className="text-[#00E676] font-bold px-3 py-1.5 bg-[#00E676]/10 rounded-lg hover:bg-[#00E676]/20 transition-colors text-xs shrink-0 border border-[#00E676]/20 shadow"
                    >
                      Simpan
                    </button>
                  </div>
                  `;
  content = content.substring(0, sIdx) + replacement + content.substring(eIdx);
  fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
  console.log('Admin chat topbar replaced.');
} else {
  console.log('Failed to find chat topbar boundaries.');
}
