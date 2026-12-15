import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as crypto from 'crypto';
import helmet from 'helmet';
import * as request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { Expense } from '../src/expenses/expense.entity';
import { ExpensesModule } from '../src/expenses/expenses.module';
import { User } from '../src/users/user.entity';
import { UsersModule } from '../src/users/users.module';

describe('JWT Auth & Keamanan Dasar (HTTP E2E)', () => {
  let app: INestApplication;
  const usersStore: User[] = [];
  const expensesStore: Expense[] = [];

  const mockUserRepo = {
    create: jest.fn((data: Partial<User>) => ({
      id: crypto.randomUUID(),
      createdAt: new Date(),
      ...data,
    })),
    save: jest.fn(async (user: User) => {
      usersStore.push(user);
      return user;
    }),
    findOne: jest.fn(
      async ({
        where,
        select,
      }: {
        where: { id?: string; email?: string };
        select?: string[];
      }) => {
        const found = usersStore.find(
          (u) =>
            (where.id && u.id === where.id) ||
            (where.email && u.email === where.email),
        );
        if (!found) return null;
        if (select?.includes('password')) {
          return { ...found };
        }
        const { password: _omitted, ...safeUser } = found;
        return safeUser;
      },
    ),
  };

  const mockExpenseRepo = {
    create: jest.fn((data: Partial<Expense>) => ({
      id: crypto.randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    })),
    save: jest.fn(async (expense: Expense) => {
      const idx = expensesStore.findIndex((e) => e.id === expense.id);
      if (idx >= 0) {
        expensesStore[idx] = { ...expense, updatedAt: new Date() };
        return expensesStore[idx];
      }
      expensesStore.push(expense);
      return expense;
    }),
    findOne: jest.fn(
      async ({ where }: { where: { id: string; userId: string } }) =>
        expensesStore.find(
          (e) => e.id === where.id && e.userId === where.userId,
        ) ?? null,
    ),
    remove: jest.fn(async (expense: Expense) => {
      const idx = expensesStore.findIndex((e) => e.id === expense.id);
      if (idx >= 0) expensesStore.splice(idx, 1);
      return expense;
    }),
    createQueryBuilder: jest.fn(() => {
      let userIdFilter = '';
      let categoryFilter = '';
      let searchFilter = '';
      const qb = {
        where: (_sql: string, params: { userId: string }) => {
          userIdFilter = params.userId;
          return qb;
        },
        andWhere: (
          _sql: string,
          params: { category?: string; search?: string },
        ) => {
          if (params.category) categoryFilter = params.category;
          if (params.search) {
            searchFilter = params.search.replace(/%/g, '').toLowerCase();
          }
          return qb;
        },
        orderBy: () => qb,
        addOrderBy: () => qb,
        getMany: async () =>
          expensesStore.filter((e) => {
            if (e.userId !== userIdFilter) return false;
            if (categoryFilter && e.category !== categoryFilter) return false;
            if (
              searchFilter &&
              !e.title.toLowerCase().includes(searchFilter) &&
              !(e.notes ?? '').toLowerCase().includes(searchFilter)
            ) {
              return false;
            }
            return true;
          }),
      };
      return qb;
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_SECRET: 'e2e_test_secret_key_minimal_32_characters',
              JWT_EXPIRES_IN: '1h',
            }),
          ],
        }),
        ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 100 }]),
        UsersModule,
        AuthModule,
        ExpensesModule,
      ],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    })
      .overrideProvider(getRepositoryToken(User))
      .useValue(mockUserRepo)
      .overrideProvider(getRepositoryToken(Expense))
      .useValue(mockExpenseRepo)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'none'"],
            frameAncestors: ["'none'"],
            baseUri: ["'none'"],
          },
        },
        frameguard: { action: 'deny' },
        crossOriginResourcePolicy: { policy: 'same-site' },
        referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      }),
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects private /api/expenses without JWT token with 401 and sets Helmet headers', async () => {
    const res = await request(app.getHttpServer()).get('/api/expenses');

    expect(res.status).toBe(401);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('rejects invalid JWT token with 401', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/expenses')
      .set('Authorization', 'Bearer token.palsu.tidakvalid');

    expect(res.status).toBe(401);
  });

  it('registers, hashes password, logs in for accessToken, and performs CRUD on expenses', async () => {
    const registerRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Siti Aminah',
        email: 'siti@example.com',
        password: 'PasswordKuat123',
      });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.accessToken).toBeDefined();
    expect(usersStore[0].password).not.toBe('PasswordKuat123');
    expect(usersStore[0].password.startsWith('$2')).toBe(true);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'siti@example.com',
        password: 'PasswordKuat123',
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.accessToken).toBeDefined();
    const token = loginRes.body.accessToken as string;

    const createRes = await request(app.getHttpServer())
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Makan Siang',
        amount: 25000,
        category: 'Makanan',
        date: '2026-12-15',
        notes: 'Warteg dekat kampus',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.title).toBe('Makan Siang');
    const expenseId = createRes.body.id as string;

    const listRes = await request(app.getHttpServer())
      .get('/api/expenses')
      .set('Authorization', `Bearer ${token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.summary.totalAmount).toBe(25000);

    const patchRes = await request(app.getHttpServer())
      .patch(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 30000 });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.amount).toBe(30000);

    const deleteRes = await request(app.getHttpServer())
      .delete(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.deleted).toBe(true);
  });

  it('enforces rate limiting (429 Too Many Requests) after 5 login attempts per minute', async () => {
    for (let i = 0; i < 4; i++) {
      await request(app.getHttpServer()).post('/api/auth/login').send({
        email: 'siti@example.com',
        password: 'PasswordSalah',
      });
    }
    const sixthRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'siti@example.com',
        password: 'PasswordSalah',
      });

    expect(sixthRes.status).toBe(429);
  });
});
