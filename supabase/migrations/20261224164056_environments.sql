-- One database, two separate areas. Each Railway environment signs in with its own role,
-- owns only its own schema and cannot read the other one. The backend creates its tables from backend/schema.sql.
-- Passwords are set outside git.
create role nagaria_dev login noinherit connection limit 12;
create role nagaria_prod login noinherit connection limit 12;
grant nagaria_dev, nagaria_prod to postgres;
create schema dev authorization nagaria_dev;
create schema prod authorization nagaria_prod;
revoke all on schema dev, prod from public;
alter role nagaria_dev set search_path = dev;
alter role nagaria_prod set search_path = prod;
