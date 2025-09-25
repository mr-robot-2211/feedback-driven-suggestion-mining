# Review Processor Frontend

A modern Next.js frontend application for AI-powered review processing and suggestion extraction.

## Features

- **Upload Page**: Upload CSV files containing reviews and process them with AI
- **Review Table**: View, manage, and provide feedback on all reviews
- **Clusters Page**: Explore grouped suggestions and insights
- **Responsive Design**: Built with Tailwind CSS for mobile-first design
- **Type Safety**: Full TypeScript support with proper type definitions

## Tech Stack

- **Next.js 15.5.2** - React framework with App Router
- **TypeScript** - Type-safe JavaScript
- **Tailwind CSS 4** - Utility-first CSS framework
- **React Hook Form** - Form handling with validation
- **Axios** - HTTP client for API calls
- **Zod** - Schema validation

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn
- Backend API running on `http://localhost:8000`

### Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set up environment variables:
   Create a `.env.local` file in the root directory:
   ```env
   NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
frontend/
├── app/                    # Next.js App Router pages
│   ├── upload/            # Upload page
│   ├── reviews/           # Reviews table page
│   ├── clusters/          # Clusters page
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Home page
├── components/            # Reusable components
│   └── Navigation.tsx     # Main navigation
├── lib/                   # Utility libraries
│   ├── api.ts            # API service layer
│   ├── config.ts         # Configuration
│   └── types.ts          # TypeScript type definitions
└── README.md
```

## API Integration

The frontend communicates with the Django REST API through the following endpoints:

- `POST /api/reviews/upload/` - Upload CSV files
- `POST /api/reviews/process/` - Process reviews with AI
- `GET /api/reviews/` - Fetch all reviews
- `POST /api/reviews/feedback/` - Submit feedback
- `POST /api/reviews/update-prompts/` - Update prompts
- `GET /api/prompts/` - Fetch prompts

## Pages Overview

### Home Page (`/`)
- Landing page with feature overview
- Quick action buttons to navigate to different sections
- Responsive design with hero section and feature cards

### Upload Page (`/upload`)
- CSV file upload with drag-and-drop support
- File validation and preview
- One-click processing with AI
- Real-time status updates and error handling

### Reviews Page (`/reviews`)
- Comprehensive table view of all reviews
- Inline feedback submission with radio buttons
- Comment boxes for negative feedback
- Status indicators and cluster information
- Real-time updates and refresh functionality

### Clusters Page (`/clusters`)
- Grouped view of suggestions by cluster
- Expandable cards showing related reviews
- Summary statistics and insights
- Visual organization of similar suggestions

## Key Features

### Form Handling
- React Hook Form for efficient form management
- Zod schema validation for type safety
- Real-time validation feedback
- Error handling and user feedback

### API Service Layer
- Centralized API calls with Axios
- Request/response interceptors for logging
- Error handling and retry logic
- Type-safe API responses

### Responsive Design
- Mobile-first approach with Tailwind CSS
- Responsive grid layouts
- Touch-friendly interface elements
- Consistent spacing and typography

### State Management
- React hooks for local state management
- Optimistic updates for better UX
- Loading states and error handling
- Real-time data synchronization

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Code Style

- TypeScript strict mode enabled
- ESLint configuration for code quality
- Consistent naming conventions
- Component-based architecture

## Deployment

The application can be deployed to any platform that supports Next.js:

1. **Vercel** (recommended):
   ```bash
   npm run build
   # Deploy to Vercel
   ```

2. **Docker**:
   ```dockerfile
   FROM node:18-alpine
   WORKDIR /app
   COPY package*.json ./
   RUN npm install
   COPY . .
   RUN npm run build
   CMD ["npm", "start"]
   ```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_BACKEND_URL` | Backend API URL | `http://localhost:8000` |

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.