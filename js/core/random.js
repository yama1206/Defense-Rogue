// ---- 乱数（シード共有型）----
let seed=1;
function hashStr(s){let h=2166136261>>>0;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0;}return h||1;}
function reseed(code){seed=code?hashStr(code):((Math.random()*4294967296)>>>0)||1;}
function rnd(){seed^=seed<<13;seed>>>=0;seed^=seed>>>17;seed^=seed<<5;seed>>>=0;return seed/4294967296;}

