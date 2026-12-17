import { loadEnvFile } from 'node:process';
import { createApp } from './app.js';
try { loadEnvFile(); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
const port=Number(process.env.PORT ?? 3000);
const host=process.env.BIND ?? '127.0.0.1';
if (!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT must be an integer from 1 to 65535.');
const server=createApp().listen(port,host,()=>console.info(`Folio listening on http://${host}:${port}`));
server.requestTimeout=30_000;
server.headersTimeout=10_000;
server.keepAliveTimeout=5_000;
