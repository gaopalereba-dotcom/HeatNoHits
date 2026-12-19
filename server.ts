import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction = process.env.NODE_ENV === "production";
const portArgIdx = process.argv.indexOf("--port");
const cliPort =
  portArgIdx !== -1 && process.argv[portArgIdx + 1]
    ? Number(process.argv[portArgIdx + 1])
    : NaN;
const PORT = Number.isFinite(cliPort)
  ? cliPort
  : isProduction
    ? Number(process.env.PORT || 3000)
    : 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const app = express();
app.use(express.json({ limit: "1mb" }));

interface PlayerCommandRequest {
  prompt?: string;
  state?: Record<string, unknown>;
}

const COMMAND_SCHEMA = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description: "Short, friendly spoken/text confirmation (max 1-2 sentences).",
    },
    commands: {
      type: "array",
      description: "Direct player commands to execute immediately.",
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            description:
              "One of: play, pause, toggle_play, next, prev, set_volume, mute, unmute, toggle_shuffle, toggle_repeat, set_theme, set_swatch, open_panel, close_panels, toggle_mixer, set_eq_band, eq_preset, reset_eq, toggle_hifi, toggle_hoover, toggle_automix, toggle_pitch, set_deck, play_track, toggle_hidden_item, toggle_lock, run_diagnostics",
          },
          value: {
            type: "string",
            description:
              "Optional string/number/boolean serialized value (e.g. '75', 'neon-glasskit', 'pastel', 'neon', 'gradient', 'seablue', 'panel-eq', 'panel-library', 'panel-search', 'panel-video', 'bass', 'vocal', 'club', 'flat', 'dancers', 'ghost_time', 'streaks', 'droplets', 'art_circle', 'all', 'deck1', 'deck2', 'off', 'true', 'false', or track title).",
          },
          band: {
            type: "integer",
            description: "Optional EQ band index 0..9 when type is set_eq_band.",
          },
          gain: {
            type: "integer",
            description: "Optional EQ gain -12..12 when type is set_eq_band.",
          },
        },
        required: ["type"],
      },
    },
  },
  required: ["reply", "commands"],
};

app.post("/api/gemini/command", async (req, res) => {
  const body = (req.body || {}) as PlayerCommandRequest;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";

  if (!prompt) {
    res.status(400).json({ error: "Prompt is required." });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: "GEMINI_API_KEY is not configured." });
    return;
  }

  try {
    const systemInstruction = [
      "You are the built-in Gemini AI controller for GlassKit Audio Player.",
      "Translate any user prompt into direct player commands plus a concise 1-sentence reply.",
      "Valid command types:",
      "- play, pause, toggle_play, next, prev",
      "- set_volume (value: '0'..'100'), mute, unmute",
      "- toggle_shuffle, toggle_repeat",
      "- set_theme (value: 'pastel' or 'neon-glasskit'), set_swatch (value: 'neon', 'gradient', or 'seablue')",
      "- open_panel (value: 'panel-library', 'panel-search', 'panel-eq', 'panel-video'), close_panels, toggle_mixer",
      "- set_eq_band (band: 0..9, gain: -12..12), eq_preset (value: 'bass', 'vocal', 'club', 'flat'), reset_eq",
      "- toggle_hifi (value: 'true'/'false'/omit), toggle_hoover, toggle_automix, toggle_pitch, set_deck (value: 'deck1', 'deck2', 'off')",
      "- play_track (value: track title or 1-based index)",
      "- toggle_hidden_item (value: 'dancers', 'ghost_time', 'streaks', 'droplets', 'art_circle', or 'all')",
      "- toggle_lock (value: 'true' to lock/hide chrome, 'false' to unlock, or omit to toggle)",
      "- run_diagnostics",
      "If the user asks a general music/audio question without a player action, return commands: [] and answer helpfully.",
    ].join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: `Current player state: ${JSON.stringify(body.state || {})}\n\nUser request: ${prompt}`,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: COMMAND_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() || "{}";
    const parsed = JSON.parse(rawText);
    res.json({
      reply: typeof parsed.reply === "string" ? parsed.reply : "Done.",
      commands: Array.isArray(parsed.commands) ? parsed.commands : [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gemini request failed.";
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  const server = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: "spa",
    });
    app.use((req, res, next) => {
      if (req.url && req.url.split("?")[0] === "/@vite/client") {
        const origEnd = res.end.bind(res);
        res.end = ((chunk?: unknown, encoding?: unknown, cb?: unknown) => {
          if (typeof chunk === "string" || Buffer.isBuffer(chunk)) {
            const raw = Buffer.isBuffer(chunk) ? chunk.toString("utf8") : chunk;
            const patched = raw.replace(
              "transport.connect(createHMRHandler(handleMessage));",
              "/* HMR WebSocket disabled in preview */"
            );
            res.setHeader("Content-Length", Buffer.byteLength(patched, "utf8"));
            return origEnd(patched, "utf8", typeof cb === "function" ? (cb as () => void) : undefined);
          }
          return origEnd(chunk as string, encoding as BufferEncoding, cb as () => void);
        }) as typeof res.end;
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
