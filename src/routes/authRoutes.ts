// src/authRoutes.ts
import { Router } from 'express';

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import prisma from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'BOMBOCLAT'; 

const router = Router();

// ----------------------------------------------------------------
// 1. POST /api/auth/register: Регистрация нового пользователя
// ----------------------------------------------------------------

router.post('/register', async (req, res) => {
    const { email, password, name, role } = req.body;
    
    if (!email || !password || !name) {
        return res.status(400).json({ error: "Missing required fields." });
    }

    try {

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: {
                email,
                name,
                role: role || 'pilot', 
                passwordHash: hashedPassword,
            },
            select: { id: true, email: true, name: true, role: true } 
        });

        res.status(201).json(user);
    } catch (error: any) {
        if (error.code === 'P2002') { 
            return res.status(409).json({ error: "User with this email already exists." });
        }
        console.error("Registration error:", error);
        res.status(500).json({ error: "Failed to register user.", code:"-1" });
    }
});

// ----------------------------------------------------------------
// 2. POST /api/auth/login: Вход пользователя (генерация Access Token)
// ----------------------------------------------------------------

router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        // 1. Найти пользователя по email
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            return res.status(401).json({ error: "Invalid credentials.", code: "1" });
        }

        // 2. Сравнить пароль с хэшем (User Secret)
        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
            return res.status(401).json({ error: "Invalid credentials.", code: "1" });
        }

        const expiresInSeconds = 24 * 60 * 60; // 1 день
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            JWT_SECRET,
            { expiresIn: expiresInSeconds }
        );
        const isProduction = process.env.NODE_ENV === 'production';
        res.cookie('access_token', token, {
            httpOnly: true,                 // Недоступно JS (защита от XSS) - *ОЧЕНЬ РЕКОМЕНДОВАНО*
            secure: false, // Только по HTTPS в продакшене
            sameSite: 'lax',                // Базовая защита от CSRF
            maxAge: expiresInSeconds * 1000, // Срок жизни в миллисекундах
        });

        res.json({
           
            user: { id: user.id, name: user.name, role: user.role }
        });

    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ error: "Login failed.", code: "-1" });
    }
});

export default router;