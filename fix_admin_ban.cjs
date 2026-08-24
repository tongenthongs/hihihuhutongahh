const fs = require('fs');
let content = fs.readFileSync('src/components/admin/AdminPortal.tsx', 'utf8');

const useAppAnchor = `    updateOrderStatus, sendMessage, clearOrderChats, markChatAsRead, saveItem, deleteItem, saveQuickReply, deleteQuickReply,`;
const useAppReplace = `    updateOrderStatus, sendMessage, clearOrderChats, markChatAsRead, saveItem, deleteItem, saveQuickReply, deleteQuickReply,
    banUser, unbanUser,`;
content = content.replace(useAppAnchor, useAppReplace);

const buttonAnchor = `                      {/* Anti-Spam Mute Status Controls */}`;
const buttonReplace = `                      {/* Banned Controls */}
                      {u.isBanned ? (
                        <div className="p-2.5 bg-red-950/70 border border-red-500/50 rounded-xl flex items-center justify-between text-xs shadow-md mb-2">
                          <div className="flex items-center gap-1.5 text-red-300 font-extrabold text-[11px]">
                            <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                            <span>🚫 AKUN DIBLOKIR</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => unbanUser(u.id)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] rounded-lg shadow transition-colors"
                          >
                            ✅ Unban User
                          </button>
                        </div>
                      ) : (
                        <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl flex items-center justify-between text-xs shadow-md mb-2">
                          <div className="flex items-center gap-1.5 text-emerald-400 font-extrabold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>✅ AKUN AKTIF</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if(confirm('Yakin ingin memblokir permanen user ini?')) {
                                banUser(u.id);
                              }
                            }}
                            className="px-2.5 py-1 bg-red-900/80 hover:bg-red-800 border border-red-700/50 text-red-100 font-bold text-[10px] rounded-lg shadow transition-colors"
                          >
                            🚫 Ban User
                          </button>
                        </div>
                      )}

                      {/* Anti-Spam Mute Status Controls */}`;
content = content.replace(buttonAnchor, buttonReplace);

fs.writeFileSync('src/components/admin/AdminPortal.tsx', content, 'utf8');
console.log('Done AdminPortal ban');
