import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
const INPUT=process.env.MAKEFUN_INPUT_DIR??'/input',OUTPUT=process.env.MAKEFUN_OUTPUT_DIR??'/output';
initTables();
for(const id of readdirSync(INPUT).sort()){
 const cube=Cube.fromFacelets(readFileSync(join(INPUT,id,'cube.txt'),'utf8').trim());
 if(!cube)throw new Error(`${id}: invalid cube`);
 const result=solve(cube,{maxLength:22,nodes:6000000});
 const moves=result.moves??solve(cube,{maxLength:22,first:true}).moves;
 if(!moves)throw new Error(`${id}: no solution`);
 const dir=join(OUTPUT,id);mkdirSync(dir,{recursive:true});
 writeFileSync(join(dir,'solution.txt'),moves.map(moveName).join(' ')+'\n');
}
