/**
 * Language Service - Firestore CRUD Operations
 * Manages all language-related operations including:
 * - CRUD operations for languages
 * - Language activation/deactivation
 * - Statistics and analytics
 * - Language search and filtering
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase/config'

/**
 * Language Data Interface
 */
export interface Language {
  id?: string
  code: string // ISO 639-1 (e.g., 'en', 'id', 'zh')
  name: string // e.g., 'English', 'Indonesian'
  nativeName: string // e.g., 'English', 'Bahasa Indonesia'
  isActive: boolean
  isDefault?: boolean
  direction: 'ltr' | 'rtl' // Left-to-right or Right-to-left
  flag?: string // Flag emoji or icon
  completionPercentage?: number // Translation completion %
  userCount?: number // Number of users using this language
  createdAt?: Timestamp
  updatedAt?: Timestamp
  createdBy?: string
  updatedBy?: string
}

/**
 * Language Statistics Interface
 */
export interface LanguageStats {
  totalLanguages: number
  activeLanguages: number
  inactiveLanguages: number
  defaultLanguage: string | null
  languagesByDirection: Record<string, number>
  averageCompletion: number
  totalUsers: number
}

/**
 * Language Response Interface
 */
export interface LanguageResponse {
  success: boolean
  message: string
  data?: Language | Language[] | LanguageStats
  error?: string
}

/**
 * Default Languages - System supported languages
 */
export const DEFAULT_LANGUAGES: Language[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    isActive: true,
    isDefault: true,
    direction: 'ltr',
    flag: '🇬🇧',
    completionPercentage: 100,
    userCount: 0,
  },
  {
    code: 'id',
    name: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    isActive: true,
    isDefault: false,
    direction: 'ltr',
    flag: '🇮🇩',
    completionPercentage: 85,
    userCount: 0,
  },
  {
    code: 'zh',
    name: 'Chinese (Simplified)',
    nativeName: '简体中文',
    isActive: false,
    isDefault: false,
    direction: 'ltr',
    flag: '🇨🇳',
    completionPercentage: 60,
    userCount: 0,
  },
  {
    code: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    isActive: false,
    isDefault: false,
    direction: 'ltr',
    flag: '🇯🇵',
    completionPercentage: 50,
    userCount: 0,
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    isActive: false,
    isDefault: false,
    direction: 'ltr',
    flag: '🇪🇸',
    completionPercentage: 70,
    userCount: 0,
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    isActive: false,
    isDefault: false,
    direction: 'ltr',
    flag: '🇫🇷',
    completionPercentage: 75,
    userCount: 0,
  },
  {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    isActive: false,
    isDefault: false,
    direction: 'ltr',
    flag: '🇩🇪',
    completionPercentage: 65,
    userCount: 0,
  },
  {
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    isActive: false,
    isDefault: false,
    direction: 'rtl',
    flag: '🇸🇦',
    completionPercentage: 40,
    userCount: 0,
  },
]

/**
 * Get all languages
 */
