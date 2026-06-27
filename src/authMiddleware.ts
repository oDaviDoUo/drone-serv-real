// src/authMiddleware.ts
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'nosecretnoproblem'; 
declare global {
  namespace Express {
    interface Request {
      userId: string;
      userRole: string;
    }
  }
}

export const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
    const token = req.cookies.access_token;

    if (token == null) {
        return res.status(401).json({ error: "Access token required." });
    }

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
        if (err) {
            res.clearCookie('access_token'); 
            return res.status(403).json({ error: "Invalid or expired token." });
        }
        
        req.userId = user.id; 
        req.userRole = user.role; 
        
        next();
    });
};