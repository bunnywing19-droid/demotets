# ARCADE ZONE — ระบบลงชื่อเข้าใช้และมินิเกม

เว็บแอปพลิเคชัน React + TypeScript + Vite + Tailwind CSS พร้อมระบบลงชื่อเข้าใช้ สมัครสมาชิก จัดการบัญชีผู้ใช้ และมินิเกม (เชื่อมต่อ Firebase Firestore สำหรับซิงค์ข้อมูลโปรไฟล์และแต้ม)

## การเปิดใช้งานบน GitHub Pages (รันออนไลน์ผ่าน GitHub)

โปรเจกต์นี้ตั้งค่า Vite (`base: './'`) และ GitHub Actions workflow (`.github/workflows/deploy.yml`) ไว้เรียบร้อยแล้ว

1. อัปโหลดไฟล์ทั้งหมดขึ้น GitHub repository (สาขา `main` หรือ `master`)
2. เข้าไปที่เมนู **Settings → Pages** ใน repository ของคุณ
3. ในหัวข้อ **Build and deployment → Source** ให้เลือก **GitHub Actions**
4. GitHub จะทำการรัน `npm install`, `npm run lint`, `npm run build` และอัปโหลดหน้าเว็บให้โดยอัตโนมัติ (เข้าดูได้ผ่านลิงก์ `https://<username>.github.io/<repo-name>/`)

## การรันบนเครื่อง (Local Development)

ต้องติดตั้ง **Node.js 18 ขึ้นไป** (แนะนำ Node.js 20)

```bash
npm install
npm run dev
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000`

### คำสั่งอื่นๆ

```bash
npm run lint     # ตรวจสอบ TypeScript
npm run build    # สร้างไฟล์สำหรับใช้งานจริงในโฟลเดอร์ dist/
npm run preview  # ทดลองเปิดไฟล์ที่ build แล้ว
```
