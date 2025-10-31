/**
 * Firestore Seed Data Script
 * This script populates initial data into Firestore including:
 * - Admin users
 * - Sample users with different roles
 * - Sample data for demonstration
 *
 * Run with: npx ts-node scripts/seed-firestore.ts
 */

import { Timestamp } from 'firebase/firestore';
import { db } from '../src/lib/firebase/config';
import { collection, addDoc, getDocs } from 'firebase/firestore';
import { hashPassword } from '../src/lib/auth/authService';
import { UserRole } from '../src/lib/rbac/permissions';

interface SeedUser {
  email: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  metadata?: {
    department?: string;
    phone?: string;
    address?: string;
    notes?: string;
  };
}

const seedUsers: SeedUser[] = [
  {
    email: 'admin@tespro.com',
    username: 'admin',
    password: 'Admin@123456', // Will be hashed
    firstName: 'Admin',
    lastName: 'User',
    role: UserRole.ADMIN,
    isActive: true,
    metadata: {
      department: 'Administration',
      phone: '+62812345678',
      address: 'Jakarta, Indonesia',
      notes: 'System Administrator',
    },
  },
  {
    email: 'manager@tespro.com',
    username: 'manager',
    password: 'Manager@123456',
    firstName: 'Manager',
    lastName: 'User',
    role: UserRole.MANAGER,
    isActive: true,
    metadata: {
      department: 'Management',
      phone: '+62812345679',
      address: 'Jakarta, Indonesia',
      notes: 'Project Manager',
    },
  },
  {
    email: 'user@tespro.com',
    username: 'user',
    password: 'User@123456',
    firstName: 'Regular',
    lastName: 'User',
    role: UserRole.USER,
    isActive: true,
    metadata: {
      department: 'Operations',
      phone: '+62812345680',
      address: 'Jakarta, Indonesia',
      notes: 'Standard User',
    },
  },
  {
    email: 'viewer@tespro.com',
    username: 'viewer',
    password: 'Viewer@123456',
    firstName: 'View',
    lastName: 'Only',
    role: UserRole.VIEWER,
    isActive: true,
    metadata: {
      department: 'Reporting',
      phone: '+62812345681',
      address: 'Jakarta, Indonesia',
      notes: 'View Only Access',
    },
  },
  {
    email: 'john.doe@tespro.com',
    username: 'johndoe',
    password: 'JohnDoe@123456',
    firstName: 'John',
    lastName: 'Doe',
    role: UserRole.USER,
    isActive: true,
    metadata: {
      department: 'Marketing',
      phone: '+62812345682',
      address: 'Surabaya, Indonesia',
      notes: 'Marketing Executive',
    },
  },
  {
    email: 'jane.smith@tespro.com',
    username: 'janesmith',
    password: 'JaneSmith@123456',
    firstName: 'Jane',
    lastName: 'Smith',
    role: UserRole.MANAGER,
    isActive: true,
    metadata: {
      department: 'Sales',
      phone: '+62812345683',
      address: 'Bandung, Indonesia',
      notes: 'Sales Manager',
    },
  },
];

interface SampleInvoice {
  invoiceNumber: string;
  clientName: string;
  amount: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue';
  dueDate: Timestamp;
  description: string;
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
  }>;
  createdBy: string;
}

const sampleInvoices: Omit<SampleInvoice, 'createdAt' | 'updatedAt'>[] = [
  {
    invoiceNumber: 'INV-2024-001',
    clientName: 'PT Maju Jaya',
    amount: 5000000,
    status: 'paid',
    dueDate: Timestamp.fromDate(new Date('2024-11-30')),
    description: 'Web Development Services',
    items: [
      {
        description: 'Frontend Development',
        quantity: 1,
        unitPrice: 3000000,
      },
      {
        description: 'Backend Development',
        quantity: 1,
        unitPrice: 2000000,
      },
    ],
    createdBy: 'admin@tespro.com',
  },
  {
    invoiceNumber: 'INV-2024-002',
    clientName: 'PT Teknologi Maju',
    amount: 7500000,
    status: 'sent',
    dueDate: Timestamp.fromDate(new Date('2024-12-15')),
    description: 'Mobile App Development',
    items: [
      {
        description: 'iOS Development',
        quantity: 1,
        unitPrice: 4000000,
      },
      {
        description: 'Android Development',
        quantity: 1,
        unitPrice: 3500000,
      },
    ],
    createdBy: 'manager@tespro.com',
  },
  {
    invoiceNumber: 'INV-2024-003',
    clientName: 'PT Digital Solusi',
    amount: 3500000,
    status: 'draft',
    dueDate: Timestamp.fromDate(new Date('2024-12-31')),
    description: 'UI/UX Design Services',
    items: [
      {
        description: 'UI Design',
        quantity: 1,
        unitPrice: 2000000,
      },
      {
        description: 'UX Research',
        quantity: 1,
        unitPrice: 1500000,
      },
    ],
    createdBy: 'user@tespro.com',
  },
];

