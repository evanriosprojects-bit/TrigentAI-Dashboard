import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { 
  getAuth, 
  Auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { 
  getFirestore, 
  Firestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp
} from 'firebase/firestore';
import { 
  getStorage, 
  FirebaseStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';
import { getAnalytics, Analytics } from 'firebase/analytics';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID
};

// Initialize Firebase
let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let firebaseStorage: FirebaseStorage | undefined;
let analytics: Analytics | null = null;

if (typeof window !== 'undefined') {
  if (!getApps().length) {
    app = initializeApp(firebaseConfig);
    console.log('🔥 Firebase initialized successfully');
  } else {
    app = getApps()[0];
  }
  
  auth = getAuth(app);
  db = getFirestore(app);
  firebaseStorage = getStorage(app);
  
  // Initialize Analytics (only in browser)
  try {
    analytics = getAnalytics(app);
    console.log('📊 Firebase Analytics initialized');
  } catch (error) {
    console.warn('Analytics initialization skipped:', error);
  }
}

// Create safe exports that throw helpful errors on server-side
const getAuthInstance = (): Auth => {
  if (!auth) {
    throw new Error('Auth is only available on the client side');
  }
  return auth;
};

const getDbInstance = (): Firestore => {
  if (!db) {
    throw new Error('Firestore is only available on the client side');
  }
  return db;
};

const getStorageInstance = (): FirebaseStorage => {
  if (!firebaseStorage) {
    throw new Error('Storage is only available on the client side');
  }
  return firebaseStorage;
};

// Firebase Service Class
export class FirebaseService {
  private static instance: FirebaseService;
  
  static getInstance(): FirebaseService {
    if (!FirebaseService.instance) {
      FirebaseService.instance = new FirebaseService();
    }
    return FirebaseService.instance;
  }

  // Check if Firebase is configured
  isConfigured(): boolean {
    return true; // Always configured with hardcoded config
  }

  // Authentication Methods
  async signIn(email: string, password: string): Promise<User> {
    const authInstance = getAuthInstance();
    const userCredential = await signInWithEmailAndPassword(authInstance, email, password);
    return userCredential.user;
  }

  async signUp(email: string, password: string, displayName?: string): Promise<User> {
    const authInstance = getAuthInstance();
    const userCredential = await createUserWithEmailAndPassword(authInstance, email, password);
    const user = userCredential.user;
    
    // Create user profile in Firestore
    await this.createUserProfile(user.uid, {
      email,
      displayName: displayName || email.split('@')[0],
      createdAt: new Date().toISOString()
    });
    
    return user;
  }

  async signOut(): Promise<void> {
    const authInstance = getAuthInstance();
    return signOut(authInstance);
  }

  onAuthStateChange(callback: (user: User | null) => void): () => void {
    const authInstance = getAuthInstance();
    return onAuthStateChanged(authInstance, callback);
  }

  getCurrentUser(): User | null {
    if (!auth) return null;
    return auth.currentUser;
  }

  // Firestore Methods - Users
  async createUserProfile(userId: string, data: any): Promise<void> {
    const dbInstance = getDbInstance();
    await setDoc(doc(dbInstance, 'users', userId), {
      ...data,
      created_at: Timestamp.now(),
      updated_at: Timestamp.now()
    });
  }

  async getUserProfile(userId: string): Promise<any> {
    const dbInstance = getDbInstance();
    const docSnap = await getDoc(doc(dbInstance, 'users', userId));
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    return null;
  }

  async updateUserProfile(userId: string, data: any): Promise<void> {
    const dbInstance = getDbInstance();
    await updateDoc(doc(dbInstance, 'users', userId), {
      ...data,
      updated_at: Timestamp.now()
    });
  }

  // Firestore Methods - Workspaces
  async createWorkspace(userId: string, data: any): Promise<string> {
    const dbInstance = getDbInstance();
    const workspaceRef = doc(collection(dbInstance, 'workspaces'));
    await setDoc(workspaceRef, {
      ...data,
      user_id: userId,
      created_at: Timestamp.now(),
      updated_at: Timestamp.now()
    });
    return workspaceRef.id;
  }

  async getWorkspaces(userId: string): Promise<any[]> {
    const dbInstance = getDbInstance();
    const q = query(
      collection(dbInstance, 'workspaces'),
      where('user_id', '==', userId),
      orderBy('updated_at', 'desc')
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async updateWorkspace(workspaceId: string, data: any): Promise<void> {
    const dbInstance = getDbInstance();
    await updateDoc(doc(dbInstance, 'workspaces', workspaceId), {
      ...data,
      updated_at: Timestamp.now()
    });
  }

  async deleteWorkspace(workspaceId: string): Promise<void> {
    const dbInstance = getDbInstance();
    await deleteDoc(doc(dbInstance, 'workspaces', workspaceId));
  }

  // Firestore Methods - Automations
  async createAutomation(userId: string, data: any): Promise<string> {
    const dbInstance = getDbInstance();
    const automationRef = doc(collection(dbInstance, 'automations'));
    await setDoc(automationRef, {
      ...data,
      user_id: userId,
      status: 'inactive',
      created_at: Timestamp.now(),
      updated_at: Timestamp.now()
    });
    return automationRef.id;
  }

  async getAutomations(userId: string): Promise<any[]> {
    const dbInstance = getDbInstance();
    const q = query(
      collection(dbInstance, 'automations'),
      where('user_id', '==', userId),
      orderBy('created_at', 'desc')
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async updateAutomation(automationId: string, data: any): Promise<void> {
    const dbInstance = getDbInstance();
    await updateDoc(doc(dbInstance, 'automations', automationId), {
      ...data,
      updated_at: Timestamp.now()
    });
  }

  async deleteAutomation(automationId: string): Promise<void> {
    const dbInstance = getDbInstance();
    await deleteDoc(doc(dbInstance, 'automations', automationId));
  }

  // Firestore Methods - Social Posts
  async createSocialPost(userId: string, data: any): Promise<string> {
    const dbInstance = getDbInstance();
    const postRef = doc(collection(dbInstance, 'social_posts'));
    await setDoc(postRef, {
      ...data,
      user_id: userId,
      created_at: Timestamp.now()
    });
    return postRef.id;
  }

  async getSocialPosts(userId: string, limitCount: number = 50): Promise<any[]> {
    const dbInstance = getDbInstance();
    const q = query(
      collection(dbInstance, 'social_posts'),
      where('user_id', '==', userId),
      orderBy('created_at', 'desc'),
      limit(limitCount)
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async deleteSocialPost(postId: string): Promise<void> {
    const dbInstance = getDbInstance();
    await deleteDoc(doc(dbInstance, 'social_posts', postId));
  }

  // Firestore Methods - Reports
  async createReport(userId: string, data: any): Promise<string> {
    const dbInstance = getDbInstance();
    const reportRef = doc(collection(dbInstance, 'reports'));
    await setDoc(reportRef, {
      ...data,
      user_id: userId,
      created_at: Timestamp.now()
    });
    return reportRef.id;
  }

  async getReports(userId: string, agent?: string): Promise<any[]> {
    const dbInstance = getDbInstance();
    let q;
    if (agent) {
      q = query(
        collection(dbInstance, 'reports'),
        where('user_id', '==', userId),
        where('agent', '==', agent),
        orderBy('created_at', 'desc')
      );
    } else {
      q = query(
        collection(dbInstance, 'reports'),
        where('user_id', '==', userId),
        orderBy('created_at', 'desc')
      );
    }
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async deleteReport(reportId: string): Promise<void> {
    const dbInstance = getDbInstance();
    await deleteDoc(doc(dbInstance, 'reports', reportId));
  }

  // Firestore Methods - Uploads
  async createUpload(userId: string, data: any): Promise<string> {
    const dbInstance = getDbInstance();
    const uploadRef = doc(collection(dbInstance, 'uploads'));
    await setDoc(uploadRef, {
      ...data,
      user_id: userId,
      uploaded_at: Timestamp.now()
    });
    return uploadRef.id;
  }

  async getUploads(userId: string): Promise<any[]> {
    const dbInstance = getDbInstance();
    const q = query(
      collection(dbInstance, 'uploads'),
      where('user_id', '==', userId),
      orderBy('uploaded_at', 'desc')
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async deleteUpload(uploadId: string): Promise<void> {
    const dbInstance = getDbInstance();
    await deleteDoc(doc(dbInstance, 'uploads', uploadId));
  }

  // Firestore Methods - Growth Data
  async getGrowthData(userId: string): Promise<any> {
    const dbInstance = getDbInstance();
    const docSnap = await getDoc(doc(dbInstance, 'growth_data', userId));
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    
    // Return default growth data
    const defaultData = {
      user_id: userId,
      target: 40,
      current_growth: 25.8,
      strategies: [
        { id: '1', name: 'Expand into new markets', status: 'active', progress: 60 },
        { id: '2', name: 'Increase digital marketing campaigns', status: 'planning', progress: 0 },
        { id: '3', name: 'Introduce referral programs', status: 'active', progress: 30 },
        { id: '4', name: 'Product diversification', status: 'research', progress: 15 }
      ],
      market_reach: {
        local: 45,
        regional: 30,
        national: 20,
        international: 5
      },
      recommendations: [
        'Focus on Tier-2 cities for market expansion',
        'Invest in influencer marketing for better reach',
        'Optimize conversion funnel to improve sales',
        'Implement customer retention strategies'
      ],
      updated_at: Timestamp.now()
    };
    
    await setDoc(doc(dbInstance, 'growth_data', userId), defaultData);
    return defaultData;
  }

  async updateGrowthData(userId: string, data: any): Promise<void> {
    const dbInstance = getDbInstance();
    await setDoc(doc(dbInstance, 'growth_data', userId), {
      ...data,
      user_id: userId,
      updated_at: Timestamp.now()
    }, { merge: true });
  }

  // Firestore Methods - SWOT Analysis
  async createSWOTAnalysis(userId: string, data: any): Promise<string> {
    const dbInstance = getDbInstance();
    const swotRef = doc(collection(dbInstance, 'swot_analysis'));
    await setDoc(swotRef, {
      ...data,
      user_id: userId,
      created_at: Timestamp.now(),
      updated_at: Timestamp.now()
    });
    return swotRef.id;
  }

  async getSWOTAnalyses(userId: string): Promise<any[]> {
    const dbInstance = getDbInstance();
    const q = query(
      collection(dbInstance, 'swot_analysis'),
      where('user_id', '==', userId),
      orderBy('updated_at', 'desc')
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async updateSWOTAnalysis(swotId: string, data: any): Promise<void> {
    const dbInstance = getDbInstance();
    await updateDoc(doc(dbInstance, 'swot_analysis', swotId), {
      ...data,
      updated_at: Timestamp.now()
    });
  }

  async deleteSWOTAnalysis(swotId: string): Promise<void> {
    const dbInstance = getDbInstance();
    await deleteDoc(doc(dbInstance, 'swot_analysis', swotId));
  }

  // Storage Methods
  async uploadFile(userId: string, file: File, path: string): Promise<string> {
    const storageInstance = getStorageInstance();
    const storageRef = ref(storageInstance, `${userId}/${path}/${file.name}`);
    await uploadBytes(storageRef, file);
    return getDownloadURL(storageRef);
  }

  async deleteFile(filePath: string): Promise<void> {
    const storageInstance = getStorageInstance();
    const storageRef = ref(storageInstance, filePath);
    await deleteObject(storageRef);
  }
}

export const firebaseService = FirebaseService.getInstance();
export { auth, db, firebaseStorage as storage, analytics };