export const getAllLanguages = async (): Promise<LanguageResponse> => {
  try {
    const q = query(collection(db, 'languages'), orderBy('isDefault', 'desc'), orderBy('name', 'asc'))
    const querySnapshot = await getDocs(q)
    const languages: Language[] = []

    querySnapshot.forEach((doc) => {
      languages.push({
        id: doc.id,
        ...(doc.data() as Omit<Language, 'id'>),
      })
    })

    return {
      success: true,
      message: `Retrieved ${languages.length} languages`,
      data: languages,
    }
  } catch (error) {
    console.error('Error getting languages:', error)
    return {
      success: false,
      message: 'Failed to retrieve languages',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get language by ID
 */
export const getLanguageById = async (languageId: string): Promise<LanguageResponse> => {
  try {
    const docRef = doc(db, 'languages', languageId)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Language not found',
        error: 'Language does not exist',
      }
    }

    return {
      success: true,
      message: 'Language retrieved successfully',
      data: {
        id: docSnap.id,
        ...(docSnap.data() as Omit<Language, 'id'>),
      },
    }
  } catch (error) {
    console.error('Error getting language:', error)
    return {
      success: false,
      message: 'Failed to retrieve language',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get all active languages
 */
export const getActiveLanguages = async (): Promise<LanguageResponse> => {
  try {
    const q = query(collection(db, 'languages'), where('isActive', '==', true), orderBy('isDefault', 'desc'))
    const querySnapshot = await getDocs(q)
    const languages: Language[] = []

    querySnapshot.forEach((doc) => {
      languages.push({
        id: doc.id,
        ...(doc.data() as Omit<Language, 'id'>),
      })
    })

    return {
      success: true,
      message: `Retrieved ${languages.length} active languages`,
      data: languages,
    }
  } catch (error) {
    console.error('Error getting active languages:', error)
    return {
      success: false,
      message: 'Failed to retrieve active languages',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get default language
 */
export const getDefaultLanguage = async (): Promise<LanguageResponse> => {
  try {
    const q = query(collection(db, 'languages'), where('isDefault', '==', true))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.empty) {
      return {
        success: false,
        message: 'No default language found',
        error: 'Please set a default language',
      }
    }

    const doc = querySnapshot.docs[0]
    return {
      success: true,
      message: 'Default language retrieved',
      data: {
        id: doc.id,
        ...(doc.data() as Omit<Language, 'id'>),
      },
    }
  } catch (error) {
    console.error('Error getting default language:', error)
    return {
      success: false,
      message: 'Failed to retrieve default language',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Create language
 */
export const createLanguage = async (
  languageData: Omit<Language, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>,
  createdBy: string = 'system'
): Promise<LanguageResponse> => {
  try {
    // Validate language code uniqueness
    const codeResult = await validateLanguageCode(languageData.code)
    if (!codeResult.success) {
      return codeResult
    }

    // If setting as default, unset other defaults
    if (languageData.isDefault) {
      const allLangs = await getAllLanguages()
      if (allLangs.success && Array.isArray(allLangs.data)) {
        const batch = writeBatch(db)
        allLangs.data.forEach((lang) => {
          if (lang.id && lang.isDefault) {
            batch.update(doc(db, 'languages', lang.id), { isDefault: false })
          }
        })
        await batch.commit()
      }
    }

    const newLanguage: Language = {
      ...languageData,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      createdBy,
      updatedBy: createdBy,
    }

    const docRef = await addDoc(collection(db, 'languages'), newLanguage)

    return {
      success: true,
      message: 'Language created successfully',
      data: {
        ...newLanguage,
        id: docRef.id,
      },
    }
  } catch (error) {
    console.error('Error creating language:', error)
    return {
      success: false,
      message: 'Failed to create language',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update language
 */
export const updateLanguage = async (
  languageId: string,
  updates: Partial<Language>,
  updatedBy: string = 'system'
): Promise<LanguageResponse> => {
  try {
    const docRef = doc(db, 'languages', languageId)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Language not found',
        error: 'Language does not exist',
      }
    }

    // If setting as default, unset other defaults
    if (updates.isDefault) {
      const allLangs = await getAllLanguages()
      if (allLangs.success && Array.isArray(allLangs.data)) {
        const batch = writeBatch(db)
        allLangs.data.forEach((lang) => {
          if (lang.id && lang.isDefault && lang.id !== languageId) {
            batch.update(doc(db, 'languages', lang.id), { isDefault: false })
          }
        })
        await batch.commit()
      }
    }

    const updateData = {
      ...updates,
      updatedAt: Timestamp.now(),
      updatedBy,
    }

    await updateDoc(docRef, updateData as any)

    return {
      success: true,
      message: 'Language updated successfully',
      data: {
        id: languageId,
        ...(docSnap.data() as Omit<Language, 'id'>),
        ...updateData,
      },
    }
  } catch (error) {
    console.error('Error updating language:', error)
    return {
      success: false,
      message: 'Failed to update language',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Delete language
 */
export const deleteLanguage = async (languageId: string): Promise<LanguageResponse> => {
  try {
    const docRef = doc(db, 'languages', languageId)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Language not found',
        error: 'Language does not exist',
      }
    }

    const language = docSnap.data() as Language

    // Protect default language
    if (language.isDefault) {
      return {
        success: false,
        message: 'Cannot delete default language',
        error: 'Set another language as default first',
      }
    }

    await deleteDoc(docRef)

    return {
      success: true,
      message: 'Language deleted successfully',
    }
  } catch (error) {
    console.error('Error deleting language:', error)
    return {
      success: false,
      message: 'Failed to delete language',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Set default language
 */
export const setDefaultLanguage = async (languageId: string): Promise<LanguageResponse> => {
  try {
    const docRef = doc(db, 'languages', languageId)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Language not found',
        error: 'Language does not exist',
      }
    }

    // Unset all other defaults
    const allLangs = await getAllLanguages()
    if (allLangs.success && Array.isArray(allLangs.data)) {
      const batch = writeBatch(db)
      allLangs.data.forEach((lang) => {
        if (lang.id && lang.isDefault && lang.id !== languageId) {
          batch.update(doc(db, 'languages', lang.id), { isDefault: false })
        }
      })
      batch.update(docRef, { isDefault: true, updatedAt: Timestamp.now() })
      await batch.commit()
    }

    return {
      success: true,
      message: 'Default language set successfully',
    }
  } catch (error) {
    console.error('Error setting default language:', error)
    return {
      success: false,
      message: 'Failed to set default language',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Activate language
 */
export const activateLanguage = async (languageId: string): Promise<LanguageResponse> => {
  return updateLanguage(languageId, { isActive: true })
}

/**
 * Deactivate language
 */
export const deactivateLanguage = async (languageId: string): Promise<LanguageResponse> => {
  try {
    const docRef = doc(db, 'languages', languageId)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Language not found',
        error: 'Language does not exist',
      }
    }

    const language = docSnap.data() as Language

    // Protect default language
    if (language.isDefault) {
      return {
        success: false,
        message: 'Cannot deactivate default language',
        error: 'Set another language as default first',
      }
    }

    return updateLanguage(languageId, { isActive: false })
  } catch (error) {
    console.error('Error deactivating language:', error)
    return {
      success: false,
      message: 'Failed to deactivate language',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get language statistics
 */
export const getLanguageStats = async (): Promise<LanguageResponse> => {
  try {
    const q = query(collection(db, 'languages'))
    const querySnapshot = await getDocs(q)

    let totalLanguages = 0
    let activeLanguages = 0
    let defaultLanguage: string | null = null
    const languagesByDirection: Record<string, number> = {}
    let totalCompletion = 0
    let totalUsers = 0

    querySnapshot.forEach((doc) => {
      const language = doc.data() as Language
      totalLanguages++

      if (language.isActive) activeLanguages++
      if (language.isDefault) defaultLanguage = language.name
      if (language.direction) {
        languagesByDirection[language.direction] = (languagesByDirection[language.direction] || 0) + 1
      }
      totalCompletion += language.completionPercentage || 0
      totalUsers += language.userCount || 0
    })

    const stats: LanguageStats = {
      totalLanguages,
      activeLanguages,
      inactiveLanguages: totalLanguages - activeLanguages,
      defaultLanguage,
      languagesByDirection,
      averageCompletion: totalLanguages > 0 ? Math.round(totalCompletion / totalLanguages) : 0,
      totalUsers,
    }

    return {
      success: true,
      message: 'Language statistics retrieved',
      data: stats,
    }
  } catch (error) {
    console.error('Error getting language stats:', error)
    return {
      success: false,
      message: 'Failed to get language statistics',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Search languages
 */
export const searchLanguages = async (query: string): Promise<LanguageResponse> => {
  try {
    const lowerQuery = query.toLowerCase()
    const allResult = await getAllLanguages()

    if (!allResult.success || !Array.isArray(allResult.data)) {
      return allResult
    }

    const results = (allResult.data as Language[]).filter(
      (lang) =>
        lang.name.toLowerCase().includes(lowerQuery) ||
        lang.nativeName.toLowerCase().includes(lowerQuery) ||
        lang.code.toLowerCase().includes(lowerQuery)
    )

    return {
      success: true,
      message: `Found ${results.length} matching language(s)`,
      data: results,
    }
  } catch (error) {
    console.error('Error searching languages:', error)
    return {
      success: false,
      message: 'Failed to search languages',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Validate language code uniqueness
 */
export const validateLanguageCode = async (code: string): Promise<LanguageResponse> => {
  try {
    if (!code || code.trim().length === 0) {
      return {
        success: false,
        message: 'Language code is required',
        error: 'Code cannot be empty',
      }
    }

    // Check uniqueness
    const q = query(collection(db, 'languages'), where('code', '==', code))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.size > 0) {
      return {
        success: false,
        message: 'Language code already exists',
        error: 'Duplicate code',
      }
    }

    return {
      success: true,
      message: 'Language code is valid',
    }
  } catch (error) {
    console.error('Error validating language code:', error)
    return {
      success: false,
      message: 'Failed to validate language code',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Initialize default languages
 */
export const initializeDefaultLanguages = async (): Promise<LanguageResponse> => {
  try {
    // Check if languages already exist
    const q = query(collection(db, 'languages'))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.size > 0) {
      return {
        success: false,
        message: 'Languages already initialized',
        error: 'Database already contains languages',
      }
    }

    // Add default languages
    const batch = writeBatch(db)
    const collectionRef = collection(db, 'languages')

    DEFAULT_LANGUAGES.forEach((language) => {
      const newRef = doc(collectionRef)
      batch.set(newRef, {
        ...language,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        createdBy: 'system',
        updatedBy: 'system',
      })
    })

    await batch.commit()

    return {
      success: true,
      message: `Initialized ${DEFAULT_LANGUAGES.length} default languages`,
      data: DEFAULT_LANGUAGES,
    }
  } catch (error) {
    console.error('Error initializing languages:', error)
    return {
      success: false,
      message: 'Failed to initialize languages',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
