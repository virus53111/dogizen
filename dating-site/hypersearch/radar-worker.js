import refresh from './api/radar-refresh.js';
import {db} from './db.js';
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL required');
try {
 let status=200,body;
 await refresh({method:'POST'},{status(n){status=n;return this},json(v){body=v;return this}});
 const results=body?.results;
 if(status>=400||!Array.isArray(results)||!results.some(x=>!x.error))throw Error('Radar refresh failed');
 console.log(JSON.stringify({total:results.length,working:results.filter(x=>!x.error).length}));
 process.exit(0);
} catch(e){console.error('Radar worker failed:',e.message);process.exit(1);}
