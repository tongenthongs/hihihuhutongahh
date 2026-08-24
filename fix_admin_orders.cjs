const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const sIdx = content.indexOf(`        {activeMenu === 'orders' && (`);
const eIdx = content.indexOf(`        {activeMenu === 'history' && (`);

if (sIdx !== -1 && eIdx !== -1) {
  const replacement = `        {activeMenu === 'orders' && (
          <div className="flex-1 p-3 md:p-6 overflow-y-auto space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h2 className="text-base md:text-lg font-bold text-slate-100">Database Seluruh Orderan Joko</h2>
                <p className="text-[10px] md:text-xs text-slate-400">Kelola, ubah status, edit, atau hapus data order.</p>
              </div>
              <button
                onClick={() => {
                  setEditingOrder({
                    id: 'ord-' + Date.now(),
                    customer_id: 'cust-manual',
                    customer_name: getNextCustCode(),
                    customer_phone: '',
                    game_name: 'Mobile Legends',
                    package_name: 'Epic to Legend',
                    price: 50000,
                    status: 'BOOKING',
                    game_username: '',
                    game_password: '',
                    login_method: 'Moonton',
                    created: new Date().toISOString(),
                    updated: new Date().toISOString()
                  });
                  setShowOrderModal(true);
                }}
                className="w-full sm:w-auto px-4 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl text-xs shadow-lg flex items-center justify-center"
              >
                + Tambah Order Baru
              </button>
            </div>
            
            {/* Desktop Table View (hidden on small screens) */}
            <div className="hidden md:flex rounded-2xl border border-slate-800 bg-slate-900/90 shadow-2xl overflow-hidden flex-col max-h-[calc(100vh-140px)]">
              <div className="overflow-x-auto overflow-y-auto custom-scrollbar h-full">
                <table className="table-fixed w-full text-left text-xs border-collapse">
                  <thead className="bg-[#202c33] text-slate-300 border-b border-slate-700 sticky top-0 z-10 shadow-sm">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold w-[12%]">ID Order</th>
                      <th className="py-2.5 px-2 font-semibold w-[18%]">Customer</th>
                      <th className="py-2.5 px-2 font-semibold w-[22%]">Game & Paket</th>
                      <th className="py-2.5 px-2 font-semibold w-[12%]">Harga</th>
                      <th className="py-2.5 px-2 font-semibold w-[10%]">Bukti</th>
                      <th className="py-2.5 px-2 font-semibold w-[14%]">Status</th>
                      <th className="py-2.5 px-2 font-semibold w-[12%] text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {adminLiveOrders.filter(o => o.status !== 'BELUM_ORDER').map(ord => (
                      <tr key={ord.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-2 px-3 truncate">
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-xs text-[#00E676] font-bold truncate">
                              #{ord.id.replace('ord-', '').substring(0, 8)}
                            </span>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(ord.id);
                                alert('Copied ID: ' + ord.id);
                              }}
                              className="text-slate-400 hover:text-[#00E676] active:scale-95 transition-transform flex-shrink-0"
                              title="Copy ID"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {ord.cloud_number && (
                            <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                              ☁️ {ord.cloud_number}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 truncate">
                          <div className="font-bold text-slate-200 text-xs truncate">
                            {ord.customer_name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">
                            {ord.customer_phone || '-'}
                          </div>
                        </td>
                        <td className="py-2 px-2 truncate">
                          <div className="font-bold text-emerald-400 text-xs truncate">
                            {ord.game_name}
                          </div>
                          <div className="text-[10px] text-slate-300 truncate mt-0.5" title={ord.package_name}>
                            {ord.package_name}
                          </div>
                        </td>
                        <td className="py-2 px-2 truncate">
                          <span className="text-emerald-400 font-bold truncate">
                            Rp {(ord?.price ?? 0)?.toLocaleString?.('id-ID')}
                          </span>
                        </td>
                        <td className="py-2 px-2 truncate">
                          {ord.payment_proof || ord.proofOfPayment ? (
                            <button
                              onClick={() => setViewingProofOrder(ord)}
                              className="w-full py-1 bg-[#005C4B]/40 hover:bg-[#005C4B] text-[#00E676] rounded border border-[#00E676]/40 flex items-center justify-center gap-1 text-[10px] font-bold shadow transition-colors truncate"
                            >
                              <FileText className="w-3.5 h-3.5 flex-shrink-0" /> Bukti
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500 italic block text-center truncate">Tanpa Foto</span>
                          )}
                        </td>
                        <td className="py-2 px-2 truncate">
                          {isAdmin ? (
                            <select
                              value={ord.status}
                              onChange={e => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                              className="w-full bg-[#202c33] border border-slate-700 text-[10px] text-[#00E676] rounded-lg px-2 py-1.5 font-bold shadow cursor-pointer focus:outline-none focus:border-[#00E676] truncate"
                            >
                              <option value="BOOKING">BOOKING</option>
                              <option value="ANTRIAN_LOGIN">ANTRIAN_LOGIN</option>
                              <option value="PROSES_WORKER">PROSES</option>
                              <option value="BUTUH_LOGIN_ULANG">LOGIN_ULANG</option>
                              <option value="SELESAI">SELESAI</option>
                              <option value="BATAL">BATAL</option>
                            </select>
                          ) : (
                            <div className="scale-90 origin-left truncate">
                              {renderStatusBadge(ord.status)}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 truncate">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setSelectedOrderForAccount(ord)}
                              className="p-1.5 bg-amber-950/80 hover:bg-amber-900 border border-amber-600/60 text-amber-300 rounded shadow-sm transition-colors flex-shrink-0"
                              title="Data Akun"
                            >
                              <Lock className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                const targetRoom = ord.customer_id ? (ord.customer_id.startsWith('guest_') || ord.customer_id.startsWith('room_') ? ord.customer_id : \`room_\${ord.customer_id}\`)
                                                   : (ord.id.startsWith('room_') ? ord.id : \`room_\${ord.id}\`);
                                setSelectedOrderId(targetRoom.startsWith('room_') ? targetRoom : \`room_\${targetRoom}\`);
                                setActiveMenu('chat');
                              }}
                              className="p-1.5 bg-[#005C4B] hover:bg-[#004d40] text-[#00E676] rounded border border-[#00E676]/40 shadow-sm transition-colors flex-shrink-0"
                              title="Chat Pelanggan"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <button
                                onClick={() => {
                                  if (confirm('Hapus order ini?')) deleteOrder(ord.id);
                                }}
                                className="p-1.5 bg-red-950/50 hover:bg-red-900 border border-red-900/50 text-red-400 rounded shadow-sm transition-colors flex-shrink-0"
                                title="Hapus Order"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Card Grid View (visible only on small screens) */}
            <div className="md:hidden grid grid-cols-1 gap-3">
              {adminLiveOrders.filter(o => o.status !== 'BELUM_ORDER').map(ord => (
                <div key={ord.id} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 flex flex-col gap-2 shadow-lg">
                  <div className="flex justify-between items-start">
                    <div className="flex flex-col gap-0.5">
                      <div className="font-mono text-xs text-[#00E676] font-bold flex items-center gap-1">
                        #{ord.id.replace('ord-', '').substring(0, 8)}
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(ord.id);
                            alert('Copied ID: ' + ord.id);
                          }}
                          className="text-slate-400 hover:text-[#00E676]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="font-bold text-slate-200 text-[11px] truncate">{ord.customer_name}</div>
                    </div>
                    {ord.payment_proof || ord.proofOfPayment ? (
                      <button
                        onClick={() => setViewingProofOrder(ord)}
                        className="px-2 py-1 bg-[#005C4B]/40 hover:bg-[#005C4B] text-[#00E676] rounded border border-[#00E676]/40 flex items-center justify-center gap-1 text-[10px] font-bold shadow"
                      >
                        <FileText className="w-3.5 h-3.5" /> Bukti
                      </button>
                    ) : (
                      <span className="text-[9px] text-slate-500 italic block text-center truncate">Tanpa Foto</span>
                    )}
                  </div>

                  <div className="bg-slate-800/40 rounded-xl p-2 flex flex-col gap-1 border border-slate-700/50">
                    <div className="text-[11px] font-bold text-emerald-400 truncate">{ord.game_name}</div>
                    <div className="text-[10px] text-slate-300 truncate">{ord.package_name}</div>
                    <div className="text-xs text-emerald-400 font-bold mt-0.5">
                      Rp {(ord?.price ?? 0)?.toLocaleString?.('id-ID')}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mt-1">
                    {isAdmin ? (
                      <select
                        value={ord.status}
                        onChange={e => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                        className="flex-1 bg-[#202c33] border border-slate-700 text-[10px] text-[#00E676] rounded-lg px-2 py-2 font-bold shadow cursor-pointer focus:outline-none focus:border-[#00E676]"
                      >
                        <option value="BOOKING">BOOKING</option>
                        <option value="ANTRIAN_LOGIN">ANTRIAN_LOGIN</option>
                        <option value="PROSES_WORKER">PROSES</option>
                        <option value="BUTUH_LOGIN_ULANG">LOGIN_ULANG</option>
                        <option value="SELESAI">SELESAI</option>
                        <option value="BATAL">BATAL</option>
                      </select>
                    ) : (
                      <div className="flex-1">
                        {renderStatusBadge(ord.status)}
                      </div>
                    )}
                    <button
                      onClick={() => setSelectedOrderForAccount(ord)}
                      className="p-2 bg-amber-950/80 hover:bg-amber-900 border border-amber-600/60 text-amber-300 rounded-lg shadow-sm transition-colors flex-shrink-0"
                    >
                      <Lock className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        const targetRoom = ord.customer_id ? (ord.customer_id.startsWith('guest_') || ord.customer_id.startsWith('room_') ? ord.customer_id : \`room_\${ord.customer_id}\`)
                                            : (ord.id.startsWith('room_') ? ord.id : \`room_\${ord.id}\`);
                        setSelectedOrderId(targetRoom.startsWith('room_') ? targetRoom : \`room_\${targetRoom}\`);
                        setActiveMenu('chat');
                      }}
                      className="p-2 bg-[#005C4B] hover:bg-[#004d40] text-[#00E676] rounded-lg border border-[#00E676]/40 shadow-sm transition-colors flex-shrink-0"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
`;

  content = content.substring(0, sIdx) + replacement + content.substring(eIdx);
  fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
  console.log('Orders View Desktop/Mobile responsive replaced.');
} else {
  console.log('Could not find orders view boundaries.');
}

