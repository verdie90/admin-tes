import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  getDoc,
  Timestamp,
  setDoc,
} from 'firebase/firestore'
import { db } from '../firebase/config'

const SETTINGS_COLLECTION = 'settings'

export interface ApplicationSettings {
  id?: string
  appName: string
  appUrl: string
  appDescription: string
  adminEmail: string
  supportEmail: string
  maintenanceMode: boolean
  enableRegistration: boolean
  enableTwoFactorAuth: boolean
  apiBaseUrl: string
  apiKey: string
  apiVersion: string
  version: string
  status: 'active' | 'inactive'
  theme: 'light' | 'dark'
  createdAt?: Date
  updatedAt?: Date
}

export interface SettingsResponse {
  success: boolean
  message: string
  data?: ApplicationSettings | ApplicationSettings[]
  error?: string
}

const DEFAULT_SETTINGS: ApplicationSettings = {
  appName: 'Abstack Admin',
  appUrl: 'https://abstack.local',
  appDescription: 'A fully featured admin theme which can be used to build CRM, CMS, etc.',
  adminEmail: 'admin@tespro.com',
  supportEmail: 'support@tespro.com',
  maintenanceMode: false,
  enableRegistration: true,
  enableTwoFactorAuth: false,
  apiBaseUrl: 'https://api.abstack.local',
  apiKey: '',
  apiVersion: 'v1',
  version: '1.0.0',
  status: 'active',
  theme: 'light',
}

/**
 * Get application settings
 */
export async function getApplicationSettings(): Promise<SettingsResponse> {
  try {
    const settingsRef = collection(db, SETTINGS_COLLECTION)
    const q = query(settingsRef, where('type', '==', 'application'))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.empty) {
      // Return default settings if none exist
      return {
        success: true,
        message: 'Default settings returned',
        data: DEFAULT_SETTINGS,
      }
    }

    const doc = querySnapshot.docs[0]
    const settings: ApplicationSettings = {
      id: doc.id,
      ...(doc.data() as Omit<ApplicationSettings, 'id'>),
      createdAt: doc.data().createdAt?.toDate(),
      updatedAt: doc.data().updatedAt?.toDate(),
    }

    return {
      success: true,
      message: 'Settings retrieved successfully',
      data: settings,
    }
  } catch (error) {
    console.error('Error getting application settings:', error)
    return {
      success: false,
      message: 'Failed to retrieve settings',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update application settings
 */
export async function updateApplicationSettings(settings: Partial<ApplicationSettings>): Promise<SettingsResponse> {
  try {
    const settingsRef = collection(db, SETTINGS_COLLECTION)
    const q = query(settingsRef, where('type', '==', 'application'))
    const querySnapshot = await getDocs(q)

    const updateData = {
      ...settings,
      updatedAt: Timestamp.now(),
      type: 'application',
    }

    let settingId: string

    if (querySnapshot.empty) {
      // Create new settings document
      const docRef = await addDoc(settingsRef, {
        ...DEFAULT_SETTINGS,
        ...updateData,
        createdAt: Timestamp.now(),
      })
      settingId = docRef.id
    } else {
      // Update existing settings
      const docRef = doc(db, SETTINGS_COLLECTION, querySnapshot.docs[0].id)
      await updateDoc(docRef, updateData)
      settingId = querySnapshot.docs[0].id
    }

    // Fetch and return updated settings
    const updatedDoc = await getDoc(doc(db, SETTINGS_COLLECTION, settingId))
    const updatedSettings: ApplicationSettings = {
      id: updatedDoc.id,
      ...(updatedDoc.data() as Omit<ApplicationSettings, 'id'>),
      createdAt: updatedDoc.data()?.createdAt?.toDate(),
      updatedAt: updatedDoc.data()?.updatedAt?.toDate(),
    }

    return {
      success: true,
      message: 'Settings updated successfully',
      data: updatedSettings,
    }
  } catch (error) {
    console.error('Error updating application settings:', error)
    return {
      success: false,
      message: 'Failed to update settings',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Reset settings to default
 */
export async function resetApplicationSettings(): Promise<SettingsResponse> {
  try {
    const settingsRef = collection(db, SETTINGS_COLLECTION)
    const q = query(settingsRef, where('type', '==', 'application'))
    const querySnapshot = await getDocs(q)

    if (!querySnapshot.empty) {
      const docRef = doc(db, SETTINGS_COLLECTION, querySnapshot.docs[0].id)
      await updateDoc(docRef, {
        ...DEFAULT_SETTINGS,
        updatedAt: Timestamp.now(),
        type: 'application',
      })
    }

    return {
      success: true,
      message: 'Settings reset to default successfully',
      data: DEFAULT_SETTINGS,
    }
  } catch (error) {
    console.error('Error resetting application settings:', error)
    return {
      success: false,
      message: 'Failed to reset settings',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get settings by type
 */
export async function getSettingsByType(type: string): Promise<SettingsResponse> {
  try {
    const settingsRef = collection(db, SETTINGS_COLLECTION)
    const q = query(settingsRef, where('type', '==', type))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.empty) {
      return {
        success: true,
        message: 'No settings found for this type',
        data: [],
      }
    }

    const settingsArray = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<ApplicationSettings, 'id'>),
      createdAt: doc.data().createdAt?.toDate(),
      updatedAt: doc.data().updatedAt?.toDate(),
    }))

    return {
      success: true,
      message: 'Settings retrieved successfully',
      data: settingsArray,
    }
  } catch (error) {
    console.error('Error getting settings by type:', error)
    return {
      success: false,
      message: 'Failed to retrieve settings',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
