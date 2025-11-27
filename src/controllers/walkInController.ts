// import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
// import type {
//   Request,
//   Response,
// } from 'express';


// import type { WalkInService } from '../services/walkInService';

// import { BaseController } from './baseController';

// export class WalkInController extends BaseController {
//   constructor(private walkInService: WalkInService) {
//     super();
//   }

//   public async list(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) {
//         return this.sendUnauthorized(res);
//       }
//       const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;
//       const tickets = await this.walkInService.list(clinicId);
//       return this.sendSuccess(res, tickets);
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async create(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) {
//         return this.sendUnauthorized(res);
//       }
//       const ticket = await this.walkInService.create(req.body, req.user);
//       return this.sendSuccess(res, ticket, 201);
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async update(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) {
//         return this.sendUnauthorized(res);
//       }
//       const ticket = await this.walkInService.update(req.params.id, req.body, req.user);
//       if (!ticket) {
//         return this.sendNotFound(res, 'Walk-in ticket not found');
//       }
//       return this.sendSuccess(res, ticket);
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async remove(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) {
//         return this.sendUnauthorized(res);
//       }
//       const deleted = await this.walkInService.remove(req.params.id, req.user);
//       if (!deleted) {
//         return this.sendNotFound(res, 'Walk-in ticket not found');
//       }
//       return this.sendSuccess(res, { success: true });
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async callNext(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) {
//         return this.sendUnauthorized(res);
//       }
//       const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;
//       const ticket = await this.walkInService.callNext(clinicId, req.user);
//       return this.sendSuccess(res, ticket);
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }
// }


// import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
// import type { Request, Response } from 'express';
// import type { WalkInService } from '../services/walkInService';
// import { BaseController } from './baseController';

// export class WalkInController extends BaseController {
//   constructor(private walkInService: WalkInService) {
//     super();
//   }

//   public async list(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;
//       const tickets = await this.walkInService.list(clinicId);
//       return this.sendSuccess(res, tickets);
//     } catch (error) {
//       console.error('Error listing walk-ins:', error);
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async create(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const ticket = await this.walkInService.create(req.body, req.user);
//       return this.sendSuccess(res, ticket, 201);
//     } catch (error) {
//       console.error('Error creating walk-in:', error);
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async update(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const ticket = await this.walkInService.update(req.params.id, req.body, req.user);
//       if (!ticket) return this.sendNotFound(res, 'Walk-in ticket not found');
//       return this.sendSuccess(res, ticket);
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async remove(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const deleted = await this.walkInService.remove(req.params.id, req.user);
//       if (!deleted) return this.sendNotFound(res, 'Walk-in ticket not found');
//       return this.sendSuccess(res, { success: true });
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async callNext(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;
//       const ticket = await this.walkInService.callNext(clinicId, req.user);
//       return this.sendSuccess(res, ticket);
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }
// }

//Version #3:

// import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
// import type { Request, Response } from 'express';
// import type { WalkInService } from '../services/walkInService';
// import { BaseController } from './baseController';

// export class WalkInController extends BaseController {
//   constructor(private walkInService: WalkInService) {
//     super();
//   }

//   /**
//  * GET /api/walk-ins?clinicId=CLINIC-001
//  */
// public async list(req: Request, res: Response): Promise<Response> {
//   try {
//     if (!req.user) return this.sendUnauthorized(res);

//     const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;
//     const tickets = await this.walkInService.list(clinicId); // ✅ only one argument
//     return res.status(200).json({ data: tickets });
//   } catch (error) {
//     console.error('Error listing walk-ins:', error);
//     return res.status(500).json({ message: 'Failed to load walk-ins.' });
//   }
// }


//   /**
//    * POST /api/walk-ins
//    */
//   public async create(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       // const ticket = await this.walkInService.create(req.body, req.user); // ✅ pass user
//       // return res.status(201).json({ data: ticket });


//       //updated this block

//       const body = req.body;

//           // ✅ fallback for missing clinicId
//           if (!body.clinicId) {
//             body.clinicId = DEFAULT_CLINIC_ID;
//           }

//           const ticket = await this.walkInService.create(body, req.user);
//           return res.status(201).json({ data: ticket });



//     } catch (error) {
//       console.error('Error creating walk-in:', error);
//       return res.status(400).json({ message: 'Failed to issue token.' });

      
//     }
//   }

//   /**
//    * PATCH /api/walk-ins/:id
//    */
//   public async update(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const ticket = await this.walkInService.update(req.params.id, req.body, req.user); // ✅ pass user
//       if (!ticket) return res.status(404).json({ message: 'Walk-in ticket not found.' });

//       return res.status(200).json({ data: ticket });
//     } catch (error) {
//       console.error('Error updating walk-in:', error);
//       return res.status(500).json({ message: 'Failed to update walk-in.' });
//     }
//   }

//   /**
//    * DELETE /api/walk-ins/:id
//    */
//   public async remove(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const deleted = await this.walkInService.remove(req.params.id, req.user); // ✅ pass user
//       if (!deleted) return res.status(404).json({ message: 'Walk-in ticket not found.' });

//       return res.status(200).json({ data: { success: true } });
//     } catch (error) {
//       console.error('Error deleting walk-in:', error);
//       return res.status(500).json({ message: 'Failed to delete walk-in.' });
//     }
//   }

//   /**
//    * POST /api/walk-ins/next?clinicId=CLINIC-001
//    */
//   public async callNext(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) return this.sendUnauthorized(res);

//       const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;
//       const nextTicket = await this.walkInService.callNext(clinicId, req.user); // ✅ pass user
//       return res.status(200).json({ data: nextTicket });
//     } catch (error) {
//       console.error('Error calling next patient:', error);
//       return res.status(500).json({ message: 'Failed to call next patient.' });
//     }
//   }
// }



//Version #4:


// src/controllers/walkInController.ts

import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
import type { Request, Response } from 'express';
import type { WalkInService } from '../services/walkInService';
import { BaseController } from './baseController';

export class WalkInController extends BaseController {
  constructor(private walkInService: WalkInService) {
    super();
  }

  /** GET /api/walk-ins */
  public async list(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);
      const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;

      const tickets = await this.walkInService.list(clinicId);
      return res.status(200).json({ data: tickets });
    } catch (error) {
      console.error('Error listing walk-ins:', error);
      return res.status(500).json({ message: 'Failed to load walk-ins.' });
    }
  }

  /** POST /api/walk-ins */
  public async create(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      const body = req.body;
      if (!body.clinicId) body.clinicId = DEFAULT_CLINIC_ID;

      const ticket = await this.walkInService.create(body, req.user);
      return res.status(201).json({ data: ticket });
    } catch (error) {
      console.error('Error creating walk-in:', error);
      return res.status(400).json({ message: 'Failed to issue token.' });
    }
  }

  /** PATCH /api/walk-ins/:id */
  public async update(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      // ❌ OLD: update(id, body, user)
      // ✔ NEW:
      const ticket = await this.walkInService.update(req.params.id, req.body);

      if (!ticket) return res.status(404).json({ message: 'Walk-in ticket not found.' });
      return res.status(200).json({ data: ticket });
    } catch (error) {
      console.error('Error updating walk-in:', error);
      return res.status(500).json({ message: 'Failed to update walk-in.' });
    }
  }

  /** DELETE /api/walk-ins/:id */
  public async remove(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      // ❌ OLD: remove(id, user)
      // ✔ NEW:
      const deleted = await this.walkInService.remove(req.params.id);

      if (!deleted) return res.status(404).json({ message: 'Walk-in ticket not found.' });
      return res.status(200).json({ data: { success: true } });
    } catch (error) {
      console.error('Error deleting walk-in:', error);
      return res.status(500).json({ message: 'Failed to delete walk-in.' });
    }
  }

  /** POST /api/walk-ins/next */
  public async callNext(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return this.sendUnauthorized(res);

      const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;

      // ❌ OLD: callNext(clinicId, user)
      // ✔ NEW:
      const nextTicket = await this.walkInService.callNext(clinicId);

      return res.status(200).json({ data: nextTicket });
    } catch (error) {
      console.error('Error calling next patient:', error);
      return res.status(500).json({ message: 'Failed to call next patient.' });
    }
  }
}
