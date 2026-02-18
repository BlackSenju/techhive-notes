# Setup Instructions for CourseCompass Study Hub

These instructions guide you through installing dependencies, running the backend API, and serving the frontend for the CourseCompass Study Hub. The project is designed for local use—no cloud services are required—so you maintain full control over your data.

## Prerequisites

- **Python 3.10+** installed on your machine. You can download it from [python.org](https://www.python.org/downloads/).
- Optionally, **`pip`** for installing Python packages. This typically comes with Python.

## Backend Setup

1. **Navigate to the backend directory**: In your terminal, run:

   ```bash
   cd path/to/coursecompass/backend
   ```

2. **Create a virtual environment (recommended)**:

   ```bash
   python3 -m venv venv
   source venv/bin/activate  # On Windows, use `venv\Scripts\activate`
   ```

3. **Install dependencies**:

   ```bash
   pip install fastapi uvicorn python-multipart sqlalchemy ics
   ```

4. **Run the API**:

   ```bash
   uvicorn main:app --reload
   ```

   - The API will start at `http://127.0.0.1:8000`. The `--reload` flag automatically restarts the server upon code changes.
   - You can browse the automatic documentation at `http://127.0.0.1:8000/docs` or `http://127.0.0.1:8000/redoc`.

## Frontend Setup

The frontend is a single HTML file that communicates with the API. You can open it directly in a browser or serve it via a simple HTTP server for same‑origin requests.

1. **Open directly** (simplest):

   - Navigate to `coursecompass/frontend` and open `index.html` in your web browser. Most browsers allow you to drag the file into a tab.
   - Some browsers restrict fetch requests from local files. If you encounter CORS issues, use the HTTP server approach below.

2. **Serve via Python’s HTTP server**:

   From the `frontend` directory run:

   ```bash
   python3 -m http.server 3000
   ```

   Then visit `http://localhost:3000/index.html` in your browser. The frontend will communicate with the API running on `http://127.0.0.1:8000` by default.

## Database and Storage

- Data is stored in a SQLite database file (`database.db`) located in the backend directory. Uploaded files are stored in the `uploads/` subdirectory.
- If you wish to reset your data, you can delete `database.db` and the `uploads/` directory. The next time you start the API, it will create a fresh database.

## Using the Application

1. Launch the backend API and frontend as described above.
2. In your browser, open the frontend. Create one or more courses using the form in the sidebar.
3. Select a course to view details, upload text-based files (plain text, Markdown, etc.), and view the generated notes. The notes are currently a simple extraction of the first 10 lines of the uploaded text.
4. Import calendar events by uploading an `.ics` file. Imported events will appear in the Events list. You can assign events to courses via the backend API (not yet implemented in the UI).

## Customization

- To change the primary accent color or branding, edit `frontend/index.html` where Tailwind is used.
- For more advanced summarization or AI features, modify `backend/main.py`:
  - Replace the `generate_notes_from_text` function with calls to a language model or other summarization service.
  - Enhance the database models to support flashcards, quizzes, or spaced repetition.

## Feedback and Contributions

This project is a minimal demonstration. Feel free to extend it for your own needs. If you find bugs or have suggestions, open an issue or submit a pull request if you plan to host the code on a version control platform.