interface SampleData {
  name: string;
  description: string;
  category: string;
  value: number;
  status: string;
}

const sampleData: SampleData[] = [
  {
    name: 'Q1 Sales',
    description: 'First quarter sales data',
    category: 'Sales',
    value: 15000000,
    status: 'completed',
  },
  {
    name: 'Q2 Sales',
    description: 'Second quarter sales data',
    category: 'Sales',
    value: 18000000,
    status: 'completed',
  },
  {
    name: 'Q3 Sales',
    description: 'Third quarter sales data',
    category: 'Sales',
    value: 21000000,
    status: 'in-progress',
  },
  {
    name: 'Marketing Campaign',
    description: 'Digital marketing campaign Q4',
    category: 'Marketing',
    value: 5000000,
    status: 'planned',
  },
  {
    name: 'Employee Training',
    description: 'Annual employee training program',
    category: 'HR',
    value: 2000000,
    status: 'in-progress',
  },
];

async function seedFirestore() {
  try {
    console.log('🌱 Starting Firestore seed...\n');

    // Seed Users
    console.log('📝 Seeding users...');
    const usersRef = collection(db, 'users');

    // Check if users already exist
    const existingUsers = await getDocs(usersRef);
    if (existingUsers.size > 0) {
      console.log('⚠️  Users already exist in database. Skipping user seed.');
    } else {
      for (const seedUser of seedUsers) {
        const hashedPassword = await hashPassword(seedUser.password);
        await addDoc(usersRef, {
          ...seedUser,
          email: seedUser.email.toLowerCase(),
          password: hashedPassword,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
          lastLogin: undefined,
          avatar: undefined,
        });
        console.log(`✅ Created user: ${seedUser.email}`);
      }
    }

    // Seed Invoices
    console.log('\n📋 Seeding invoices...');
    const invoicesRef = collection(db, 'invoices');

    for (const invoice of sampleInvoices) {
      await addDoc(invoicesRef, {
        ...invoice,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      console.log(`✅ Created invoice: ${invoice.invoiceNumber}`);
    }

    // Seed Sample Data
    console.log('\n📊 Seeding sample data...');
    const dataRef = collection(db, 'sample-data');

    for (const data of sampleData) {
      await addDoc(dataRef, {
        ...data,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      console.log(`✅ Created data: ${data.name}`);
    }

    // Seed RBAC Configuration (optional - for reference)
    console.log('\n🔐 Seeding RBAC configuration...');
    const rbacRef = collection(db, 'rbac-config');
    const roles = [
      {
        name: UserRole.ADMIN,
        description: 'Administrator - Full access to all features',
        level: 4,
      },
      {
        name: UserRole.MANAGER,
        description: 'Manager - Access to most features except user management',
        level: 3,
      },
      {
        name: UserRole.USER,
        description: 'Regular User - Can create and view content',
        level: 2,
      },
      {
        name: UserRole.VIEWER,
        description: 'Viewer - Read-only access',
        level: 1,
      },
    ];

    for (const role of roles) {
      await addDoc(rbacRef, {
        ...role,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      console.log(`✅ Created role: ${role.name}`);
    }

    console.log('\n✨ Firestore seed completed successfully!');
    console.log('\n📚 Test Credentials:');
    console.log('   Admin:   admin@tespro.com / Admin@123456');
    console.log('   Manager: manager@tespro.com / Manager@123456');
    console.log('   User:    user@tespro.com / User@123456');
    console.log('   Viewer:  viewer@tespro.com / Viewer@123456');
  } catch (error) {
    console.error('❌ Error seeding Firestore:', error);
    process.exit(1);
  }
}

// Run seed
seedFirestore();
