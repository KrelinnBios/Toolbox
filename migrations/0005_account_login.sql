ALTER TABLE users RENAME COLUMN email TO account;
ALTER TABLE users ADD COLUMN receipt_email TEXT;

UPDATE users SET receipt_email = account WHERE instr(account, '@') > 0;
