// import { Router } from "express";
// import type { Db } from "mongodb";
// import { WalkInRepository } from "../repositories/walkInRepository";

// export function WalkInCleanupRoutes(db: Db) {
//   const router = Router();
//   const repo = new WalkInRepository(db);

//   router.delete("/cleanup", async (req, res) => {
//     try {
//       const count = await repo.cleanupOldWalkIns(10);
//       return res.json({ removed: count });
//     } catch (err: any) {
//       console.error("Cleanup failed:", err);
//       return res.status(500).json({ error: err.message });
//     }
//   });

//   return router;
// }

import { Router } from "express";
import type { Db } from "mongodb";

import { WalkInRepository } from "../repositories/walkInRepository";

/**
 * Routes for cleaning up old walk-ins.
 * Mounted in app.ts as:
 *   this.expressApp.use("/api/walk-ins", WalkInCleanupRoutes(this.db));
 *
 * Final endpoint:
 *   POST /api/walk-ins/cleanup/older-than-10-hours
 */
export function WalkInCleanupRoutes(db: Db) {
  const router = Router();
  const walkins = new WalkInRepository(db);

  router.post("/cleanup/older-than-10-hours", async (_req, res) => {
    try {
      const removed = await walkins.cleanupOldWalkIns(10);
      return res.json({ removed });
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error("Walk-in cleanup failed:", err);
      return res
        .status(500)
        .json({ error: err?.message ?? "Cleanup failed" });
    }
  });

  return router;
}
