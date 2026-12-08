// import { Router } from "express";
// import jwt from "jsonwebtoken";
// import type { Request, Response } from "express";

// const router = Router();

// // ✅ Login route
// router.post("/login", (req: Request, res: Response) => {
//   const { email, password } = req.body;

//   // Simple local dev auth (you can connect to DB later)
//   if (email === "admin@walkinwatch.test" && password === "password") {
//     const token = jwt.sign(
//       { email, role: "admin" },
//       process.env.JWT_SECRET || "dev-secret",
//       { expiresIn: "1h" }
//     );

//     return res.json({ token });
//   }

//   return res.status(401).json({ message: "Invalid credentials" });
// });

// // ✅ Verify token and return user info
// router.get("/me", (req: Request, res: Response) => {
//   const authHeader = req.headers.authorization;
//   if (!authHeader) return res.status(401).json({ message: "Missing token" });

//   const token = authHeader.split(" ")[1];
//   try {
//     const decoded = jwt.verify(token, process.env.JWT_SECRET || "dev-secret");
//     return res.json({ user: decoded });
//   } catch {
//     return res.status(401).json({ message: "Invalid token" });
//   }
// });

// export default router;



import type { Request, Response } from 'express';
import { Router } from 'express';

import type { UserRepository } from '../repositories';
import type AuthService from '../services/authService';

export default function authRoutes(userRepository: UserRepository, authService: AuthService) {
  const router = Router();

  // ✅ Login route using AuthService logic
  router.post('/login', async (req: Request, res: Response) => {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: 'Email and password are required' });

    try {
      const tokenData = await authService.login(email, password);
      return res.json(tokenData);
    } catch (err: any) {
      return res.status(401).json({ message: err.message || 'Invalid credentials' });
    }
  });

  // ✅ Verify token and return decoded user
  router.get('/me', (req: Request, res: Response) => {
    const header = req.headers.authorization;
    if (!header) return res.status(401).json({ message: 'Missing token' });

    try {
      const token = header.split(' ')[1];
      const decoded = authService.verifyToken(token);
      return res.json({ user: decoded });
    } catch {
      return res.status(401).json({ message: 'Invalid token' });
    }
  });

  return router;
}
