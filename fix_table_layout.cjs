const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const sIdx = content.indexOf('<table className="w-full text-left text-xs min-w-max border-collapse">');
const eIdx = content.indexOf('</table>', sIdx) + 8;

if (sIdx > -1 && eIdx > -1) {
  const replacement = `<table className="table-fixed w-full text-left text-[11px] md:text-xs border-collapse">
                  <thead className="bg-[#202c33] text-slate-300 border-b border-slate-700 sticky top-0 z-10 shadow-sm">
                    <tr>
                      <th className="py-2 px-1.5 font-semibold w-[10%]">ID Order</th>
                      <th className="py-2 px-1.5 font-semibold w-[8%]">Cloud</th>
                      <th className="py-2 px-1.5 font-semibold w-[15%]">Customer</th>
                      <th className="py-2 px-1.5 font-semibold w-[22%]">Game & Paket</th>
                      <th className="py-2 px-1.5 font-semibold w-[11%]">Harga</th>
                      <th className="py-2 px-1.5 font-semibold w-[10%]">Bukti</th>
                      <th className="py-2 px-1.5 font-semibold w-[12%]">Status</th>
                      <th className="py-2 px-1.5 font-semibold w-[12%] text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {adminLiveOrders.filter(o => o.status !== 'BELUM_ORDER').map(ord => (
                      <tr key={ord.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-2 px-1.5 truncate">
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-[10px] text-[#00E676] font-bold truncate">
                              #{ord.id.replace('ord-', '')}
                            </span>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(ord.id);
                                alert('Copied ID: ' + ord.id);
                              }}
                              className="text-slate-400 hover:text-[#00E676] active:scale-95 transition-transform flex-shrink-0"
                              title="Copy ID"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-2 px-1.5 truncate">
                          <button
                            type="button"
                            onClick={() => {
                              const val = prompt('Ubah Nomor Cloud untuk Order #' + ord.id, ord.cloud_number || '');
                              if (val !== null) {
                                updateOrder({ ...ord, cloud_number: val.trim() });
                              }
                            }}
                            className="w-full text-center py-1 bg-sky-950/80 hover:bg-sky-900 border border-sky-500/40 rounded flex items-center justify-center gap-1 shadow-sm transition-colors text-[9px] font-mono font-extrabold text-sky-300 truncate"
                            title="Edit Cloud Number"
                          >
                            ☁️ {ord.cloud_number || '-'}
                          </button>
                        </td>
                        <td className="py-2 px-1.5 truncate">
                          <div className="flex flex-col leading-tight truncate">
                            <span className="font-semibold text-slate-100 truncate">{ord.customer_name}</span>
                            {ord.game_username && (
                              <span className="text-[9px] text-slate-400 truncate font-mono">@{ord.game_username}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-1.5 truncate">
                          <div className="cursor-help flex flex-col leading-tight truncate" title={ord.game_name + ' - ' + ord.package_name}>
                            <div className="text-slate-200 font-semibold truncate">{ord.game_name}</div>
                            <div className="text-slate-400 text-[9px] truncate mt-0.5">{ord.package_name}</div>
                          </div>
                        </td>
                        <td className="py-2 px-1.5 truncate">
                          <span className="text-emerald-400 font-bold truncate">
                            Rp {(ord?.price ?? 0)?.toLocaleString?.('id-ID')}
                          </span>
                        </td>
                        <td className="py-2 px-1.5 truncate">
                          {ord.payment_proof ? (
                            <button
                              onClick={() => setViewingProofOrder(ord)}
                              className="w-full py-1 bg-[#005C4B]/40 hover:bg-[#005C4B] text-[#00E676] rounded border border-[#00E676]/40 flex items-center justify-center gap-1 text-[9px] font-bold shadow transition-colors truncate"
                            >
                              <FileText className="w-3 h-3 flex-shrink-0" /> Bukti
                            </button>
                          ) : (
                            <span className="text-[9px] text-slate-500 italic block text-center truncate">Tanpa Foto</span>
                          )}
                        </td>
                        <td className="py-2 px-1.5 truncate">
                          {isAdmin ? (
                            <select
                              value={ord.status}
                              onChange={e => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                              className="w-full bg-[#202c33] border border-slate-700 text-[9px] text-[#00E676] rounded-md px-1 py-1 font-bold shadow cursor-pointer focus:outline-none focus:border-[#00E676] truncate"
                            >
                              <option value="BOOKING">BOOKING</option>
                              <option value="ANTRIAN_LOGIN">ANTRIAN_LOGIN</option>
                              <option value="PROSES_WORKER">PROSES</option>
                              <option value="BUTUH_LOGIN_ULANG">LOGIN_ULANG</option>
                              <option value="SELESAI">SELESAI</option>
                              <option value="BATAL">BATAL</option>
                            </select>
                          ) : (
                            <div className="scale-75 origin-left truncate">
                              {renderStatusBadge(ord.status)}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-1.5 truncate">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => setSelectedOrderForAccount(ord)}
                              className="p-1.5 bg-amber-950/80 hover:bg-amber-900 border border-amber-600/60 text-amber-300 rounded shadow-sm transition-colors flex-shrink-0"
                              title="Data Akun"
                            >
                              <Lock className="w-3.5 h-3.5" />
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
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                            {isAdmin && (
                              <button
                                onClick={() => {
                                  if (confirm('Hapus order ini?')) deleteOrder(ord.id);
                                }}
                                className="p-1.5 bg-red-950/50 hover:bg-red-900 border border-red-900/50 text-red-400 rounded shadow-sm transition-colors flex-shrink-0"
                                title="Hapus Order"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>`;

  content = content.substring(0, sIdx) + replacement + content.substring(eIdx);
  fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
  console.log("Replaced successfully!");
} else {
  console.log("Could not find table tags.");
}
