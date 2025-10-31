import bcrypt from 'bcryptjs';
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
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { User, AuthResponse, LoginRequest, RegisterRequest, UpdateUserRequest } from './types';
import { UserRole, rolePermissions } from '../rbac/permissions';

const USERS_COLLECTION = 'users';
const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function getUserByEmail(email: string): Promise<User | null> {
  try {
    const usersRef = collection(db, USERS_COLLECTION);
    const q = query(usersRef, where('email', '==', email.toLowerCase()));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) return null;

    const doc = querySnapshot.docs[0];
    return {
      id: doc.id,
      ...doc.data(),
      createdAt: (doc.data().createdAt as Timestamp).toDate(),
      updatedAt: (doc.data().updatedAt as Timestamp).toDate(),
      lastLogin: doc.data().lastLogin ? (doc.data().lastLogin as Timestamp).toDate() : undefined,
    } as User;
  } catch (error) {
    console.error('Error getting user by email:', error);
    throw error;
  }
}

export async function getUserById(userId: string): Promise<User | null> {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId);
    const userDoc = await getDoc(userRef);

    if (!userDoc.exists()) return null;

    return {
      id: userDoc.id,
      ...userDoc.data(),
      createdAt: (userDoc.data().createdAt as Timestamp).toDate(),
      updatedAt: (userDoc.data().updatedAt as Timestamp).toDate(),
      lastLogin: userDoc.data().lastLogin
        ? (userDoc.data().lastLogin as Timestamp).toDate()
        : undefined,
    } as User;
  } catch (error) {
    console.error('Error getting user by id:', error);
    throw error;
  }
}

export async function login(request: LoginRequest): Promise<AuthResponse> {
  try {
    const user = await getUserByEmail(request.email);

    if (!user) {
      return {
        success: false,
        message: 'User not found',
      };
    }

    if (!user.isActive) {
      return {
        success: false,
        message: 'User account is inactive',
      };
    }

    const isPasswordValid = await comparePassword(request.password, user.password);

    if (!isPasswordValid) {
      return {
        success: false,
        message: 'Invalid password',
      };
    }

    // Update last login
    const userRef = doc(db, USERS_COLLECTION, user.id);
    await updateDoc(userRef, {
      lastLogin: Timestamp.now(),
    });

    // Remove password from response
    const { password, ...userWithoutPassword } = user;

    return {
      success: true,
      message: 'Login successful',
      user: userWithoutPassword as any,
    };
  } catch (error) {
    console.error('Error during login:', error);
    return {
      success: false,
      message: 'An error occurred during login',
    };
  }
}

export async function register(request: RegisterRequest): Promise<AuthResponse> {
  try {
    // Check if user already exists
    const existingUser = await getUserByEmail(request.email);
    if (existingUser) {
      return {
        success: false,
        message: 'User with this email already exists',
      };
    }

    // Hash password
    const hashedPassword = await hashPassword(request.password);

    // Create user
    const usersRef = collection(db, USERS_COLLECTION);
    const newUser = {
      email: request.email.toLowerCase(),
      username: request.username,
      password: hashedPassword,
      firstName: request.firstName,
      lastName: request.lastName,
      role: request.role || UserRole.USER,
      isActive: true,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      metadata: {},
    };

    const docRef = await addDoc(usersRef, newUser);

    const user: User = {
      id: docRef.id,
      ...newUser,
      createdAt: newUser.createdAt.toDate(),
      updatedAt: newUser.updatedAt.toDate(),
    };

    const { password, ...userWithoutPassword } = user;

    return {
      success: true,
      message: 'User registered successfully',
      user: userWithoutPassword as any,
    };
  } catch (error) {
    console.error('Error during registration:', error);
    return {
      success: false,
      message: 'An error occurred during registration',
    };
  }
}

export async function updateUser(
  userId: string,
  request: UpdateUserRequest
): Promise<AuthResponse> {
  try {
    const user = await getUserById(userId);
    if (!user) {
      return {
        success: false,
        message: 'User not found',
      };
    }

    const userRef = doc(db, USERS_COLLECTION, userId);
    const updateData: any = {
      updatedAt: Timestamp.now(),
    };

    if (request.email) updateData.email = request.email.toLowerCase();
    if (request.username) updateData.username = request.username;
    if (request.firstName) updateData.firstName = request.firstName;
    if (request.lastName) updateData.lastName = request.lastName;
    if (request.role) updateData.role = request.role;
    if (request.avatar !== undefined) updateData.avatar = request.avatar;
    if (request.isActive !== undefined) updateData.isActive = request.isActive;
    if (request.metadata) updateData.metadata = request.metadata;

    await updateDoc(userRef, updateData);

    const updatedUser = await getUserById(userId);

    if (!updatedUser) {
      return {
        success: false,
        message: 'Failed to retrieve updated user',
      };
    }

    const { password, ...userWithoutPassword } = updatedUser;

    return {
      success: true,
      message: 'User updated successfully',
      user: userWithoutPassword as any,
    };
  } catch (error) {
    console.error('Error updating user:', error);
    return {
      success: false,
      message: 'An error occurred while updating user',
    };
  }
}

export async function getUsersByRole(role: UserRole): Promise<User[]> {
  try {
    const usersRef = collection(db, USERS_COLLECTION);
    const q = query(usersRef, where('role', '==', role));
    const querySnapshot = await getDocs(q);

    return querySnapshot.docs.map(
      (doc) =>
        ({
          id: doc.id,
          ...doc.data(),
          createdAt: (doc.data().createdAt as Timestamp).toDate(),
          updatedAt: (doc.data().updatedAt as Timestamp).toDate(),
          lastLogin: doc.data().lastLogin ? (doc.data().lastLogin as Timestamp).toDate() : undefined,
        } as User)
    );
  } catch (error) {
    console.error('Error getting users by role:', error);
    throw error;
  }
}

export async function getAllUsers(): Promise<User[]> {
  try {
    const usersRef = collection(db, USERS_COLLECTION);
    const querySnapshot = await getDocs(usersRef);

    return querySnapshot.docs.map(
      (doc) =>
        ({
          id: doc.id,
          ...doc.data(),
          createdAt: (doc.data().createdAt as Timestamp).toDate(),
          updatedAt: (doc.data().updatedAt as Timestamp).toDate(),
          lastLogin: doc.data().lastLogin ? (doc.data().lastLogin as Timestamp).toDate() : undefined,
        } as User)
    );
  } catch (error) {
    console.error('Error getting all users:', error);
    throw error;
  }
}

export function getUserPermissions(user: User) {
  return rolePermissions[user.role];
}
