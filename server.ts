import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  deleteScanForUid,
  getOrCreateUser,
  getScanByClientId,
  listScansForUid,
  updateUserPreferences,
  upsertScanForUid,
} from './src/db/users.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { runConditionInspection } from './src/services/conditionAnalysisService.ts';
import {
  generateDiscoverExplanation,
  generateInternalsSchematic,
} from './src/services/explanationService.ts';
import { formatGeminiError, isGeminiConfigured } from './src/services/geminiClient.ts';
import { analyzeCapturedImage } from './src/services/imageAnalysisService.ts';
import { answerObjectQuestion } from './src/services/objectChatService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

// Simple per-IP sliding window rate limiter for AI endpoints
const rateBucket = new Map<string, number[]>();
function checkRateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  const key = req.ip || 'local';
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 30;
  const recent = (rateBucket.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= maxRequests) {
    res.status(429).json({ ok: false, error: 'Too many requests. Please wait a minute and retry.' });
    return;
  }
  recent.push(now);
  rateBucket.set(key, recent);
  next();
}

// Health & configuration check (never returns secret values)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: isGeminiConfigured(),
    timestamp: new Date().toISOString(),
  });
});

// 1. Analyze scanned object (recognition + components + how it works + initial condition)
app.post('/api/scan/analyze', checkRateLimit, async (req, res) => {
  try {
    const { imageDataUrl } = req.body ?? {};
    if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
      res.status(400).json({ ok: false, error: 'A valid base64 imageDataUrl is required.' });
      return;
    }
    const analysis = await analyzeCapturedImage(imageDataUrl);
    res.json({ ok: true, data: analysis });
  } catch (error) {
    console.error('[POST /api/scan/analyze] error:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ ok: false, error: formatted.message });
  }
});

// 2. Deep AI Condition Check
app.post('/api/scan/condition', checkRateLimit, async (req, res) => {
  try {
    const { imageDataUrl, objectName, focusNotes } = req.body ?? {};
    if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
      res.status(400).json({ ok: false, error: 'A valid base64 imageDataUrl is required.' });
      return;
    }
    const condition = await runConditionInspection(
      imageDataUrl,
      typeof objectName === 'string' ? objectName : undefined,
      typeof focusNotes === 'string' ? focusNotes : undefined,
    );
    res.json({ ok: true, data: condition });
  } catch (error) {
    console.error('[POST /api/scan/condition] error:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ ok: false, error: formatted.message });
  }
});

// 3. Explore Internals educational schematic
app.post('/api/scan/internals', checkRateLimit, async (req, res) => {
  try {
    const { objectName, category, subcategory } = req.body ?? {};
    if (typeof objectName !== 'string' || !objectName.trim()) {
      res.status(400).json({ ok: false, error: 'objectName is required.' });
      return;
    }
    const schematic = await generateInternalsSchematic(
      objectName.trim(),
      typeof category === 'string' ? category : 'General',
      typeof subcategory === 'string' ? subcategory : undefined,
    );
    res.json({ ok: true, data: schematic });
  } catch (error) {
    console.error('[POST /api/scan/internals] error:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ ok: false, error: formatted.message });
  }
});

// 4. Contextual Ask AI chat
app.post('/api/chat', checkRateLimit, async (req, res) => {
  try {
    const { question, analysis, chatHistory, focusedComponentName } = req.body ?? {};
    if (typeof question !== 'string' || !question.trim() || !analysis) {
      res.status(400).json({ ok: false, error: 'question and analysis context are required.' });
      return;
    }
    const reply = await answerObjectQuestion({
      question,
      analysis,
      chatHistory: Array.isArray(chatHistory) ? chatHistory : [],
      focusedComponentName:
        typeof focusedComponentName === 'string' ? focusedComponentName : undefined,
    });
    res.json({ ok: true, data: { reply } });
  } catch (error) {
    console.error('[POST /api/chat] error:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ ok: false, error: formatted.message });
  }
});

// 5. Discover AI-powered educational search
app.post('/api/discover/ask', checkRateLimit, async (req, res) => {
  try {
    const { query } = req.body ?? {};
    if (typeof query !== 'string' || !query.trim()) {
      res.status(400).json({ ok: false, error: 'Please provide a query to explore.' });
      return;
    }
    const topic = await generateDiscoverExplanation(query);
    res.json({ ok: true, data: topic });
  } catch (error) {
    console.error('[POST /api/discover/ask] error:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ ok: false, error: formatted.message });
  }
});

// 6. Authenticated Cloud SQL PostgreSQL Profile & Scan History routes
app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const user = await getOrCreateUser(uid, email, req.user!.name, req.user!.picture);
    res.json({ ok: true, data: user });
  } catch (error) {
    console.error('[GET /api/profile] error:', error);
    res.status(500).json({ ok: false, error: 'Failed to load profile.' });
  }
});

app.put('/api/profile/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    await getOrCreateUser(uid, email, req.user!.name, req.user!.picture);
    const prefs = req.body?.preferences ?? {};
    const updated = await updateUserPreferences(uid, prefs);
    res.json({ ok: true, data: updated });
  } catch (error) {
    console.error('[PUT /api/profile/preferences] error:', error);
    res.status(500).json({ ok: false, error: 'Failed to save preferences.' });
  }
});

app.get('/api/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    await getOrCreateUser(uid, email, req.user!.name, req.user!.picture);
    const rows = await listScansForUid(uid);
    res.json({ ok: true, data: rows });
  } catch (error) {
    console.error('[GET /api/history] error:', error);
    res.status(500).json({ ok: false, error: 'Failed to load scan history.' });
  }
});

app.get('/api/history/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const clientId = String(req.params.id);
    const scan = await getScanByClientId(uid, clientId);
    if (!scan) {
      res.status(404).json({ ok: false, error: 'Scan not found.' });
      return;
    }
    res.json({ ok: true, data: scan });
  } catch (error) {
    console.error('[GET /api/history/:id] error:', error);
    res.status(500).json({ ok: false, error: 'Failed to fetch scan.' });
  }
});

app.post('/api/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const body = req.body ?? {};
    if (!body.id || !body.objectName || !body.category || !body.imageDataUrl || !body.analysis) {
      res.status(400).json({ ok: false, error: 'Incomplete scan record.' });
      return;
    }
    const saved = await upsertScanForUid(uid, email, {
      clientId: String(body.id),
      objectName: String(body.objectName),
      category: String(body.category),
      subcategory: body.subcategory ? String(body.subcategory) : null,
      imageDataUrl: String(body.imageDataUrl),
      analysisJson: body.analysis,
      conditionJson: body.condition ?? null,
      internalsJson: body.internals ?? null,
      chatHistoryJson: Array.isArray(body.chatHistory) ? body.chatHistory : [],
      isFavorite: Boolean(body.isFavorite),
    });
    res.json({ ok: true, data: saved });
  } catch (error) {
    console.error('[POST /api/history] error:', error);
    res.status(500).json({ ok: false, error: 'Failed to save scan.' });
  }
});

app.delete('/api/history/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const clientId = String(req.params.id);
    const deleted = await deleteScanForUid(uid, clientId);
    if (!deleted) {
      res.status(404).json({ ok: false, error: 'Scan not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('[DELETE /api/history/:id] error:', error);
    res.status(500).json({ ok: false, error: 'Failed to delete scan.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Reality Scanner AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
