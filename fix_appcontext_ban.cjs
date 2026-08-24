const fs = require('fs');
let content = fs.readFileSync('src/context/AppContext.tsx', 'utf8');

// Add types
const typeAnchor = `  unmuteUser: (idOrPhone: string) => void;`;
const typeReplace = `  unmuteUser: (idOrPhone: string) => void;
  banUser: (userId: string) => Promise<void>;
  unbanUser: (userId: string) => Promise<void>;
  isUserBanned: (userId: string) => boolean;`;
content = content.replace(typeAnchor, typeReplace);

// Add implementations
const implAnchor = `  const unmuteUser = (idOrPhone: string) => {
    const updated = { ...mutedUsers };
    delete updated[idOrPhone];
    setMutedUsers(updated);
    localStorage.setItem('entong_muted_users', JSON.stringify(updated));
  };`;
const implReplace = `  const unmuteUser = (idOrPhone: string) => {
    const updated = { ...mutedUsers };
    delete updated[idOrPhone];
    setMutedUsers(updated);
    localStorage.setItem('entong_muted_users', JSON.stringify(updated));
  };

  const banUser = async (userId: string) => {
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      const { db } = await import('../lib/firebase');
      await updateDoc(doc(db, 'users', userId), { isBanned: true });
    } catch (e) {
      console.error(e);
    }
  };

  const unbanUser = async (userId: string) => {
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      const { db } = await import('../lib/firebase');
      await updateDoc(doc(db, 'users', userId), { isBanned: false });
    } catch (e) {
      console.error(e);
    }
  };

  const isUserBanned = (userId: string) => {
    const u = users.find(u => u.id === userId);
    return !!u?.isBanned;
  };`;
content = content.replace(implAnchor, implReplace);

// Add to context value
const exportAnchor = `        mutedUsers, isUserMuted, getMuteRemainingSeconds, muteUser, unmuteUser,`;
const exportReplace = `        mutedUsers, isUserMuted, getMuteRemainingSeconds, muteUser, unmuteUser,
        banUser, unbanUser, isUserBanned,`;
content = content.replace(exportAnchor, exportReplace);

fs.writeFileSync('src/context/AppContext.tsx', content, 'utf8');
console.log('Done AppContext');
