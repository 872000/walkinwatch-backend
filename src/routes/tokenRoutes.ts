// import { Router, Request, Response } from "express";
// import type { Db } from "mongodb";
// import { TokenController } from "@/controllers/tokenController";
// import { TokenRepository } from "@/repositories/tokenRepository";
// import { TokenService } from "@/services/tokenService";

// export const TokenRoutes = (db: Db) => {
//   const router = Router();

//   const tokenRepo = new TokenRepository(db);
//   const tokenService = new TokenService(tokenRepo);
//   const tokenController = new TokenController(tokenService);

//   // POST /api/walk-ins
//   router.post("/", (req: Request, res: Response) => tokenController.generateToken(req, res));

//   return router;
// };


// import { Router } from "express";
// import type { Db } from "mongodb";
// import { TokenRepository } from "@/repositories/tokenRepository";
// import { TokenService } from "@/services/tokenService";
// import { TokenController } from "@/controllers/tokenController";

// export const TokenRoutes = (db: Db) => {
//   const router = Router();
//   const repo = new TokenRepository(db);
//   const service = new TokenService(repo);
//   const ctrl = new TokenController(service);

//   router.post("/", ctrl.generateToken);             // POST /api/walk-ins
//   // (optional) router.get("/:clinicId", async (req, res) => { ... });
  

//   return router;
// };


//version #2 :


// import { Router, Request, Response } from "express";
// import type { Db } from "mongodb";
// import { TokenRepository } from "@/repositories/tokenRepository";
// import { TokenService } from "@/services/tokenService";
// import { TokenController } from "@/controllers/tokenController";

// export const TokenRoutes = (db: Db) => {
//   const router = Router();

//   const repo = new TokenRepository(db);
//   const service = new TokenService(repo);
//   const ctrl = new TokenController(service);

//   // ✅ POST /api/walk-ins → generate token
//   router.post("/", (req: Request, res: Response) => ctrl.generateToken(req, res));

//   // ✅ GET /api/walk-ins → list tokens by clinic
//   router.get("/", async (req: Request, res: Response) => {
//     try {
//       const { clinicId } = req.query;
//       if (!clinicId) return res.status(400).json({ message: "clinicId is required" });

//       const tokens = await repo.findByClinicId(clinicId as string);
//       return res.json({ data: tokens });
//     } catch (err) {
//       console.error("❌ Error fetching tokens:", err);
//       return res.status(500).json({ message: "Failed to fetch tokens" });
//     }
//   });

//   // ✅ PATCH /api/walk-ins/:id → update token status (optional)
//   router.patch("/:id", async (req: Request, res: Response) => {
//     try {
//       const { id } = req.params;
//       const { status } = req.body;
//       await repo.updateStatus(id, status);
//       return res.json({ success: true });
//     } catch (err) {
//       console.error("❌ Failed to update token status:", err);
//       return res.status(500).json({ message: "Failed to update status" });
//     }
//   });

//   return router;
// };


//version #3 :


// import { Router, Request, Response } from "express";
// import type { Db } from "mongodb";
// import { WalkInRepository } from "@/repositories/walkInRepository";

// export const TokenRoutes = (db: Db) => {
//   const router = Router();
//   const repo = new WalkInRepository(db); // ✅ Use real Mongo-backed repository

//   // ✅ POST /api/walk-ins → Create a walk-in ticket
//   router.post("/", async (req: Request, res: Response) => {
//   try {
//     const { clinicId, patientName, priority = "STANDARD", issuedBy = "system", reason } = req.body;

//     if (!clinicId || !patientName)
//       return res.status(400).json({ message: "clinicId and patientName are required" });

//     const created = await repo.create({
//       clinicId,
//       patientName,
//       priority,
//       issuedBy,
//       reason: reason || "General Consultation", // ✅ default if missing
//     });

//     return res.status(201).json({ data: created });
//   } catch (err) {
//     console.error("❌ Failed to create walk-in:", err);
//     return res.status(500).json({ message: "Failed to create walk-in" });
//   }
// });


