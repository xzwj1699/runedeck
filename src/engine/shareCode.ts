// Percent-encode Unicode first. Only ES intrinsics are used in the headless engine.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function encodeShareCode(prefix:string,json:string):string {
  const bytes = encodeURIComponent(json).replace(/%([0-9A-F]{2})/g,
    (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
  let code = prefix;
  for (let i = 0; i < bytes.length; i += 3) {
    const bits = (bytes.charCodeAt(i) << 16) | (bytes.charCodeAt(i + 1) << 8) | bytes.charCodeAt(i + 2);
    code += alphabet[(bits >>> 18) & 63] + alphabet[(bits >>> 12) & 63];
    if (i + 1 < bytes.length) code += alphabet[(bits >>> 6) & 63];
    if (i + 2 < bytes.length) code += alphabet[bits & 63];
  }
  return code;
}

export function decodeShareCode(prefix:string,input:string,canonical=false):string|undefined {
  const code = input.trim();
  if (!code.startsWith(prefix)) return;
  const data = code.slice(prefix.length);
  if (!/^[A-Za-z0-9_-]+$/.test(data) || data.length % 4 === 1) return;
  const tail=data.length%4;
  if(canonical && tail && (alphabet.indexOf(data[data.length-1]) & (tail===2?15:3))!==0) return;
  let escaped = '';
  for (let i = 0; i < data.length; i += 4) {
    const a = alphabet.indexOf(data[i]), b = alphabet.indexOf(data[i + 1]);
    const c = alphabet.indexOf(data[i + 2]), d = alphabet.indexOf(data[i + 3]);
    const bits = (a << 18) | (b << 12) | (Math.max(c, 0) << 6) | Math.max(d, 0);
    const n = Math.min(3, data.length - i - 1);
    for (let j = 0; j < n; j++) escaped += '%' + ((bits >>> (16 - 8 * j)) & 255).toString(16).padStart(2, '0');
  }
  try { return decodeURIComponent(escaped); }
  catch { return undefined; }
}
