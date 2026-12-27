# Script.Hub

## ติดตั้ง
1. สร้างโปรเจกต์ที่ supabase.com
2. SQL Editor: วาง `supabase/schema.sql` แล้วกด Run
3. Authentication > Users > Add user (ใส่อีเมล/รหัสผ่านของคุณ และเลือก Auto Confirm)
4. ปิดการสมัครสมาชิกใหม่ (Allow new users to sign up) ในตั้งค่า Authentication
5. SQL Editor: รันคำสั่งนี้ (เปลี่ยนอีเมล)
   `insert into public.owners select id from auth.users where email = 'you@example.com';`
6. แก้ `config.js` ใส่ Project URL และ anon key
7. GitHub: สร้าง repo แล้วอัปโหลดไฟล์ทั้งหมด (ให้ index.html อยู่ชั้นนอกสุด)
8. Settings > Pages > Deploy from a branch > main > /(root)

หน้าเจ้าของ: เติม `#owner` ท้าย URL

## หมายเหตุ
- Timer Verification อยู่ฝั่งเบราว์เซอร์ ข้ามได้ และสคริปต์ทุกตัวในคลังเป็นข้อมูลสาธารณะ
- สิทธิ์ Upload/Edit/Delete ตรวจที่ Supabase ด้วย RLS

## เช็กลิสต์หลังติดตั้ง
ยืนยันตัวตน 2 ขั้น, Upload, ค้นหา, View, Get, Copy, Download 3 แบบ, Edit, Delete, Sign out
