'use client';

import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import fallbackConfig from '../firebase-applet-config.json';

function envTrim(val: string | undefined): string {
  return typeof val === 'string' ? val.trim() : '';
}

const rawBucket =
  envTrim(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET) ||
  envTrim(fallbackConfig.storageBucket);
const normalizedBucket = rawBucket.replace(/^gs:\/\//, '').replace(/\/+$/, '');

const firebaseConfig = {
  apiKey: envTrim(process.env.NEXT_PUBLIC_FIREBASE_API_KEY) || fallbackConfig.apiKey,
  authDomain: envTrim(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN) || fallbackConfig.authDomain,
  projectId: envTrim(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) || fallbackConfig.projectId,
  storageBucket: normalizedBucket,
  messagingSenderId:
    envTrim(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID) ||
    fallbackConfig.messagingSenderId,
  appId: envTrim(process.env.NEXT_PUBLIC_FIREBASE_APP_ID) || fallbackConfig.appId,
  ...(envTrim(process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID) || fallbackConfig.measurementId
    ? {
        measurementId:
          envTrim(process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID) ||
          fallbackConfig.measurementId,
      }
    : {}),
};

const databaseId =
  envTrim(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID) ||
  envTrim(fallbackConfig.firestoreDatabaseId) ||
  '(default)';

function initFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(firebaseConfig);
}

const app = initFirebaseApp();

export const db: Firestore =
  databaseId && databaseId !== '(default)'
    ? getFirestore(app, databaseId)
    : getFirestore(app);
export const auth: Auth = getAuth(app);
export const storage: FirebaseStorage = normalizedBucket
  ? getStorage(app, `gs://${normalizedBucket}`)
  : getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}
