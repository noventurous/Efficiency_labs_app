import {createRemoteJWKSet,jwtVerify} from 'jose';
const jwksCache=new Map();
export class HttpError extends Error {
 constructor(status,code){super(code);this.status=status;this.code=code}
}
export function authConfig(env){
 const issuer=env.AUTH_ISSUER,origin=env.APP_ORIGIN,audience=env.AUTH_AUDIENCE;
 try{
  const i=new URL(issuer),o=new URL(origin);
  if(i.protocol!=='https:'||i.origin!==issuer||o.origin!==origin||
    (o.protocol!=='https:'&&!(o.protocol==='http:'&&['localhost','127.0.0.1'].includes(o.hostname)))||
    typeof audience!=='string'||!audience||audience.length>200)throw Error();
 }catch{throw new HttpError(503,'identity_not_configured')}
 return {issuer,origin,audience};
}
function remoteKeys(issuer){
 if(!jwksCache.has(issuer)){
  jwksCache.set(issuer,createRemoteJWKSet(new URL('/.well-known/jwks.json',issuer),{timeoutDuration:5000,cooldownDuration:30000,cacheMaxAge:600000}));
 }
 return jwksCache.get(issuer);
}
export async function authenticate(request,env,keyResolver){
 const cfg=authConfig(env);
 const header=request.headers.get('authorization')||'';
 const match=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header);
 if(!match||header.length>8192)throw new HttpError(401,'authentication_required');
 try{
  const {payload}=await jwtVerify(match[1],keyResolver||remoteKeys(cfg.issuer),{
   algorithms:['RS256'],issuer:cfg.issuer,audience:cfg.audience,
   requiredClaims:['sub','sid','iat','nbf','exp','azp'],clockTolerance:5,maxTokenAge:120
  });
  if(payload.azp!==cfg.origin||payload.aud!==cfg.audience||
     typeof payload.sub!=='string'||!/^user_[A-Za-z0-9_-]{1,180}$/.test(payload.sub)||
     typeof payload.sid!=='string'||!/^sess_[A-Za-z0-9_-]{1,180}$/.test(payload.sid)||
     payload.act!==undefined||(payload.sts!==undefined&&payload.sts!=='active')||
     payload.exp-payload.iat>120||payload.exp<=payload.iat)
   throw Error('invalid session claims');
  return Object.freeze({issuer:payload.iss,subject:payload.sub});
 }catch{throw new HttpError(401,'invalid_session')}
}
