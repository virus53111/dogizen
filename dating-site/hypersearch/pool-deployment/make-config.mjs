// Generate a local Miningcore CPAY configuration from the official upstream config.
// Run on your own Linux pool host. Never commit generated config or secrets.
// Usage: node make-config.mjs /path/to/upstream/config.json /path/to/private-config.json
import { readFileSync, writeFileSync } from 'node:fs';
const [src,dest]=process.argv.slice(2);
if(!src||!dest||src===dest)throw Error('Provide separate source and private output paths');
const required=(key)=>{const v=process.env[key];if(!v)throw Error('Missing '+key);return v};
const wallet=(key)=>{const v=required(key);if(!/^cryptix:[a-z0-9]{40,100}$/.test(v))throw Error('Invalid public CPAY address format: '+key);return v};
const poolWallet=wallet('CPAY_POOL_WALLET'),feeWallet=wallet('CPAY_FEE_WALLET');
if(poolWallet===feeWallet)throw Error('Use separate pool and fee addresses');
const config=JSON.parse(readFileSync(src,'utf8').replace(/^\uFEFF/,''));
const pool=config.pools.find(p=>p.coin==='cryptix-network'&&p.paymentProcessing?.payoutScheme==='PPLNS');
if(!pool)throw Error('No matching CPAY PPLNS upstream template');
config.pools=[pool];pool.id='hypersearch-cpay';pool.address=poolWallet;
pool.rewardRecipients=[{type:'op',address:feeWallet,percentage:2}];
// Keep node and wallet RPC local, API private. Never expose RPC or the wallet daemon.
for(const d of pool.daemons)d.host='127.0.0.1';
config.persistence.postgres.host='127.0.0.1';
config.persistence.postgres.password=required('POOL_DB_PASSWORD');
pool.paymentProcessing.walletPassword=required('CPAY_WALLET_PASSWORD');
config.api.listenAddress='127.0.0.1';
config.api.rateLimiting={disabled:false,rules:[{Endpoint:'*',Period:'1s',Limit:5}],ipWhitelist:[]};
config.logging.level='info';
// Explicitly start in validation mode. Do not serve miners or accept payouts before tests.
pool.enabled=false;
pool.paymentProcessing.enabled=false;config.paymentProcessing.enabled=false;
for(const p of Object.values(pool.ports))p.listenAddress='127.0.0.1';
writeFileSync(dest,JSON.stringify(config,null,2)+'\n',{mode:0o600,flag:'wx'});
console.log('Private disabled configuration generated. Verify network, wallet control, schema, shares and reward accounting before enabling.');
