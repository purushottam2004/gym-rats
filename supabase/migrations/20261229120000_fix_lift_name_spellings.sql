--IDEMPOTENT
-- Fix spellings in the shared Lift catalog. Renames are admin only and a
-- migration has no signed-in user, so the guard is off for this block only.
-- Rows are matched by id; sets, plans and photos stay attached.

do $$
begin
  alter table public.lifts disable trigger lifts_reject_update;

  update public.lifts as l
  set name = fix.name
  from (
    values
      ('0ab19308-555c-41ab-a130-be9becf6193a'::uuid, 'Shoulder warm-up'),
      ('81bdfdc2-9145-469a-a8bf-546f6f4cd727'::uuid, 'Shoulder: side raises'),
      ('43bc5187-dd35-4cea-ae3c-464575cb6b62'::uuid, 'Shoulder: front raise'),
      ('ef565a98-a2ab-4257-afb1-06680159d500'::uuid, 'Treadmill'),
      ('5366ea63-15ac-420d-b6ab-9c748fea1afa'::uuid, 'Biceps Dumbbell Curls'),
      ('b0e8ed6f-dddf-4cbc-91d5-398de2379d67'::uuid, 'Decline Dumbbell Press'),
      ('06bf08ed-f190-4572-ac58-abaaac53e5b2'::uuid, 'Flat Dumbbell Press'),
      ('83185e7f-8d9a-4fb4-8b6b-9165e9e5f50e'::uuid, 'Incline Dumbbell Press'),
      ('8f3c3508-adfd-45a1-9e02-e2bd645bc6d7'::uuid, 'Dumbbell Squats'),
      ('13a6d23f-7fcc-4229-b9a2-547b8e6f550b'::uuid, 'Rear Delt Fly'),
      ('aad66623-65ab-40bd-b47d-162d16625d9f'::uuid, 'Leg: bent-over hamstring stretch (weighted)')
  ) as fix(id, name)
  where l.id = fix.id
    and l.name is distinct from fix.name;

  alter table public.lifts enable trigger lifts_reject_update;
end;
$$;
