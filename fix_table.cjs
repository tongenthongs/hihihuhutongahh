const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const targetStr = `            <div className="bg-[#111b21] rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#202c33] text-slate-300 border-b border-slate-700">
                  <tr>
                    <th className="p-3.5">ID Order</th>
                    <th className="p-3.5">Cloud #</th>
                    <th className="p-3.5">Customer</th>
                    <th className="p-3.5">Game & Paket</th>
                    <th className="p-3.5">Harga</th>
                    <th className="p-3.5">Bukti Bayar</th>
                    <th className="p-3.5">Status (Admin Only)</th>
                    <th className="p-3.5">Worker</th>
                    <th className="p-3.5">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {adminLiveOrders.filter(o => o.status !== 'BELUM_ORDER').map(ord => (
                    <tr key={ord.id} className="hover:bg-[#202c33]/40">
                      <td className="p-3.5 font-mono text-[#00E676]">#{ord.id}</td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 bg-sky-950/80 text-sky-300 border border-sky-500/40 rounded-lg text-[11px] font-mono font-extrabold flex items-center gap-1 shadow">
                            ☁️ {ord.cloud_number || 'No Cloud'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const val = prompt('Ubah Nomor Cloud untuk Order #' + ord.id, ord.cloud_number || '');
                              if (val !== null) {
                                updateOrder({ ...ord, cloud_number: val.trim() });
                              }
                            }}
                            className="text-[10px] text-slate-400 hover:text-[#00E676] underline font-semibold"
                            title="Edit Cloud Number"
                          >
                            Edit
                          </button>
                        </div>
                      </td>
                      <td className="p-3.5 font-semibold text-slate-100">{ord.customer_name}</td>
                      <td className="p-3.5 text-slate-300">{ord.game_name} - {ord.package_name}</td>
                      <td className="p-3.5 font-bold text-emerald-400">Rp {(ord?.price ?? 0)?.toLocaleString?.('id-ID')}</td>
                      <td className="p-3.5">
                        {ord.payment_proof ? (
                          <button
                            onClick={() => setViewingProofOrder(ord)}
                            className="px-2.5 py-1 bg-[#005C4B]/40 hover:bg-[#005C4B] text-[#00E676] rounded border border-[#00E676]/40 flex items-center gap-1 text-[11px] font-bold shadow"
                          >
                            <FileText className="w-3.5 h-3.5" /> Cek Bukti
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-500 italic">Tanpa Foto</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        {isAdmin ? (
                          <select
                            value={ord.status}
                            onChange={e => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                            className="bg-[#202c33] border border-slate-700 text-xs text-[#00E676] rounded-xl px-3 py-2 font-bold shadow"
                          >
                            <option value="BOOKING">⏳ BOOKING</option>
                            <option value="ANTRIAN_LOGIN">🕒 ANTRIAN LOGIN</option>
                            <option value="PROSES_WORKER">⚡ PROSES WORKER</option>
                            <option value="BUTUH_LOGIN_ULANG">⚠️ BUTUH LOGIN ULANG</option>
                            <option value="SELESAI">✓ SELESAI</option>
                            <option value="BATAL">✕ BATAL</option>
                          </select>
                        ) : (
                          renderStatusBadge(ord.status)
                        )}
                      </td>
                      <td className="p-3.5 text-slate-300">{ord.worker_name || '-'}</td>
                      <td className="p-3.5 flex gap-2">
                        <button
                          onClick={() => {
                            const targetRoom = ord.customer_id ? (ord.customer_id.startsWith('guest_') || ord.customer_id.startsWith('room_') ? ord.customer_id : \`room_\${ord.customer_id}\`)
                                               : (ord.id.startsWith('room_') ? ord.id : \`room_\${ord.id}\`);
                            setSelectedOrderId(targetRoom.startsWith('room_') ? targetRoom : \`room_\${targetRoom}\`);
                            setActiveMenu('chat');
                          }}
                          className="px-2 py-1 bg-[#005C4B] hover:bg-[#004d40] text-[#00E676] rounded text-xs font-bold border border-[#00E676]/40 flex items-center gap-1 shadow"
                          title="Chat Pelanggan"
                        >
                          <MessageSquare className="w-3.5 h-3.5" /> Chat
                        </button>
                        <button
                          onClick={() => setSelectedOrderForAccount(ord)}
                          className="px-2 py-1 bg-amber-950/80 hover:bg-amber-900 border border-amber-600/60 text-amber-300 rounded text-xs font-bold flex items-center gap-1"
                        >
                          🔑 Data Akun
                        </button>
                        <button
                          onClick={() => {
                            setEditingOrder(ord);
                            setShowOrderModal(true);
                          }}
                          className="px-2.5 py-1 bg-[#202c33] text-amber-400 rounded hover:bg-slate-700"
                        >
                          Edit
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => {
                              if (confirm('Hapus order ini?')) deleteOrder(ord.id);
                            }}
                            className="px-2.5 py-1 bg-red-950/50 text-red-400 rounded hover:bg-red-900"
                          >
                            Hapus
                          </button>
                        )}`;

