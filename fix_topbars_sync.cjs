const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

// 1. Mobile Topbar Status Dropdown Replacement
const mobileStart = `{(() => {
                        const s = (activeOrder.status || 'NEW').toUpperCase();`;
const mobileEnd = `})()}`;

const mIdx = content.indexOf(mobileStart);
if (mIdx !== -1) {
  const mEndIdx = content.indexOf(mobileEnd, mIdx) + mobileEnd.length;
  const replacementMobile = `{(() => {
                        const matchingOrder = orders.find(o => o.id === selectedOrderId || o.customer_id === activeCustId);
                        const activeOrderObj = matchingOrder || activeOrder;
                        const currentStatusRaw = activeOrderObj?.status || selectedChatRoom?.orderStatus || selectedChatRoom?.status || 'NEW';
                        const currentStatusConfig = getStatusBadgeConfig(currentStatusRaw);

                        return isOwner ? (
                          <>
                            <select
                              value={currentStatusConfig.label}
                              onChange={e => handleStatusChange(activeOrder?.id || selectedOrderId, e.target.value)}
                              className={\`border text-[10px] sm:text-xs rounded-lg px-2 py-1.5 font-bold shadow cursor-pointer min-w-[110px] sm:min-w-[130px] focus:outline-none shrink-0 transition-colors \${currentStatusConfig.colorClass}\`}
                            >
                              <option value="NEW" className="bg-slate-900 text-blue-400 font-bold">NEW</option>
                              <option value="BOOKING" className="bg-slate-900 text-amber-400 font-bold">BOOKING</option>
                              <option value="PROSES WORKER" className="bg-slate-900 text-purple-400 font-bold">PROSES WORKER</option>
                              <option value="SELESAI" className="bg-slate-900 text-emerald-400 font-bold">SELESAI</option>
                              <option value="CANCEL" className="bg-slate-900 text-rose-400 font-bold">CANCEL</option>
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
                              onClick={() => handleDeleteChat(activeOrder?.id || selectedOrderId)}
                              className="p-1.5 bg-red-500/20 hover:bg-red-500 text-red-400 hover:text-white rounded-lg border border-red-500/30 transition-colors shadow shrink-0"
                              title="Hapus Chat"
                            >
                              <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className={\`px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold border shadow text-center shrink-0 \${currentStatusConfig.colorClass}\`}>
                            {currentStatusConfig.label}
                          </span>
                        );
                      })()}`;
  content = content.substring(0, mIdx) + replacementMobile + content.substring(mEndIdx);
  console.log('Mobile topbar replaced.');
} else {
  console.error('Mobile topbar pattern not found.');
}

// 2. Desktop Topbar Status Select Replacement
const desktopSelectStart = `<select
                                  value={
                                    activeOrder.status === 'BELUM_ORDER' ? 'NEW' :`;
const desktopSelectEnd = `</select>`;

const dIdx = content.indexOf(desktopSelectStart);
if (dIdx !== -1) {
  const dEndIdx = content.indexOf(desktopSelectEnd, dIdx) + desktopSelectEnd.length;
  const replacementDesktop = `{(() => {
                                  const matchingOrder = orders.find(o => o.id === selectedOrderId || o.customer_id === activeCustId);
                                  const activeOrderObj = matchingOrder || activeOrder;
                                  const currentStatusRaw = activeOrderObj?.status || selectedChatRoom?.orderStatus || selectedChatRoom?.status || 'NEW';
                                  const currentStatusConfig = getStatusBadgeConfig(currentStatusRaw);
                                  return (
                                    <select
                                      value={currentStatusConfig.label}
                                      onChange={e => handleStatusChange(activeOrder?.id || selectedOrderId, e.target.value)}
                                      className={\`border text-xs rounded-xl px-3 py-1.5 font-bold cursor-pointer shadow focus:outline-none transition-colors \${currentStatusConfig.colorClass}\`}
                                    >
                                      <option value="NEW" className="bg-slate-900 text-blue-400 font-bold">NEW</option>
                                      <option value="BOOKING" className="bg-slate-900 text-amber-400 font-bold">BOOKING</option>
                                      <option value="PROSES WORKER" className="bg-slate-900 text-purple-400 font-bold">PROSES WORKER</option>
                                      <option value="SELESAI" className="bg-slate-900 text-emerald-400 font-bold">SELESAI</option>
                                      <option value="CANCEL" className="bg-slate-900 text-rose-400 font-bold">CANCEL</option>
                                    </select>
                                  );
                                })()}`;
  content = content.substring(0, dIdx) + replacementDesktop + content.substring(dEndIdx);
  console.log('Desktop topbar replaced.');
} else {
  console.error('Desktop topbar pattern not found.');
}

fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
