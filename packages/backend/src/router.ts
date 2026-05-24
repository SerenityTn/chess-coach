import { Router, type Router as RouterType } from 'express';
import { addBetaSignup, isValidEmail, listBetaSignups } from './betaSignupStore.js';

export const router: RouterType = Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'chess-coach-backend' });
});

router.post('/beta-signup', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email : '';

  if (!isValidEmail(email)) {
    res.status(400).json({
      error: 'invalid_email',
      message: 'Please provide a valid email address.',
    });
    return;
  }

  try {
    const result = await addBetaSignup(email);
    if (result.status === 'duplicate') {
      res.status(409).json({
        error: 'duplicate_email',
        message: 'This email is already on the beta list.',
      });
      return;
    }

    res.status(201).json({ status: 'subscribed', lead: result.lead });
  } catch (error) {
    console.error('Failed to save beta signup:', error);
    res.status(500).json({
      error: 'signup_failed',
      message: 'Could not save your email right now. Please try again in a moment.',
    });
  }
});

router.get('/beta-signup', async (_req, res) => {
  try {
    const leads = await listBetaSignups();
    res.json({ count: leads.length, leads });
  } catch (error) {
    console.error('Failed to read beta signups:', error);
    res.status(500).json({
      error: 'read_failed',
      message: 'Could not load signups right now.',
    });
  }
});
