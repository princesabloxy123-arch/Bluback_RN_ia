import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/app.ts';

const app = createApp();

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const vpath = parsedUrl.searchParams.get('__vpath');
    if (vpath) {
      parsedUrl.searchParams.delete('__vpath');
      const qs = parsedUrl.searchParams.toString();
      req.url = qs ? `${vpath}?${qs}` : vpath;
    }

    const reqWithBody = req as IncomingMessage & {
      body?: unknown;
      _body?: boolean;
      readableEnded?: boolean;
    };

    if (typeof reqWithBody.body === 'string') {
      try {
        reqWithBody.body = reqWithBody.body.trim() ? JSON.parse(reqWithBody.body) : {};
      } catch {
        // Leave raw string if non-JSON so Express handles normally
      }
    }

    // If Vercel already parsed the request body or drained the stream, prevent body-parser from hanging
    if (reqWithBody.body !== undefined || reqWithBody.readableEnded) {
      reqWithBody._body = true;
    }

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        res.removeListener('finish', done);
        res.removeListener('close', done);
        resolve();
      };
      res.once('finish', done);
      res.once('close', done);

      app(
        req as unknown as Parameters<typeof app>[0],
        res as unknown as Parameters<typeof app>[1]
      );
    });
  } catch (err) {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error:
            err instanceof Error
              ? err.message
              : 'Erro interno no servidor serverless Blubeck.',
        })
      );
    }
  }
}
