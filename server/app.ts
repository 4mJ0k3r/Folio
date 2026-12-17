import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { ERRORS, MAX_BYTES, MAX_PAGES, ProfileSchema, RenderRequestSchema, hasUsefulProfile, type ErrorCode, type PortfolioResult } from '../shared/contracts.js';
import { renderPortfolio } from '../portfolio/render.js';
import { assistProfile, getAIConfig } from './ai/index.js';
import { layoutPages } from './parse/layout.js';
import { readPdf, type ReadPdf } from './parse/pdf.js';
import { rebuild, standardParse } from './parse/profile.js';
import { ServiceError } from './service-error.js';
import { receiveUpload } from './upload.js';

interface Options {
  readPdf?:ReadPdf;
  processingBudgetMs?:number;
  uploadsPerMinute?:number;
  maxConcurrent?:number;
  serveClient?:boolean;
}
const dist=fileURLToPath(new URL('../client-dist/',import.meta.url));
const mira=fileURLToPath(new URL('../examples/mira.pdf',import.meta.url));
const configNumber = (raw:string|undefined,fallback:number,max:number) => {
  if(raw===undefined||!/^\d+$/u.test(raw)) return fallback;
  return Math.min(max,Number(raw));
};

function sendError(res:Response,code:ErrorCode,requestId:string) {
  if (res.destroyed || res.headersSent) return;
  const {status,message,retryable}=ERRORS[code];
  if(code==='BUSY'&&!res.hasHeader('Retry-After'))res.set('Retry-After','5');
  res.status(status).json({error:{code,message,retryable,requestId}});
}

function originAllowed(req:Request) {
  const origin=req.headers.origin;
  if(!origin)return true;
  try {
    const source=new URL(origin);
    return (source.protocol==='http:'||source.protocol==='https:')&&source.host.toLowerCase()===req.headers.host?.toLowerCase();
  } catch {return false;}
}

