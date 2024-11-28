import {
  NextFunction,
  Request,
  Response,
} from 'express';

import { ForbiddenError } from '../errors/forbiddenError';
import AuthService from '../services/authService';

export const authMiddleware = (authService: AuthService, requiredRoles?: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      
      if (!token) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const user = await authService.authenticateWithToken(token);
      if (!user) {
        return res.status(401).json({ message: 'Invalid or expired token' });
      }

      // Check required roles if specified
      if (requiredRoles && requiredRoles.length > 0) {
        const hasRequiredRole = requiredRoles.some(role => user.roles?.includes(role));
        if (!hasRequiredRole) {
          throw new ForbiddenError('Insufficient permissions');
        }
      }

      req.user = user;
      next();
    } catch (error) {
      if (error instanceof ForbiddenError) {
        return res.status(403).json({ message: error.message });
      }
      return res.status(500).json({ message: 'Internal server error' });
    }
  };
};

export const checkPermissions = (options: {
  allowSelfAction?: boolean;
  requiredRoles?: string[];
}) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const currentUser = req.user;
      if (!currentUser) {
        throw new ForbiddenError('Authentication required');
      }

      const hasRequiredRole = options.requiredRoles?.some(role => 
        currentUser.roles?.includes(role)
      );
      
      const isSelfAction = options.allowSelfAction && 
        req.params.id === currentUser.id;

      if (hasRequiredRole || isSelfAction) {
        next();
      } else {
        throw new ForbiddenError('Insufficient permissions');
      }
    } catch (error) {
      if (error instanceof ForbiddenError) {
        return res.status(403).json({ message: error.message });
      }
      return res.status(500).json({ message: 'Internal server error' });
    }
  };
}; 