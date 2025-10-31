import { NextRequest, NextResponse } from 'next/server'
import { collection, doc, setDoc, deleteDoc, getDoc, Timestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase/config'
import { hashPassword } from '@/lib/auth/passwordUtils'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, hash, action } = body

    if (!userId || !hash) {
      return NextResponse.json(
        {
          success: false,
          error: 'userId and hash are required',
        },
        { status: 400 }
      )
    }

    const passwordsRef = collection(db, 'passwords')
    const passwordDocRef = doc(passwordsRef, userId)

    // ===== STORE/UPDATE PASSWORD =====
    if (action !== 'delete') {
      await setDoc(passwordDocRef, {
        userId,
        hash,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      })

      return NextResponse.json(
        {
          success: true,
          message: 'Password stored successfully',
        },
        { status: 200 }
      )
    }

    // ===== DELETE PASSWORD =====
    if (action === 'delete') {
      const passwordDoc = await getDoc(passwordDocRef)

      if (!passwordDoc.exists()) {
        return NextResponse.json(
          {
            success: false,
            error: 'Password record not found',
          },
          { status: 404 }
        )
      }

      await deleteDoc(passwordDocRef)

      return NextResponse.json(
        {
          success: true,
          message: 'Password deleted successfully',
        },
        { status: 200 }
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Invalid action',
      },
      { status: 400 }
    )
  } catch (error) {
    console.error('Password API Error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    )
  }
}
