/**
 * Languages API Endpoint
 * Handles all language-related HTTP requests
 * - GET: Retrieve languages with various filters
 * - POST: Manage language operations (create, update, delete, etc.)
 */

import { NextRequest, NextResponse } from 'next/server'
import {
  getAllLanguages,
  getLanguageById,
  getActiveLanguages,
  getDefaultLanguage,
  createLanguage,
  updateLanguage,
  deleteLanguage,
  setDefaultLanguage,
  activateLanguage,
  deactivateLanguage,
  getLanguageStats,
  searchLanguages,
  initializeDefaultLanguages,
  Language,
} from '@/lib/firestore/languageService'

/**
 * GET Handler - Retrieve languages with various filters
 * Query params:
 * - action: 'all' | 'byId' | 'active' | 'default' | 'stats' | 'search'
 * - id: Language ID (required for 'byId')
 * - query: Search string (required for 'search')
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const action = searchParams.get('action') || 'all'
    const id = searchParams.get('id')
    const query = searchParams.get('query')

    switch (action) {
      case 'byId':
        if (!id) {
          return NextResponse.json(
            {
              success: false,
              message: 'Language ID is required',
              error: 'Missing id parameter',
            },
            { status: 400 }
          )
        }
        const result = await getLanguageById(id)
        return NextResponse.json(result, { status: result.success ? 200 : 404 })

      case 'active':
        const activeResult = await getActiveLanguages()
        return NextResponse.json(activeResult, { status: activeResult.success ? 200 : 500 })

      case 'default':
        const defaultResult = await getDefaultLanguage()
        return NextResponse.json(defaultResult, { status: defaultResult.success ? 200 : 404 })

      case 'stats':
        const statsResult = await getLanguageStats()
        return NextResponse.json(statsResult, { status: statsResult.success ? 200 : 500 })

      case 'search':
        if (!query) {
          return NextResponse.json(
            {
              success: false,
              message: 'Search query is required',
              error: 'Missing query parameter',
            },
            { status: 400 }
          )
        }
        const searchResult = await searchLanguages(query)
        return NextResponse.json(searchResult, { status: searchResult.success ? 200 : 500 })

      case 'all':
      default:
        const allResult = await getAllLanguages()
        return NextResponse.json(allResult, { status: allResult.success ? 200 : 500 })
    }
  } catch (error) {
    console.error('GET /api/languages error:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}

/**
 * POST Handler - Manage language operations
 * Request body includes:
 * - action: 'create' | 'update' | 'delete' | 'setDefault' | 'activate' | 'deactivate' | 'initialize'
 * - id: Language ID (required for most actions except 'create' and 'initialize')
 * - data: Language data (required for 'create' and 'update')
 * - updatedBy: User ID performing the action (optional, defaults to 'system')
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, id, data, updatedBy = 'system' } = body

    switch (action) {
      case 'create':
        if (!data) {
          return NextResponse.json(
            {
              success: false,
              message: 'Language data is required',
              error: 'Missing data field',
            },
            { status: 400 }
          )
        }
        const createResult = await createLanguage(data, updatedBy)
        return NextResponse.json(createResult, { status: createResult.success ? 201 : 400 })

      case 'update':
        if (!id || !data) {
          return NextResponse.json(
            {
              success: false,
              message: 'Language ID and data are required',
              error: 'Missing id or data field',
            },
            { status: 400 }
          )
        }
        const updateResult = await updateLanguage(id, data, updatedBy)
        return NextResponse.json(updateResult, { status: updateResult.success ? 200 : 400 })

      case 'delete':
        if (!id) {
          return NextResponse.json(
            {
              success: false,
              message: 'Language ID is required',
              error: 'Missing id field',
            },
            { status: 400 }
          )
        }
        const deleteResult = await deleteLanguage(id)
        return NextResponse.json(deleteResult, { status: deleteResult.success ? 200 : 400 })

      case 'setDefault':
        if (!id) {
          return NextResponse.json(
            {
              success: false,
              message: 'Language ID is required',
              error: 'Missing id field',
            },
            { status: 400 }
          )
        }
        const setDefaultResult = await setDefaultLanguage(id)
        return NextResponse.json(setDefaultResult, { status: setDefaultResult.success ? 200 : 400 })

      case 'activate':
        if (!id) {
          return NextResponse.json(
            {
              success: false,
              message: 'Language ID is required',
              error: 'Missing id field',
            },
            { status: 400 }
          )
        }
        const activateResult = await activateLanguage(id)
        return NextResponse.json(activateResult, { status: activateResult.success ? 200 : 400 })

      case 'deactivate':
        if (!id) {
          return NextResponse.json(
            {
              success: false,
              message: 'Language ID is required',
              error: 'Missing id field',
            },
            { status: 400 }
          )
        }
        const deactivateResult = await deactivateLanguage(id)
        return NextResponse.json(deactivateResult, { status: deactivateResult.success ? 200 : 400 })

      case 'initialize':
        const initResult = await initializeDefaultLanguages()
        return NextResponse.json(initResult, { status: initResult.success ? 201 : 400 })

      default:
        return NextResponse.json(
          {
            success: false,
            message: `Unknown action: ${action}`,
            error: 'Invalid action parameter',
          },
          { status: 400 }
        )
    }
  } catch (error) {
    console.error('POST /api/languages error:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
