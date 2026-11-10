# 🌸 Petals & Presents Studio

> A full-stack florist and gift-shop POS with an online ordering page for customers and a password-protected dashboard for the shop owner.

**Presented by Meerab** · BS Computer Science project

![React](https://img.shields.io/badge/React-Vite-5b3f8c?logo=react&logoColor=white)
![Node](https://img.shields.io/badge/Node.js-Express-2e5e4e?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47a248?logo=mongodb&logoColor=white)
![Status](https://img.shields.io/badge/status-live-d9b86c)

## 🔗 Live Demo

- **Website:** https://vercel.com/meerab10
- **API health check:** https://petals-presents-api.onrender.com/api/health

> ⏳ The server runs on a free plan and sleeps when idle. The first visit can take up to a minute to wake it.

## 📸 Screenshots

| Intro | Choose your role |
| --- | --- |
| 

![Intro](docs/intro.jpeg)

 | 

![Owner login](docs/login.jpeg)

 |

| Customer order | Receipt |
| --- | --- |
| 

![Customer order](docs/customer.jpeg)

 | 

![Receipt](docs/receipt.jpeg)

 |

| Owner dashboard | Sales dashboard |
| --- | --- |
| 

![Dashboard](docs/dashboard.jpeg)

 | 

![Sales dashboard](docs/sales-dashboard.jpeg)

 |

| Add product | Reports |
| --- | --- |
| 

![Add product](docs/add-project.jpeg)

 | 

![Reports](docs/report.jpeg)

 |

## ✨ Features

**For customers**
- Browse live products and stock while ordering
- Custom bouquet / hamper with wrapping styles and a gift message
- Occasion orders with delivery date
- Online payment options: Cash, EasyPaisa / JazzCash (Transaction ID), and a clearly labelled demo card checkout
- Printable receipt with a gift card

**For the shop owner** (password protected)
- Dashboard: total sales, upcoming orders, low-stock alerts
- Walk-in sales with cart, discount and automatic stock update
- Orders board: Pending → Preparing → Ready → Delivered, with payment status and a Mark Paid button
- Cancel an order and the stock goes back automatically
- Flower freshness tracking with shelf-life warnings
- Product management (add, edit, delete) with search and category filter
- Sales history and CSV export
- Reports with charts

## 🔐 Security Design

- Prices are always read from the database on the server, never trusted from the browser
- Customers cannot set discounts or wrapping prices
- Owner pages use JWT login; the password and secret live only in environment variables
- Stock is reduced with atomic database updates, so two orders cannot oversell the same item
- Card details are never sent or stored (the card option is a demo only)
- CORS is restricted to the frontend link

## 🧰 Tech Stack

| Part | Technology |
| --- | --- |
| Frontend | React, Vite, Axios, plain CSS (Lavender & Cream theme) |
| Backend | Node.js, Express, JSON Web Tokens |
| Database | MongoDB Atlas with Mongoose |
| Hosting | Vercel (frontend), Render (backend) |

## 📁 Project Structure

```
Petals-Presents/
├── client/            React app (Vite)
│   └── src/
│       ├── App.jsx
│       └── App.css
├── server/            Express API
│   ├── index.js
│   ├── models/        Product.js, Sale.js
│   ├── routes/        productRoutes.js, saleRoutes.js, authRoutes.js
│   └── middleware/    auth.js
└── docs/              screenshots
```

## 🚀 Run It On Your Computer

You need Node.js and a free MongoDB Atlas cluster (or a local MongoDB).

**1. Get the code**
```bash
git clone https://github.com/YOUR-USERNAME/petals-presents-studio.git
cd petals-presents-studio
```

**2. Start the server**
```bash
cd server
npm install
```
Copy `.env.example` to `.env` and fill in your own values, then:
```bash
npm run dev
```
You should see `Server running on port 5000` and `MongoDB connected`.

**3. Start the client** (in a second terminal)
```bash
cd client
npm install
npm run dev
```
Open http://localhost:5173

## ⚙️ Environment Variables

**Server** (`server/.env`, see `server/.env.example`)

| Name | What it is |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `PORT` | Server port, 5000 locally |
| `OWNER_PASSWORD` | Password for the owner view |
| `JWT_SECRET` | Long random text used to sign login tokens |
| `FRONTEND_URL` | Allowed website link (set on the hosted server) |

**Client** (`client/.env`, see `client/.env.example`)

| Name | What it is |
| --- | --- |
| `VITE_API_URL` | Address of the API, ending in `/api` |

Real `.env` files are never committed to Git.

## ☁️ Deployment

- **Database:** MongoDB Atlas, network access opened for the hosted server
- **Backend:** Render web service, root directory `server`, start command `npm start`
- **Frontend:** Vercel, root directory `client`, build `npm run build`, output `dist`
- Every `git push` to the main branch redeploys both automatically

## 🗺️ Ideas For Later

- Order tracking by receipt number
- Product photos
- Urdu / English toggle
- PDF invoices
- Customer records and loyalty discount

## 👩‍💻 Author

**Meerab**, BS Computer Science student.
Built step by step as a university project.

## 📄 License

MIT, see [LICENSE](LICENSE).
