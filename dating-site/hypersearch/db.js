import pg from 'pg';
const pool=process.env.DATABASE_URL?new pg.Pool({connectionString:process.env.DATABASE_URL,max:5}):null;
export const db={query(...args){if(!pool)throw new Error('Database not configured');return pool.query(...args);}};
