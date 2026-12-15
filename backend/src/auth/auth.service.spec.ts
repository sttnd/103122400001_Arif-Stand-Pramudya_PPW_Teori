import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let authService: AuthService;
  let mockUsersService: jest.Mocked<Partial<UsersService>>;
  let jwtService: JwtService;

  beforeEach(() => {
    mockUsersService = {
      findByEmail: jest.fn(),
      findByEmailWithPassword: jest.fn(),
      create: jest.fn(),
    };
    jwtService = new JwtService({
      secret: 'test_jwt_secret_key_for_unit_test',
      signOptions: { expiresIn: '1h' },
    });
    authService = new AuthService(
      mockUsersService as unknown as UsersService,
      jwtService,
    );
  });

  it('hashes password with bcrypt during registration and issues accessToken', async () => {
    (mockUsersService.findByEmail as jest.Mock).mockResolvedValue(null);
    (mockUsersService.create as jest.Mock).mockImplementation(async (data) => ({
      id: '11111111-1111-1111-1111-111111111111',
      ...data,
      createdAt: new Date(),
    }));

    const result = await authService.register({
      name: 'Budi Santoso',
      email: 'Budi@Example.com',
      password: 'PasswordRahasia123',
    });

    expect(mockUsersService.create).toHaveBeenCalledTimes(1);
    const savedArg = (mockUsersService.create as jest.Mock).mock.calls[0][0];
    expect(savedArg.email).toBe('budi@example.com');
    expect(savedArg.password).not.toBe('PasswordRahasia123');
    expect(savedArg.password.startsWith('$2')).toBe(true);
    expect(
      await bcrypt.compare('PasswordRahasia123', savedArg.password),
    ).toBe(true);

    expect(result.accessToken).toBeDefined();
    const decoded = await jwtService.verifyAsync(result.accessToken);
    expect(decoded.email).toBe('budi@example.com');
  });

  it('throws ConflictException when registering duplicate email', async () => {
    (mockUsersService.findByEmail as jest.Mock).mockResolvedValue({
      id: 'existing',
      email: 'budi@example.com',
    });

    await expect(
      authService.register({
        name: 'Budi',
        email: 'budi@example.com',
        password: 'PasswordRahasia123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('returns accessToken on valid login and rejects invalid password', async () => {
    const hash = await bcrypt.hash('PasswordRahasia123', 10);
    (mockUsersService.findByEmailWithPassword as jest.Mock).mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Budi',
      email: 'budi@example.com',
      password: hash,
    });

    const loginResult = await authService.login({
      email: 'budi@example.com',
      password: 'PasswordRahasia123',
    });
    expect(loginResult.accessToken).toBeTruthy();
    expect(loginResult.user.email).toBe('budi@example.com');

    await expect(
      authService.login({
        email: 'budi@example.com',
        password: 'SalahPassword',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
