import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
const db=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+file,'utf8'));
function prepare(query){
 let args=[];
 const stmt=db.prepare(query);
 return {
  bind(...values){args=values.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v);return this},
  first(column){const row=stmt.get(...args);return column?row?.[column]:row},
  run(){return stmt.columns().length?{results:stmt.all(...args)}:{meta:stmt.run(...args)}}
 }
}
export const DB={prepare,batch(jobs){
 db.exec('BEGIN');
 try{const ret=jobs.map(j=>j.run());db.exec('COMMIT');return ret}
 catch(e){db.exec('ROLLBACK');throw e}
}};
