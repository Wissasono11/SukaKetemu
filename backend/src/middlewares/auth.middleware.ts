import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: Role;
  };
}

// Middleware 1: Memastikan request membawa JWT sesi yang valid
export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Akses ditolak: Token tidak tersedia' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as {
      userId: string;
      role: Role;
    };
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ message: 'Sesi tidak valid atau telah berakhir' });
  }
};

// Middleware 2: Membatasi akses berdasarkan Role (RBAC)
export const authorizeRoles = (...allowedRoles: Role[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Pengguna belum terautentikasi' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Akses terlarang: Membutuhkan peran ${allowedRoles.join(' atau ')}`,
      });
    }

    next();
  };
};