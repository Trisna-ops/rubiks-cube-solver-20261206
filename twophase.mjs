// make.fun's two-phase solver for rubiks-cube-solver-01: Herbert Kociemba's algorithm as cubejs 1.3.2 implements it
// (src/solve.coffee: its coordinates, move tables, pruning tables and move restrictions; MIT, "Copyright (c)
// 2013-2017 Petri Lehtinen <petri@digip.org>", "Copyright (c) 2018 Ludovic Fernandez"), ported to an ES module on
// typed arrays, with one change of driver: solve() keeps searching after its first solution for shorter ones, as
// Kociemba's own Cube Explorer does, until a node budget is spent. Deterministic: it counts nodes, never the clock.
//
//   initTables()                                     builds the tables once (about a second)
//   solve(cube, {maxLength, nodes, first})           {moves, nodes}: the shortest solution it found within maxLength
//                                                    moves and `nodes` search nodes; with `first`, the first one

import { BASIC, Cube } from './cube.mjs';

// ---------------------------------------------------------------- coordinates (cubejs's Include)

const Cnk = (n, k) => {
  if (n < k) return 0;
  if (k > n / 2) k = n - k;
  let s = 1;
  for (let i = n, j = 1; i !== n - k; i--, j++) {
    s *= i;
    s /= j;
  }
  return s;
};
const factorial = (n) => {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};
const rotateLeft = (a, l, r) => {
  const t = a[l];
  for (let i = l; i < r; i++) a[i] = a[i + 1];
  a[r] = t;
};
const rotateRight = (a, l, r) => {
  const t = a[r];
  for (let i = r; i > l; i--) a[i] = a[i - 1];
  a[l] = t;
};

/** cubejs's permutationIndex: {get(cube), set(cube, index)} for cubies. */
function permutationIndex(corners, start, end, fromEnd = false) {
  const maxOur = end - start, maxB = factorial(maxOur + 1), maxAll = corners ? 7 : 11;
  const name = corners ? 'cp' : 'ep', our = new Array(maxOur + 1).fill(0);
  return {
    set(cube, index) {
      for (let i = 0; i <= maxOur; i++) our[i] = i + start;
      let b = index % maxB, a = (index / maxB) | 0, perm = cube[name];
      for (let i = 0; i <= maxAll; i++) perm[i] = -1;
      for (let j = 1; j <= maxOur; j++) { let k = b % (j + 1); b = (b / (j + 1)) | 0; while (k-- > 0) rotateRight(our, 0, j); }
      let x = maxOur;
      if (fromEnd) for (let j = 0; j <= maxAll; j++) { const c = Cnk(maxAll - j, x + 1); if (a - c >= 0) { perm[j] = our[maxOur - x]; a -= c; x--; } }
      else for (let j = maxAll; j >= 0; j--) { const c = Cnk(j, x + 1); if (a - c >= 0) { perm[j] = our[x]; a -= c; x--; } }
      return cube;
    },
    get(cube) {
      const perm = cube[name]; for (let i = 0; i <= maxOur; i++) our[i] = -1;
      let a = 0, b = 0, x = 0;
      if (fromEnd) for (let j = maxAll; j >= 0; j--) if (start <= perm[j] && perm[j] <= end) { a += Cnk(maxAll - j, x + 1); our[maxOur - x] = perm[j]; x++; }
      else for (let j = 0; j <= maxAll; j++) if (start <= perm[j] && perm[j] <= end) { a += Cnk(j, x + 1); our[x] = perm[j]; x++; }
      for (let j = maxOur; j >= 0; j--) { let k = 0; while (our[j] !== start + j) { rotateLeft(our, 0, j); k++; } b = (j + 1) * b + k; }
      return a * maxB + b;
    },
  };
}

