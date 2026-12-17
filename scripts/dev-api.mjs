process.env.PORT = '3001';
process.env.BIND = '127.0.0.1';
await import('../server/index.ts');
