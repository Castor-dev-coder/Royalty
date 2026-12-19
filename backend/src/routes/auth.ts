import { Router } from 'express';
import { googleNonceController, googleSignInController } from '../modules/auth/google.controller.js';
import { loginController, registerController, refreshController, logoutController, meController } from '../modules/auth/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validator.js';
import { loginSchema, registerSchema, refreshTokenSchema } from '../schemas/index.js';

export const authRouter = Router();

// POST /auth/register
authRouter.post('/register', validateRequest(registerSchema), registerController);

// POST /auth/login
authRouter.post('/login', validateRequest(loginSchema), loginController);

// Google Identity Services sign-in (customer app only). Rate-limited.
authRouter.post('/google', googleSignInController);
authRouter.post('/google/nonce', googleNonceController);

// POST /auth/refresh
authRouter.post('/refresh', validateRequest(refreshTokenSchema), refreshController);

// POST /auth/logout — clears the refresh cookie (CSRF-guarded)
authRouter.post('/logout', logoutController);

// GET /auth/me — current account for the bearer token
authRouter.get('/me', authenticate, meController);
