# PropList Backend

A simple API for the PropList Real Estate application, using Node.js, Express, and JSON file storage.

## Folder Structure
```
proplist-backend/
├── data/
│   ├── users.json
│   └── properties.json
├── routes/
│   ├── authRoutes.js
│   └── propertyRoutes.js
├── middleware/
│   └── authMiddleware.js
├── utils/
│   └── fileHandler.js
├── server.js
├── package.json
└── .env
```

## Setup Instructions

1. Install Dependencies:
   ```bash
   npm install
   ```

2. Start the development server (runs on Port `5001`):
   ```bash
   npm run dev
   ```

## APIs
### Authentication
- `POST /signup` - Register a new user (`name`, `email`, `password`)
- `POST /login` - Login to receive a JWT (`email`, `password`)

### Properties
- `GET /properties` - List all properties
- `GET /my-properties` - List user's properties (Requires Bearer Token)
- `POST /properties` - Add a property (Requires Bearer Token)