export function createApp(options:Options={}) {
  const app=express();
  app.disable('x-powered-by');
  app.set('json escape',true);
  app.use((_req,res,next)=>{
    res.set('X-Content-Type-Options','nosniff');
    res.set('Referrer-Policy','no-referrer');
    next();
  });
  app.use('/api',(_req,res,next)=>{res.set('Cache-Control','no-store');next();});
  const parsePdf=options.readPdf ?? readPdf;
  const isLocalBind = /^(?:localhost|127\.0\.0\.1|::1)$/u.test(process.env.BIND ?? '127.0.0.1');
  const rate=options.uploadsPerMinute ?? configNumber(process.env.UPLOADS_PER_MINUTE,isLocalBind?0:10,100);
  const concurrent=options.maxConcurrent ?? Math.max(1,configNumber(process.env.MAX_CONCURRENT_UPLOADS,2,8));
  const budgetMs=options.processingBudgetMs ?? Math.max(1,configNumber(process.env.PROCESSING_BUDGET_MS,12_000,12_000));
  let active=0;
  const rateMap=new Map<string,{ count:number; ends:number }>();
  const rejectTraffic=(req:Request,res:Response) => {
    if (!rate) return false;
    const now=Date.now();
    const key=req.ip||'unknown';
    if (rateMap.size>512) for(const [k,v] of rateMap) {if(v.ends<=now)rateMap.delete(k);}
    const previous=rateMap.get(key);
    if(previous&&previous.ends>now){
      if(previous.count>=rate){
        res.set('Retry-After',String(Math.max(1,Math.ceil((previous.ends-now)/1000))));
        return true;
      }
      previous.count++;
      return false;
    }
    if(rateMap.size>=2048&&!previous)return true;
    rateMap.set(key,{count:1,ends:now+60_000});
    return false;
  };
  app.get('/api/capabilities',(_req,res)=>{
    const config=getAIConfig();
    res.json({aiAvailable:!!config,providerLabel:config?.providerLabel??null,maxBytes:MAX_BYTES,maxPages:MAX_PAGES});
  });
  app.post('/api/portfolio',async (req,res)=>{
    const requestId='req_'+randomUUID();
    if(!originAllowed(req)){req.resume();sendError(res,'INVALID_REQUEST',requestId);return;}
    if(active>=concurrent||rejectTraffic(req,res)){req.resume();sendError(res,'BUSY',requestId);return;}
    active++;
    const controller=new AbortController();
    const abort=()=>{if(!res.writableFinished)controller.abort();};
    res.once('close',abort);
    req.once('aborted',abort);
    const start=Date.now();
    let timer:ReturnType<typeof setTimeout>|undefined;
    try {
      const {bytes,ai}=await receiveUpload(req,controller.signal);
      if(controller.signal.aborted)return;
      const deadline=Date.now()+budgetMs;
      let failTimeout:(error:ServiceError)=>void=()=>{};
      const limit=new Promise<never>((_,reject)=>{failTimeout=reject;});
      timer=setTimeout(()=>{
        controller.abort();
        failTimeout(new ServiceError('PROCESSING_TIMEOUT'));
      },budgetMs);
      timer.unref();
      const result=await Promise.race([limit,(async ():Promise<PortfolioResult>=>{
        const content=await parsePdf(bytes,deadline,controller.signal);
        if(Date.now()>=deadline||controller.signal.aborted)throw new ServiceError('PROCESSING_TIMEOUT');
        const {baseline,blocks,warnings}=standardParse(layoutPages(content.pages),content.partial);
        const config=ai?getAIConfig():null;
        const enhanced=ai&&config ? await assistProfile({
          baseline,blocks,config,deadline:deadline-1_000,signal:controller.signal,rebuild
        }) : { profile:baseline, mode:ai?'fallback' as const:'standard' as const, warnings:ai?['AI_UNAVAILABLE' as const]:[] };
        if(Date.now()>=deadline||controller.signal.aborted)throw new ServiceError('PROCESSING_TIMEOUT');
        if(!hasUsefulProfile(enhanced.profile))throw new ServiceError('NO_PROFILE');
        const profile=ProfileSchema.parse(enhanced.profile);
        const html=renderPortfolio(profile);
        if(Date.now()>=deadline)throw new ServiceError('PROCESSING_TIMEOUT');
        return {schemaVersion:'1.0',profile,html,meta:{requestId,mode:enhanced.mode,warnings:[...new Set([...warnings,...enhanced.warnings])]}};
      })()]);
      if(!res.destroyed)res.json(result);
      if(process.env.FOLIO_LOG==='1') console.info(JSON.stringify({requestId,elapsedMs:Date.now()-start,mode:result.meta.mode}));
    } catch (error) {
      const code=error instanceof ServiceError?error.code:'GENERATION_FAILED';
      sendError(res,code,requestId);
      if(process.env.FOLIO_LOG==='1') console.info(JSON.stringify({requestId,elapsedMs:Date.now()-start,code}));
    } finally {
      if(timer)clearTimeout(timer);
      res.off('close',abort);
      req.off('aborted',abort);
      active--;
    }
  });
  app.post('/api/render', (req:Request,res:Response,next:express.NextFunction)=>{
    if (!originAllowed(req) || !req.is('application/json')) {
      req.resume(); sendError(res,'INVALID_REQUEST','req_'+randomUUID()); return;
    }
    next();
  }, express.json({limit:'768kb',inflate:false}), (req:Request,res:Response)=>{
    const id='req_'+randomUUID();
    const parsed=RenderRequestSchema.safeParse(req.body);
    if(!parsed.success){sendError(res,'INVALID_REQUEST',id);return;}
    try {
      res.type('text/plain').send(renderPortfolio(parsed.data.profile,parsed.data.options));
    } catch {sendError(res,'GENERATION_FAILED',id);}
  }, ((error: {status?:number}, _req:Request, res:Response, _next:express.NextFunction)=>{
    sendError(res,error.status===413?'FILE_TOO_LARGE':'INVALID_REQUEST','req_'+randomUUID());
  }) as express.ErrorRequestHandler);
  app.use('/api',(_req,res)=>{res.status(404).json({error:{code:'INVALID_REQUEST',message:ERRORS.INVALID_REQUEST.message,retryable:false,requestId:'req_'+randomUUID()}});});
  app.get('/examples/mira.pdf',(_req,res)=>{
    res.set('Cache-Control','no-store');
    res.sendFile(mira);
  });
  if(options.serveClient!==false&&existsSync(dist))app.use(express.static(dist));
  return app;
}