const COORD = {
  twist: { set(c, twist) { let parity = 0; for (let i = 6; i >= 0; i--) { const ori = twist % 3; twist = (twist / 3) | 0; c.co[i] = ori; parity += ori; } c.co[7] = (3 - (parity % 3)) % 3; return c; }, get(c) { let v = 0; for (let i = 0; i <= 6; i++) v = 3 * v + c.co[i]; return v; } },
  flip: { set(c, flip) { let parity = 0; for (let i = 10; i >= 0; i--) { const ori = flip % 2; flip = (flip / 2) | 0; c.eo[i] = ori; parity += ori; } c.eo[11] = (2 - (parity % 2)) % 2; return c; }, get(c) { let v = 0; for (let i = 0; i <= 10; i++) v = 2 * v + c.eo[i]; return v; } },
  URFtoDLF: permutationIndex(true, 0, 5), URtoUL: permutationIndex(false, 0, 2), UBtoDF: permutationIndex(false, 3, 5), URtoDF: permutationIndex(false, 0, 5), FRtoBR: permutationIndex(false, 8, 11, true),
};
const cornerParity = c => { let s = 0; for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (c.cp[j] > c.cp[i]) s++; return s % 2; };
const N_TWIST=2187, N_FLIP=2048, N_FRtoBR=11880, N_SLICE1=495, N_SLICE2=24, N_URFtoDLF=20160, N_URtoDF=20160, N_URtoUL=1320, N_UBtoDF=1320, N_PARITY=2;
const PARITY_MOVE=[[1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1],[0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0]];
const MOVES2=[0,1,2,4,7,9,10,11,13,16], IN_MOVES2=new Uint8Array(18); for(const m of MOVES2) IN_MOVES2[m]=1;
const NEXT1=Array.from({length:7},(_,last)=>{const out=[];for(let face=0;face<6;face++)if(last===6||(face!==last&&face!==last-3))for(let p=0;p<3;p++)out.push(face*3+p);return Int8Array.from(out)});
const NEXT2=Array.from({length:7},(_,last)=>Int8Array.from(MOVES2.filter(m=>last===6||(((m/3)|0)!==last&&((m/3)|0)!==last-3))));
const T={};
function moveTable(corners,coord,size){const table=new Int32Array(size*18),cube=new Cube(),apply=corners?'cornerMultiply':'edgeMultiply';for(let i=0;i<size;i++){COORD[coord].set(cube,i);for(let j=0;j<6;j++){for(let k=0;k<3;k++){cube[apply](BASIC[j]);table[i*18+j*3+k]=COORD[coord].get(cube)}cube[apply](BASIC[j])}}return table}
function pruningTable(size,moves,next){const table=new Uint8Array(size).fill(255);table[0]=0;let done=1;for(let depth=0;done<size;depth++)for(let i=0;i<size;i++)if(table[i]===depth)for(const m of moves){const j=next(i,m);if(table[j]===255){table[j]=depth+1;done++}}return table}
export function initTables(){if(T.ready)return;T.twist=moveTable(true,'twist',N_TWIST);T.flip=moveTable(false,'flip',N_FLIP);T.FRtoBR=moveTable(false,'FRtoBR',N_FRtoBR);T.URFtoDLF=moveTable(true,'URFtoDLF',N_URFtoDLF);T.URtoDF=moveTable(false,'URtoDF',N_URtoDF);T.URtoUL=moveTable(false,'URtoUL',N_URtoUL);T.UBtoDF=moveTable(false,'UBtoDF',N_UBtoDF);T.merge=new Int32Array(336*336);const a=new Cube(),b=new Cube();for(let x=0;x<336;x++)for(let y=0;y<336;y++){COORD.URtoUL.set(a,x);COORD.UBtoDF.set(b,y);let v=0;for(let i=0;i<8;i++)if(a.ep[i]!==-1){if(b.ep[i]!==-1){v=-1;break}b.ep[i]=a.ep[i]}T.merge[x*336+y]=v===-1?-1:COORD.URtoDF.get(b)}const all=Array.from({length:18},(_,m)=>m);T.sliceTwist=pruningTable(N_SLICE1*N_TWIST,all,(i,m)=>{const s=i%N_SLICE1,t=(i/N_SLICE1)|0;return T.twist[t*18+m]*N_SLICE1+((T.FRtoBR[s*24*18+m]/24)|0)});T.sliceFlip=pruningTable(N_SLICE1*N_FLIP,all,(i,m)=>{const s=i%N_SLICE1,f=(i/N_SLICE1)|0;return T.flip[f*18+m]*N_SLICE1+((T.FRtoBR[s*24*18+m]/24)|0)});T.sliceURFtoDLFParity=pruningTable(N_SLICE2*N_URFtoDLF*N_PARITY,MOVES2,(i,m)=>{const p=i%2,s=((i/2)|0)%N_SLICE2,c=((i/2/N_SLICE2)|0);return(T.URFtoDLF[c*18+m]*N_SLICE2+T.FRtoBR[s*18+m])*2+PARITY_MOVE[p][m]});T.sliceURtoDFParity=pruningTable(N_SLICE2*N_URtoDF*N_PARITY,MOVES2,(i,m)=>{const p=i%2,s=((i/2)|0)%N_SLICE2,c=((i/2/N_SLICE2)|0);return(T.URtoDF[c*18+m]*N_SLICE2+T.FRtoBR[s*18+m])*2+PARITY_MOVE[p][m]});T.ready=true}
/** First, or shortest within budget, two-phase solution. */
export function solve(cube,{maxLength=22,nodes=Infinity,first=false}={}){initTables();const flip0=COORD.flip.get(cube),twist0=COORD.twist.get(cube),fr0=COORD.FRtoBR.get(cube),slice0=(fr0/24)|0,parity0=cornerParity(cube),c0=COORD.URFtoDLF.get(cube),u0=COORD.URtoUL.get(cube),b0=COORD.UBtoDF.get(cube);const path=new Int8Array(64);let best=null,bestLen=maxLength+1,spent=0,stop=false;const dist1=(f,t,s)=>Math.max(T.sliceFlip[N_SLICE1*f+s],T.sliceTwist[N_SLICE1*t+s]);const dist2=(u,c,f,p)=>Math.max(T.sliceURtoDFParity[(N_SLICE2*u+f)*2+p],T.sliceURFtoDLFParity[(N_SLICE2*c+f)*2+p]);
function phase2(depth,togo,u,c,f,p,last){if(++spent>nodes){stop=true;return false}if(togo===0)return dist2(u,c,f,p)===0;if(dist2(u,c,f,p)>togo)return false;for(const m of NEXT2[last]){path[depth]=m;if(phase2(depth+1,togo-1,T.URtoDF[u*18+m],T.URFtoDLF[c*18+m],T.FRtoBR[f*18+m],PARITY_MOVE[p][m],(m/3)|0))return true;if(stop)return false}return false}
function startPhase2(d1){let c=c0,f=fr0,p=parity0,u=u0,b=b0;for(let i=0;i<d1;i++){const m=path[i];c=T.URFtoDLF[c*18+m];f=T.FRtoBR[f*18+m];p=PARITY_MOVE[p][m];u=T.URtoUL[u*18+m];b=T.UBtoDF[b*18+m]}const ud=T.merge[u*336+b],last=d1===0?6:(path[d1-1]/3)|0,dmin=dist2(ud,c,f,p);for(let d2=dmin;d1+d2<bestLen;d2++)if(phase2(d1,d2,ud,c,f,p,last)){best=Array.from(path.subarray(0,d1+d2));bestLen=d1+d2;if(first)stop=true;return} }
function phase1(depth,togo,flip,twist,slice,last){if(++spent>nodes){stop=true;return}if(togo===0){if(dist1(flip,twist,slice)===0&&(depth===0||!IN_MOVES2[path[depth-1]]))startPhase2(depth);return}if(dist1(flip,twist,slice)>togo)return;for(const m of NEXT1[last]){path[depth]=m;phase1(depth+1,togo-1,T.flip[flip*18+m],T.twist[twist*18+m],(T.FRtoBR[slice*24*18+m]/24)|0,(m/3)|0);if(stop)return}}
for(let d1=0;d1<bestLen&&!stop;d1++)phase1(0,d1,flip0,twist0,slice0,6);return{moves:best,nodes:Math.min(spent,nodes)}}
