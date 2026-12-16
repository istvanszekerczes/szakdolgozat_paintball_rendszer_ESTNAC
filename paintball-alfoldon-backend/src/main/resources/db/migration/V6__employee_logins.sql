-- Dashboard belépések a dolgozóknak, az adminok mellett. Egy dolgozói belépés pontosan egy dolgozóhoz tartozik,
-- egy admin belépés egyikhez sem. Egy új belépés egyszeri jelszót kap, amit először le kell cserélni.

alter table admin_user add column role varchar(20) not null default 'ADMIN';
alter table admin_user add column employee_id bigint;
alter table admin_user add column must_change_password boolean not null default false;

alter table admin_user add constraint admin_user_role_valid check (role in ('ADMIN', 'EMPLOYEE'));
alter table admin_user add constraint admin_user_employee_fk
    foreign key (employee_id) references employee (id) on delete cascade;
alter table admin_user add constraint admin_user_employee_unique unique (employee_id);
alter table admin_user add constraint admin_user_employee_role
    check ((role = 'EMPLOYEE' and employee_id is not null) or (role = 'ADMIN' and employee_id is null));
