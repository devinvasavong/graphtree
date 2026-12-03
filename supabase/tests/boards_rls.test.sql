begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ insert into public.boards (data) values ('{"text":"A"}') $$, 'A creates a board');
select throws_ok($$ insert into public.boards (data) values ('{"text":"again"}') $$, '23505', null, 'one board each');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is_empty($$ select * from public.boards $$, 'B cannot read A''s board');
select is_empty($$ update public.boards set data = '{"text":"stolen"}' returning id $$, 'B cannot change it');
select is_empty($$ delete from public.boards returning id $$, 'B cannot delete it');
select throws_ok($$ insert into public.boards (owner_id, data) values ('00000000-0000-0000-0000-00000000000a', '{}') $$,
  '42501', null, 'B cannot create a board for A');
select lives_ok($$ insert into public.boards (data) values ('{"text":"B"}') $$, 'B creates their own');
select throws_ok($$ update public.boards set owner_id = '00000000-0000-0000-0000-00000000000a' $$,
  '42501', null, 'B cannot hand a board to someone else');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select results_eq($$ select data->>'text' from public.boards $$, $$ values ('A') $$, 'A still sees only their own, unchanged');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$ select * from public.boards $$, '42501', null, 'signed-out visitors cannot read');
select throws_ok($$ insert into public.boards (data) values ('{}') $$, '42501', null, 'signed-out visitors cannot write');

select * from finish();
rollback;
