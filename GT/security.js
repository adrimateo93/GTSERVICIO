// Cada exportación tiene sal y vector de inicialización independientes.
const enc=new TextEncoder();
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function b64(bytes){
  const chunks=[];
  for(let i=0;i<bytes.length;i+=24576)chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
  return chunks.join('');
}
async function derive(secret,salt){
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),'PBKDF2',false,['deriveBits']);
  return crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},key,256);
}
async function fileKey(secret,salt){
  return crypto.subtle.importKey('raw',await derive(secret,salt),'AES-GCM',false,['encrypt','decrypt']);
}
export async function seal(copy,password){
  const salt=random(16),iv=random(12);
  const bytes=enc.encode(JSON.stringify(copy));
  const result=await crypto.subtle.encrypt({name:'AES-GCM',iv},await fileKey(password,salt),bytes);
  return {format:'indra-aes-v1',salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(result))};
}
export async function unseal(file,password){
  if(file?.format!=='indra-aes-v1')throw Error('Formato de copia desconocido.');
  const iv=raw(file.iv),salt=raw(file.salt);
  if(iv.length!==12||salt.length!==16)throw Error('Copia incompleta.');
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},await fileKey(password,salt),raw(file.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
export async function hashPIN(pin){
  const salt=random(16);
  return 'v2:'+b64(salt)+':'+b64(new Uint8Array(await derive(pin,salt)));
}
export async function checkPIN(pin,stored){
  if(!stored)return false;
  if(stored.startsWith('v2:')){
    const [,salt,digest]=stored.split(':');
    return b64(new Uint8Array(await derive(pin,raw(salt))))===digest;
  }
  const bytes=await crypto.subtle.digest('SHA-256',enc.encode('gs'+pin));
  return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('')===stored;
}
