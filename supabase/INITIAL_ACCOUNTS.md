# Dua akun awal SISPENSI

Akun dibuat manual melalui Supabase Dashboard > Authentication > Users (Invite user / Create user):

1. Satu akun untuk Admin.
2. Satu akun untuk Sensei.

Gunakan dua email organisasi yang berbeda dan password kuat. Jangan menaruh password dalam source code, file SQL, atau chat. Setelah akun dibuat, salin UUID masing-masing user lalu tetapkan role melalui SQL Editor:

```sql
update public.profiles
set role = 'admin', nama = 'Admin LPK'
where id = '<UUID_ADMIN>';

update public.profiles
set role = 'sensei', nama = 'Sensei LPK'
where id = '<UUID_SENSEI>';
```

Periksa hasilnya:

```sql
select id, nama, role from public.profiles order by created_at;
```

Role hanya dapat ditetapkan oleh operator tepercaya di Dashboard/SQL Editor. Tidak ada pendaftaran mandiri dan tidak ada akun/password default yang ditanam di aplikasi.
