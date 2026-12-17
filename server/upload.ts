import type { Request } from 'express';
import Busboy from 'busboy';
import { MAX_BYTES } from '../shared/contracts.js';
import { ServiceError } from './service-error.js';

interface Upload { bytes:Buffer; ai:boolean }
const MAX_MULTIPART = MAX_BYTES + 64 * 1024;
const PDF_TYPE = new Set(['application/pdf','application/octet-stream']);
const signature = /^%PDF-\d\.\d/u;

export function receiveUpload(req:Request,signal:AbortSignal):Promise<Upload> {
  return new Promise((resolve,reject) => {
    if (!/^multipart\/form-data\s*;/iu.test(req.headers['content-type']??'')) return reject(new ServiceError('INVALID_REQUEST'));
    if (Number(req.headers['content-length']) > MAX_MULTIPART) {req.resume();return reject(new ServiceError('FILE_TOO_LARGE'));}
    let parser:ReturnType<typeof Busboy>;
    try {
      // Busboy marks its configured limit as truncation at exact equality, so
      // inspect the first byte beyond the public 5 MiB limit ourselves.
      parser=Busboy({headers:req.headers,limits:{files:1,fields:1,parts:3,fieldSize:8,fileSize:MAX_BYTES+1,headerPairs:40}});
    } catch { return reject(new ServiceError('INVALID_REQUEST')); }
    let error:ServiceError|undefined;
    let gotFile=false,gotField=false,ai=false,settled=false,wire=0,bytes=0;
    let typeGood=true;
    const chunks:Buffer[]=[];
    const note=(code:ConstructorParameters<typeof ServiceError>[0]) => {error??=new ServiceError(code);};
    const finish=() => {
      if (settled) return;
      settled=true;
      signal.removeEventListener('abort',abort);
      req.removeListener('data',measure);
      if(error) {chunks.length=0;return reject(error);}
      if (!gotFile||!bytes) return reject(new ServiceError('INVALID_REQUEST'));
      const body=Buffer.concat(chunks,bytes);
      chunks.length=0;
      if(!typeGood||!signature.test(body.subarray(0,10).toString('latin1'))) return reject(new ServiceError('NOT_PDF'));
      resolve({bytes:body,ai});
    };
    const abort=()=>{note('INVALID_REQUEST');req.unpipe(parser);parser.destroy();req.resume();finish();};
    const measure=(chunk:Buffer)=> {
      wire+=chunk.length;
      if(wire>MAX_MULTIPART&&!settled){note('FILE_TOO_LARGE');req.unpipe(parser);parser.destroy();req.resume();finish();}
    };
    parser.on('file',(field,stream,info)=>{
      if(gotFile||field!=='resume'){note('INVALID_REQUEST');stream.resume();return;}
      gotFile=true;
      // Accept browser PDF uploads and explicit generic binary uploads. Both
      // must still pass the signature test and the isolated PDF reader.
      typeGood = /\.pdf$/iu.test(info.filename ?? '') && PDF_TYPE.has(info.mimeType.toLowerCase());
      stream.on('data',(chunk:Buffer)=>{
        bytes+=chunk.length;
        if(bytes>MAX_BYTES){chunks.length=0;note('FILE_TOO_LARGE');}
        else if(!error)chunks.push(chunk);
      });
      stream.on('limit',()=>{chunks.length=0;note('FILE_TOO_LARGE');});
      stream.on('error',()=>note('INVALID_REQUEST'));
    });
    parser.on('field',(field,value,info)=>{
      if(gotField||field!=='ai'||info.nameTruncated||info.valueTruncated||(value!=='true'&&value!=='false'))note('INVALID_REQUEST');
      gotField=true;ai=value==='true';
    });
    parser.on('filesLimit',()=>note('INVALID_REQUEST'));
    parser.on('fieldsLimit',()=>note('INVALID_REQUEST'));
    parser.on('partsLimit',()=>note('INVALID_REQUEST'));
    parser.on('error',()=>{note('INVALID_REQUEST');finish();});
    parser.on('close',finish);
    signal.addEventListener('abort',abort,{once:true});
    req.on('data',measure);
    req.pipe(parser);
    if(signal.aborted)abort();
  });
}
