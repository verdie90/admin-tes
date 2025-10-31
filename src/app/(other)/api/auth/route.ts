import { NextRequest, NextResponse } from 'next/server';
import { login, register } from '@/lib/auth/authService';
import { LoginRequest, RegisterRequest } from '@/lib/auth/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, ...payload } = body;

    if (action === 'login') {
      const loginRequest = payload as LoginRequest;
      const response = await login(loginRequest);

      if (!response.success) {
        return NextResponse.json(response, { status: 401 });
      }

      return NextResponse.json(response);
    }

    if (action === 'register') {
      const registerRequest = payload as RegisterRequest;
      const response = await register(registerRequest);

      if (!response.success) {
        return NextResponse.json(response, { status: 400 });
      }

      return NextResponse.json(response);
    }

    return NextResponse.json(
      { success: false, message: 'Invalid action' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Auth API error:', error);
    return NextResponse.json(
      { success: false, message: 'An error occurred' },
      { status: 500 }
    );
  }
}
