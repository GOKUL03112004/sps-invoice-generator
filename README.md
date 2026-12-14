# S P S ENTERPRISES — Invoice Generator

Responsive web application built with **React + TypeScript + Tailwind CSS**, **ASP.NET Core Web API**, **Microsoft SQL Server**, **Open XML SDK**, and **QuestPDF** using `S P S ENTERPRISES Invoice 706.pdf` as the locked master invoice design.

## Features

- **Locked Master Template**: Company details, GSTIN (`33BDHPA0607G1ZB`), Tamil Nadu state, HDFC Bank details, `SPS` stamp, and `S P S ENTERPRISES Invoice 706.pdf` are permanently stored and never modified by invoice creation or edits.
- **Simple Invoice Form**: Enter only changing invoice details (Invoice No/Date, PO No/Date, DC No/Date, HSN Code, Vehicle No), customer details, and dynamic line items.
- **Automatic Calculations**: Line item `Quantity × Rate`, Subtotal, editable `SGST %` and `CGST %` (default 9% each), Round-off, Total Amount, and Indian Rupees Amount in Words.
- **Live A4 Invoice Preview**: Real-time A4 preview matching the uploaded PDF format across desktop, laptop, and mobile.
- **Actual Downloads**: Export exact-format `.pdf` (QuestPDF) and editable `.docx` (Open XML SDK).
- **Invoice History**: Search by invoice number or customer name, edit saved invoices, re-download PDF/Word, or delete.

## Running Locally

### 1. Backend (ASP.NET Core + SQL Server)
Ensure SQL Server LocalDB (`(localdb)\mssqllocaldb`) or SQL Server is running (connection string in `backend/appsettings.json`):
```powershell
cd backend
dotnet run
```
The API listens on `http://localhost:5085`.

### 2. Frontend (React + TypeScript + Tailwind)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.