//   // ✅ GET /api/walk-ins?clinicId=123 → Fetch all tickets for a clinic
//   router.get("/", async (req: Request, res: Response) => {
//     try {
//       const { clinicId } = req.query;
//       if (!clinicId) return res.status(400).json({ message: "clinicId is required" });

//       const tickets = await repo.findByClinicId(clinicId as string);
//       return res.json({ data: tickets });
//     } catch (err) {
//       console.error("❌ Error fetching walk-ins:", err);
//       return res.status(500).json({ message: "Failed to fetch walk-ins" });
//     }
//   });

//   // ✅ PATCH /api/walk-ins/:id → Update ticket status
//   router.patch("/:id", async (req: Request, res: Response) => {
//     try {
//       const { id } = req.params;
//       const { status } = req.body;

//       const updated = await repo.update(id, { status });
//       if (!updated) return res.status(404).json({ message: "Walk-in not found" });

//       return res.json({ data: updated });
//     } catch (err) {
//       console.error("❌ Failed to update walk-in status:", err);
//       return res.status(500).json({ message: "Failed to update status" });
//     }
//   });

//   return router;
// };


// import { Router, Request, Response } from 'express';
// import type { Db } from 'mongodb';
// import { WalkInRepository } from '@/repositories/walkInRepository';

// export const TokenRoutes = (db: Db) => {
//   const router = Router();
//   const repo = new WalkInRepository(db);

//   /** ✅ Create a new ticket */
//   router.post('/', async (req: Request, res: Response) => {
//     try {
//       const { clinicId, patientName, priority = 'STANDARD', issuedBy = 'system', reason } = req.body;
//       if (!clinicId || !patientName) {
//         return res.status(400).json({ message: 'clinicId and patientName are required' });
//       }

//       const created = await repo.create({
//         clinicId,
//         patientName,
//         priority,
//         issuedBy,
//         reason: reason || 'General Consultation',
//       });

//       return res.status(201).json({ data: created });
//     } catch (err) {
//       console.error('❌ Failed to create walk-in:', err);
//       return res.status(500).json({ message: 'Failed to create walk-in' });
//     }
//   });

//   /** ✅ Fetch tickets for a clinic */
//   router.get('/', async (req: Request, res: Response) => {
//     try {
//       const { clinicId } = req.query;
//       if (!clinicId) return res.status(400).json({ message: 'clinicId is required' });

//       const tickets = await repo.findByClinic(clinicId as string);
//       return res.json({ data: tickets });
//     } catch (err) {
//       console.error('❌ Error fetching walk-ins:', err);
//       return res.status(500).json({ message: 'Failed to fetch walk-ins' });
//     }
//   });

  

//   /** ✅ Update ticket status */
//   router.patch('/:id', async (req: Request, res: Response) => {
//     try {
//       const { id } = req.params;
//       const { status } = req.body;
//       const updated = await repo.updateStatus(id, status);
//       if (!updated) return res.status(404).json({ message: 'Walk-in not found' });

//       return res.json({ data: updated });
//     } catch (err) {
//       console.error('❌ Failed to update walk-in:', err);
//       return res.status(500).json({ message: 'Failed to update walk-in' });
//     }
//   });

//   /** ✅ Soft remove (hide a walk-in token) */
// router.delete('/:id', async (req: Request, res: Response) => {
//   try {
//     const { id } = req.params;
//     const ok = await repo.softRemove(id);

//     if (!ok) {
//       return res.status(404).json({ message: 'Walk-in not found or already removed' });
//     }

//     return res.json({ success: true, message: 'Walk-in removed successfully' });
//   } catch (err) {
//     console.error('❌ Failed to remove walk-in:', err);
//     return res.status(500).json({ message: 'Failed to remove walk-in' });
//   }
// });


//   return router;
// };


//Version #4:

// src/routes/tokenRoutes.ts
import type { Request, Response } from 'express';
import { Router } from 'express';
import type { Db } from 'mongodb';

