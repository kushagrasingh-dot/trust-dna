-- Records expirations even when nobody has the app open.
create extension if not exists pg_cron;
select cron.schedule('trust-dna-expire', '* * * * *', 'select private.expire_stale()');
