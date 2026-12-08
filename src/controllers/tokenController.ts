import type { Request, Response } from 'express';

import type { TokenService } from '@/services/tokenService';

export class TokenController {
  constructor(private tokenService: TokenService) {}

  async generateToken(req: Request, res: Response) {
    try {
      const { clinicId, patientName } = req.body;

      if (!clinicId) {
        return res.status(400).json({ status: 'error', message: 'clinicId is required' });
      }

      // FIX: changed from generateToken → createToken
      const result = await this.tokenService.createToken(clinicId, patientName);

      return res.status(201).json({
        status: 'success',
        data: result,
      });
    } catch (err: any) {
      console.error('Token generation error:', err);
      res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
  }
}