import { tokenFlowHub } from '../realtime/tokenFlowHub';

import { WalkInRepository } from '@/repositories/walkInRepository';

// ✅ Real-time hub (supports TOKEN_CREATED, UPDATED, DELETED)

export const TokenRoutes = (db: Db) => {
  const router = Router();
  const repo = new WalkInRepository(db);

  /* ------------------------------------------------------------------------
   * CREATE WALK-IN TOKEN
   * ---------------------------------------------------------------------- */
  router.post('/', async (req: Request, res: Response) => {
    try {
      const {
        clinicId,
        patientName,
        priority = 'STANDARD',
        issuedBy = 'system',
        reason,
      } = req.body;

      if (!clinicId || !patientName) {
        return res
          .status(400)
          .json({ message: 'clinicId and patientName are required' });
      }

      const created = await repo.create({
        clinicId,
        patientName,
        priority,
        issuedBy,
        reason: reason || 'General Consultation',
      });

      // 🔥 Broadcast: TOKEN_CREATED
      tokenFlowHub.broadcast({
        type: 'TOKEN_CREATED',
        clinicId,
        payload: created,
      });

      return res.status(201).json({ data: created });
    } catch (err) {
      console.error('❌ Failed to create walk-in:', err);
      return res.status(500).json({ message: 'Failed to create walk-in' });
    }
  });

  /* ------------------------------------------------------------------------
   * FETCH LIST OF WALK-INS
   * ---------------------------------------------------------------------- */
  router.get('/', async (req: Request, res: Response) => {
    try {
      const { clinicId } = req.query;

      if (!clinicId) {
        return res.status(400).json({ message: 'clinicId is required' });
      }

      const tickets = await repo.findByClinic(clinicId as string);

      // 🔥 Broadcast: QUEUE_SNAPSHOT (initial queue state for everyone)
      tokenFlowHub.broadcast({
        type: 'QUEUE_SNAPSHOT',
        clinicId: clinicId as string,
        payload: tickets,
      });

      return res.json({ data: tickets });
    } catch (err) {
      console.error('❌ Error fetching walk-ins:', err);
      return res.status(500).json({ message: 'Failed to fetch walk-ins' });
    }
  });

  /* ------------------------------------------------------------------------
   * UPDATE TICKET STATUS
   * ---------------------------------------------------------------------- */
  router.patch('/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const updated = await repo.updateStatus(id, status);

      if (!updated) {
        return res.status(404).json({ message: 'Walk-in not found' });
      }

      // 🔥 Broadcast: TOKEN_UPDATED
      tokenFlowHub.broadcast({
        type: 'TOKEN_UPDATED',
        clinicId: updated.clinicId,
        payload: updated,
      });

      return res.json({ data: updated });
    } catch (err) {
      console.error('❌ Failed to update walk-in:', err);
      return res.status(500).json({ message: 'Failed to update walk-in' });
    }
  });

 
  /** ------------------------------------------------------------------------
 * DELETE WALK-IN TOKEN (SOFT DELETE) + REALTIME BROADCAST
 * ---------------------------------------------------------------------- */
  router.delete('/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // 1️⃣ Get the existing ticket BEFORE deleting
      const existing = await repo.findById(id);
      if (!existing) {
        return res.status(404).json({ message: 'Walk-in not found' });
      }

      // 2️⃣ Perform the delete
      const ok = await repo.softRemove(id);
      if (!ok) {
        return res.status(404).json({ message: 'Walk-in not found or already removed' });
      }

      // 3️⃣ Broadcast TOKEN_DELETED with clinicId + id
      tokenFlowHub.broadcast({
        type: 'TOKEN_DELETED',
        clinicId: existing.clinicId,
        payload: { id: existing.id },
      });

      return res.json({ success: true, message: 'Walk-in removed successfully' });
    } catch (err) {
      console.error('❌ Failed to remove walk-in:', err);
      return res.status(500).json({ message: 'Failed to remove walk-in' });
    }
  });
  return router;
};


