import type { UserDTO } from '@walkinwatch/common/types';

declare global {
  namespace Express {
    interface Request {
      user?: UserDTO;
    }
  }
} 