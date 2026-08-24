import imageCompression from 'browser-image-compression';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

/**
 * Optimasi URL avatar Google agar tidak mengambil versi resolusi besar/mentah.
 * Merubah parameter sizing akhir (misal =s96-c) menjadi =s400-c.
 */
export const optimizeGoogleAvatarUrl = (url?: string): string => {
  if (!url) return '';
  if (url.includes('googleusercontent.com')) {
    return url.replace(/=s\d+(-c)?$/, '=s400-c').replace(/\?[^?]*$/, '');
  }
  return url;
};

/**
 * Kompresi upload gambar manual menggunakan browser-image-compression,
 * mengunggahnya ke Firebase Storage di path avatars/${uid},
 * dan memperbarui Auth Profile (photoURL) serta Firestore (photoURL & avatar).
 */
export const handleUploadAvatar = async (file: File, userId: string): Promise<string> => {
  const options = {
    maxSizeMB: 0.2, // Maksimal 200KB
    maxWidthOrHeight: 400,
    useWebWorker: true,
  };

  let downloadURL = '';

  try {
    const compressedFile = await imageCompression(file, options);
    const storage = getStorage();
    const storageRef = ref(storage, `avatars/${userId}`);
    await uploadBytes(storageRef, compressedFile);
    downloadURL = await getDownloadURL(storageRef);
  } catch (storageErr) {
    console.warn("Firebase Storage avatar upload failed, falling back to Base64 Data URL:", storageErr);
    // Fallback to Base64 Data URL so upload never fails in restricted sandbox environments
    downloadURL = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // EKSEKUSI WAJIB (Promise.all): updateProfile & updateDoc dijalankan berbarengan
  const userRef = doc(db, 'users', userId);
  const updateTasks: Promise<any>[] = [
    updateDoc(userRef, { 
      photoURL: downloadURL,
      avatar: downloadURL, 
      updatedAt: new Date().toISOString() 
    }).catch(async (docErr) => {
      // Jika doc belum ada, fallback ke setDoc dengan merge
      const { setDoc } = await import('firebase/firestore');
      return setDoc(userRef, {
        id: userId,
        uid: userId,
        photoURL: downloadURL,
        avatar: downloadURL,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    })
  ];

  if (auth.currentUser && auth.currentUser.uid === userId) {
    updateTasks.push(
      updateProfile(auth.currentUser, { photoURL: downloadURL }).catch(authErr => {
        console.warn("Could not update auth photoURL:", authErr);
      })
    );
  }

  await Promise.all(updateTasks);

  return downloadURL;
};

/**
 * Menghapus foto profil dari Firebase Auth dan Firestore.
 */
export const handleDeleteAvatar = async (userId: string): Promise<void> => {
  const userRef = doc(db, 'users', userId);
  const deleteTasks: Promise<any>[] = [
    updateDoc(userRef, {
      photoURL: '',
      avatar: '',
      updatedAt: new Date().toISOString()
    })
  ];

  if (auth.currentUser && auth.currentUser.uid === userId) {
    deleteTasks.push(
      updateProfile(auth.currentUser, { photoURL: '' }).catch(authErr => {
        console.warn("Could not clear auth photoURL:", authErr);
      })
    );
  }

  await Promise.all(deleteTasks);
};
