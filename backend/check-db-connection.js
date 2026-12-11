process.env.DATABASE_URL = 'file:./prisma/test-check.db';

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

console.log('DATABASE_URL env var:', process.env.DATABASE_URL);
console.log('Prisma datasources:', prisma._engine._dataPath || 'unknown');

prisma.$disconnect();
