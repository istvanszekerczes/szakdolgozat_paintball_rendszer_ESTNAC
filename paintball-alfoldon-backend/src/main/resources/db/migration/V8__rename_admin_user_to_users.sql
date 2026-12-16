-- A táblában az adminok és a dolgozók belépései is vannak (V6 óta), ezért az admin_user név félrevezető.
-- A "user" foglalt szó a PostgreSQL-ben, ezért lett "users".

alter table admin_user rename to users;

alter table users rename constraint admin_user_role_valid to users_role_valid;
alter table users rename constraint admin_user_employee_fk to users_employee_fk;
alter table users rename constraint admin_user_employee_unique to users_employee_unique;
alter table users rename constraint admin_user_employee_role to users_employee_role;
