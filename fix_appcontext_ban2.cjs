const fs = require('fs');
let content = fs.readFileSync('src/context/AppContext.tsx', 'utf8');

const anchor = `  const unmuteUser = (idOrPhone: string) => {
    setMutedUsers(prev => {
      const copy = { ...prev };
      delete copy[idOrPhone];
      return copy;
    });
  };`;

const replacement = `  const unmuteUser = (idOrPhone: string) => {
    setMutedUsers(prev => {
      const copy = { ...prev };
      delete copy[idOrPhone];
      return copy;
    });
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
    const u = usersRef.current.find(u => u.id === userId) || users.find(u => u.id === userId);
    return !!u?.isBanned;
  };`;

content = content.replace(anchor, replacement);
fs.writeFileSync('src/context/AppContext.tsx', content, 'utf8');
console.log('Done AppContext ban 2');
