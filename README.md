# AI Agentic Review Processing System

A complete AI-powered system that extracts actionable suggestions from customer reviews, clusters them, and continuously learns from human feedback to improve its performance.

## 🚀 Features

- **CSV Upload & Processing**: Upload review data and extract suggestions using AI
- **Intelligent Clustering**: Group similar suggestions for better analysis
- **Manual Feedback System**: Provide accuracy and improvement feedback
- **Continuous Learning**: AI improves its prompts based on feedback
- **Real-time Dashboard**: Monitor system performance and learning progress
- **Modern UI**: Built with Next.js 15 and Tailwind CSS

## 🏗️ Architecture

### Backend (Django REST API)
- **Models**: Review, Prompt, FeedbackSession
- **AI Integration**: Google Gemini 2.5 Flash
- **Database**: SQLite with Django ORM
- **API Endpoints**: RESTful API for all operations

### Frontend (Next.js 15)
- **Pages**: Dashboard, Upload, Reviews, Feedback, Clusters
- **Components**: Reusable React components
- **State Management**: React hooks with real-time updates
- **Type Safety**: Full TypeScript support

## 📋 Prerequisites

- Python 3.8+
- Node.js 18+
- Google Gemini API Key

## 🛠️ Installation

### Backend Setup

1. **Navigate to backend directory:**
   ```bash
   cd backend_agent
   ```

2. **Create virtual environment:**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables:**
   Create a `.env` file in `backend_agent/`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   DEBUG=True
   SECRET_KEY=your_secret_key_here
   ```

5. **Run migrations:**
   ```bash
   python manage.py migrate
   ```

6. **Start the server:**
   ```bash
   python manage.py runserver
   ```

### Frontend Setup

1. **Navigate to frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up environment variables:**
   Create a `.env.local` file in `frontend/`:
   ```env
   NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```

## 🎯 Usage

### 1. Upload Reviews
- Go to `/upload`
- Upload a CSV file with review text
- Click "Process Reviews with AI"

### 2. Provide Feedback
- Go to `/feedback`
- Review extracted suggestions
- Mark accuracy (✅/❌) and improvement needs (🔧)
- Add comments for better learning

### 3. View Results
- Go to `/clusters` to see grouped suggestions
- Go to `/dashboard` for system metrics
- Go to `/reviews` for detailed review table

## 📊 Workflow

1. **Data Upload** → CSV file with review text
2. **AI Processing** → Extract suggestions using Gemini
3. **Clustering** → Group similar suggestions
4. **Human Feedback** → Rate accuracy and suggest improvements
5. **Learning Loop** → AI improves prompts based on feedback
6. **Reprocessing** → All reviews reprocessed with improved prompts

## 🔧 API Endpoints

### Reviews
- `POST /api/reviews/upload/` - Upload CSV file
- `POST /api/reviews/process/` - Process reviews with AI
- `GET /api/reviews/` - Get all reviews
- `POST /api/reviews/feedback/` - Submit accuracy feedback
- `POST /api/reviews/improvement-feedback/` - Submit improvement feedback

### Prompts
- `GET /api/prompts/` - Get all prompts
- `POST /api/reviews/improve/` - Improve prompts based on feedback

### Dashboard
- `GET /api/dashboard/` - Get dashboard data
- `GET /api/sessions/` - Get feedback sessions

## 📁 Project Structure

```
├── backend_agent/
│   ├── reviews/
│   │   ├── models.py          # Database models
│   │   ├── views.py           # API endpoints
│   │   ├── serializers.py     # Data serialization
│   │   ├── gemini_service.py  # AI integration
│   │   └── admin.py           # Django admin
│   └── backend_agent/
│       ├── settings.py        # Django settings
│       └── urls.py           # URL configuration
├── frontend/
│   ├── app/                   # Next.js pages
│   │   ├── upload/           # Upload page
│   │   ├── feedback/         # Feedback page
│   │   ├── clusters/         # Clusters page
│   │   └── dashboard/        # Dashboard page
│   ├── components/           # React components
│   └── lib/                  # Utilities and types
└── sample_reviews_30.csv     # Sample data
```

## 🧪 Testing

### Sample Data
The project includes `sample_reviews_30.csv` with 30 diverse review texts for testing.

### Test Workflow
1. Upload the sample CSV
2. Process reviews to extract suggestions
3. Provide feedback on 3+ reviews
4. Watch the AI learn and improve
5. View clustered results

## 🔑 Key Features

### AI Learning
- **Prompt Improvement**: AI analyzes feedback and improves extraction prompts
- **Pattern Recognition**: Identifies common issues and improvements
- **Version Control**: Tracks prompt versions and performance

### User Experience
- **Real-time Updates**: Immediate feedback and status updates
- **Progress Tracking**: Visual learning progress indicators
- **Responsive Design**: Works on all device sizes

### Data Management
- **Clustering**: Groups similar suggestions automatically
- **Feedback Tracking**: Comprehensive feedback collection
- **Performance Metrics**: Detailed analytics and reporting

## 🚀 Deployment

### Backend
- Deploy Django app to any Python hosting service
- Set up PostgreSQL for production
- Configure environment variables

### Frontend
- Deploy Next.js app to Vercel, Netlify, or similar
- Update API URLs for production
- Configure build settings

## 📝 License

This project is licensed under the MIT License.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📞 Support

For issues and questions, please create an issue in the repository.