const replacementStr = `            <div className="bg-[#111b21] rounded-xl border border-slate-800 overflow-hidden shadow-xl">
              <table className="table-auto w-full text-left text-xs">
                <thead className="bg-[#202c33] text-slate-300 border-b border-slate-700">
                  <tr>
                    <th className="py-2 px-3 font-semibold">ID Order</th>
                    <th className="py-2 px-3 font-semibold">Customer</th>
                    <th className="py-2 px-3 font-semibold">Game & Paket</th>
                    <th className="py-2 px-3 font-semibold">Harga</th>
                    <th className="py-2 px-3 font-semibold">Bukti Bayar</th>
                    <th className="py-2 px-3 font-semibold">Status (Admin Only)</th>
                    <th className="py-2 px-3 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {adminLiveOrders.filter(o => o.status !== 'BELUM_ORDER').map(ord => (
                    <tr key={ord.id} className="hover:bg-slate-800/50 transition-all border-b border-slate-800/60">
                      <td className="py-2 px-3">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#00E676]/10 text-[#00E676] border border-[#00E676]/30 rounded text-[10px] font-mono font-bold cursor-pointer hover:bg-[#00E676]/20 transition-colors"
                              onClick={() => { navigator.clipboard.writeText(ord.id); alert('ID Order disalin!'); }}
                              title="Copy ID">
                          #{ord.id.substring(0,8)}...
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-semibold text-white truncate max-w-[120px]">{ord.customer_name}</div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="text-slate-300 truncate max-w-[150px] md:max-w-[200px]" title={\`\${ord.game_name} - \${ord.package_name}\`}>
                          {ord.game_name} - {ord.package_name}
                        </div>
                      </td>
                      <td className="py-2 px-3 font-bold text-emerald-400">
                        Rp {(ord?.price ?? 0)?.toLocaleString?.('id-ID')}
                      </td>
                      <td className="py-2 px-3">
                        {ord.payment_proof ? (
                          <button
                            onClick={() => setViewingProofOrder(ord)}
                            className="px-2 py-1 bg-[#005C4B]/40 hover:bg-[#005C4B] text-[#00E676] rounded border border-[#00E676]/40 flex items-center gap-1 text-[10px] font-bold shadow"
                          >
                            <FileText className="w-3 h-3" /> Cek Bukti
                          </button>
                        ) : (
                          <span className="inline-flex px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded text-[10px] italic">Tanpa Foto</span>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        {isAdmin ? (
                          <select
                            value={ord.status}
                            onChange={e => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                            className="bg-[#202c33] border border-slate-700 text-[11px] text-[#00E676] rounded-lg px-2 py-1 font-bold shadow focus:outline-none focus:border-[#00E676]"
                          >
                            <option value="BOOKING">⏳ BOOKING</option>
                            <option value="ANTRIAN_LOGIN">🕒 ANTRIAN LOGIN</option>
                            <option value="PROSES_WORKER">⚡ PROSES WORKER</option>
                            <option value="BUTUH_LOGIN_ULANG">⚠️ BUTUH LOGIN ULANG</option>
                            <option value="SELESAI">✓ SELESAI</option>
                            <option value="BATAL">✕ BATAL</option>
                          </select>
                        ) : (
                          renderStatusBadge(ord.status)
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            onClick={() => setSelectedOrderForAccount(ord)}
                            className="px-2 py-1 bg-amber-950/80 hover:bg-amber-900 border border-amber-600/60 text-amber-300 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm"
                            title="Intip Pw/Uang Game"
                          >
                            🔑 Data Akun
                          </button>
                          <button
                            onClick={() => {
                              const targetRoom = ord.customer_id ? (ord.customer_id.startsWith('guest_') || ord.customer_id.startsWith('room_') ? ord.customer_id : \`room_\${ord.customer_id}\`)
                                                 : (ord.id.startsWith('room_') ? ord.id : \`room_\${ord.id}\`);
                              setSelectedOrderId(targetRoom.startsWith('room_') ? targetRoom : \`room_\${targetRoom}\`);
                              setActiveMenu('chat');
                            }}
                            className="px-2 py-1 bg-[#005C4B] hover:bg-[#004d40] text-[#00E676] rounded border border-[#00E676]/40 flex items-center gap-1 text-[10px] font-bold shadow-sm"
                            title="Direct Link ke Room Chat Customer"
                          >
                            💬 Chat
                          </button>
                          <button
                            onClick={() => {
                              setEditingOrder(ord);
                              setShowOrderModal(true);
                            }}
                            className="px-2 py-1 bg-[#202c33] hover:bg-slate-700 text-amber-400 rounded border border-slate-600 text-[10px] font-bold shadow-sm"
                          >
                            Edit
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => {
                                if (confirm('Hapus order ini?')) deleteOrder(ord.id);
                              }}
                              className="px-2 py-1 bg-red-950/50 hover:bg-red-900 text-red-400 rounded border border-red-900/50 text-[10px] font-bold shadow-sm"
                            >
                              Hapus
                            </button>
                          )}`;

content = content.replace(targetStr, replacementStr);

fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
console.log("Replaced Order Table");
