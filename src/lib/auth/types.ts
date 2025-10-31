import { UserRole } from '../rbac/permissions';

export interface User {
  id: string;
  email: string;
  username: string;
  password: string; // hashed with bcrypt
  firstName: string;
  lastName: string;
  role: UserRole;
  avatar?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLogin?: Date;
  metadata?: {
    department?: string;
    phone?: string;
    address?: string;
    notes?: string;
  };
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user?: User;
  token?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: UserRole;
}

export interface UpdateUserRequest {
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  role?: UserRole;
  avatar?: string;
  isActive?: boolean;
  metadata?: User['metadata'];
}
