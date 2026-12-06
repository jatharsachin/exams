# SPPU Exam Management System (EMS)

[![CI](https://github.com/jatharsachin/exams/actions/workflows/ci.yml/badge.svg)](https://github.com/jatharsachin/exams/actions/workflows/ci.yml)

### High-Density "Trade-Terminal" Architecture for Senior College Examinations
**Trust:** Dnyaneshwar Gramonnati Mandal  
**College:** Hon. Balasaheb Jadhav Arts, Commerce & Science College  
**Location:** Ale, Taluka Junnar, District Pune - 412411 (Estd. 1993, NAAC Accredited)  
**Center Code:** `0234`  
**PunCode:** `CAAP014250`  
**Affiliated University:** Savitribai Phule Pune University (SPPU)

---

## ⚡ Quick Start

1. Double-click `Start_EMS.bat` or run:
   ```bash
   cd sppu-ems
   npm run dev
   ```
2. Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 🔗 SPPU Official Portals Integration

The application integrates workflows from the official university portals:

| Portal | Direct URL | College Workflow |
| :--- | :--- | :--- |
| **SPPU QPD Online** | `https://qpd.unipune.ac.in` | Encrypted university Question Paper Delivery System (QPDS) with CEO OTP tracking & high-speed duplication in strong room |
| **SPPU Internal Marks** | `https://intmarks.unipune.ac.in` | Continuous assessment (15/30 marks) and practical viva (35/50 marks) export |
| **SPPU Student Profile (SPS)** | `https://sps.unipune.ac.in` | Hall ticket list import, PRN verification, and exam form seat numbers |
| **SPPU Central Exam Section** | `https://exam.unipune.ac.in` | Official circulars, standard CBCS timetables, and CAP center dispatch orders |
| **B.J. College Official Website** | `http://www.bjcollegeale.com` | Institutional faculty, stream, and classroom profiles |

---

## 🏛️ System Modules

1. **Seating & Conduction (Live Terminal):**
   - **Anti-Collusion Bench Interleaving:** Automatically splits students into Stream A (Left position on bench) and Stream B (Right position on bench) with differing subject codes (e.g. `CS-351` side-by-side with `BC-301`).
   - **View Toggle:** Switch between **Table View** (keyboard-first data entry) and **2D Benches** (physical classroom aisle and desk matrix).
   - **Attendance & Barcode Logging:** Instant one-click toggle for `PRESENT` / `ABSENT` and inline input for 8-digit SPPU main answer sheet serial numbers.
   - **Official Print Layout:** One-click generation of the SPPU **"Junior Supervisor's Report & Seating Attendance Sheet"** with college header, sign-off blocks, and deadstock account.
   - **Central Notice Board Master Chart:** Printable porch notice board chart showing Seat Number ranges mapped to Block numbers and Halls.

2. **SPPU Data Sync (CSV/Excel Import Engine):**
   - Direct drag-and-drop file upload for university Hall Ticket CSV/Excel.
   - Auto-extracts `PRN`, `SEAT_NO`, `NAME`, `COURSE`, and `SUB_CODE`.
   - Downloadable official **SPPU Excel Template (.xlsx)**.

3. **Master Section (Single Source of Truth):**
   - **Courses:** B.A., B.Com., B.Sc., B.Sc. (Computer Science), BBA (CA) with CBCS 2019 Pattern mappings.
   - **Classrooms:** Bench count & student capacity calculator ($Benches \times 2 = Total Seats$).
   - **Subjects:** Mappings for Theory (70/28) and Practical (35/14) passing schemes with 5-digit SPPU QP Codes.

4. **Supervisor Management & Anti-Clash Roster:**
   - 1-room-per-supervisor rule enforcement.
   - Automatic reliever assignment per floor and cumulative duty tracking.

5. **Internal & Practical Exam Module:**
   - Continuous internal evaluation and practical viva marks entry.
   - Dynamic auto-summing ($Internal + Practical = Total$).
   - **"Export for SPPU Portal"** button generating `.xlsx` matching `intmarks.unipune.ac.in`.

6. **Stationery & Deadstock Register:**
   - Real-time audit tracking for 32-Page and 24-Page Main Books, Supplements, SPPU Barcode Stickers, and Black Hollow-Craft Security Stickers.

7. **SPPU QPDS Paper Delivery Register:**
   - Tracks 5-digit university QPDS paper codes (e.g. `52401`, `61201`), strong room download time, CEO password release, printing count in college strong room, and handover to Junior Supervisors.
