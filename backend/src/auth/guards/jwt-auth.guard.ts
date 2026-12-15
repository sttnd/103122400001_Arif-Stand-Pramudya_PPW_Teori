import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = unknown>(err: unknown, user: TUser): TUser {
    if (err || !user) {
      throw (
        err instanceof UnauthorizedException
          ? err
          : new UnauthorizedException(
              'Akses ditolak: token JWT tidak ada atau tidak valid.',
            )
      );
    }
    return user;
  }
}
