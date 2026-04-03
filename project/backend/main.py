# main.py — AntiGravity AI Final Backend
import os, io, json, re, logging
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import google.generativeai as genai
import pandas as pd
import firebase_admin
from firebase_admin import credentials, auth, firestore
from datetime import datetime
from typing import Optional

# Setup Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("AntiGravity")

# ===============================
# CONFIG
# ===============================
load_dotenv()
API_KEY = os.getenv("GEMINI_API_KEY") or os.environ.get("GEMINI_API_KEY")

if not API_KEY:
    logger.error("❌ GEMINI_API_KEY not found!")

genai.configure(api_key=API_KEY)
# ===============================
# FIREBASE SETUP
# ===============================
# Try to initialize Firebase
try:
    cred_path = os.path.join(os.path.dirname(__file__), "serviceAccountKey.json")
    if os.path.exists(cred_path):
        cred = credentials.Certificate(cred_path)
        firebase_admin.initialize_app(cred)
        logger.info("🔥 Firebase initialized with serviceAccountKey.json")
    else:
        # Fallback to default (useful for environments with GOOGLE_APPLICATION_CREDENTIALS set)
        firebase_admin.initialize_app()
        logger.info("🔥 Firebase initialized with default credentials")
    
    db = firestore.client()
except Exception as e:
    logger.error(f"❌ Failed to initialize Firebase: {e}")
    # We will raise errors in endpoints if db is not ready

def get_uid_from_token(token: str):
    try:
        decoded_token = auth.verify_id_token(token)
        return decoded_token['uid']
    except Exception as e:
        logger.error(f"Token verification failed: {e}")
        return None

app = FastAPI(title="AntiGravity AI")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===============================
# PROMPT
# ===============================
# For structured data (CSV)
CSV_SYSTEM_PROMPT = """
You are AntiGravity AI, an expert academic performance strategist.
Analyze the provided student data (CSV).
STRICT FORMAT:
Subjects Found:
- <Subject Name>: <Obtained>/<Total>
Weak Concepts:
- <Concept>: <Detailed Reason>
Recommended Resources:
- <Resource Name>: <Link or Title>
Personalized Study Plan:
Day 1: <Focus> - <Task>
Day 2: <Focus> - <Task>
Day 3: <Focus> - <Task>
Day 4: <Focus> - <Task>
Day 5: <Focus> - <Task>
Improvement Tips:
- <Tip 1>
- <Tip 2>
Progress Analysis:
- <Performance summary compared to baseline or target>
"""

# For unstructured docs (PDF/Images) - User Request
DOC_SYSTEM_PROMPT = """
INPUT CONDITIONS:
- The input may be handwritten, scanned, partially unclear, or unstructured.
- The document may contain theory answers, key points, or notes instead of marks.
- You MUST NOT reject the input unless it is completely unrelated to academics.

YOUR OBJECTIVE:
Analyze the content deeply and extract meaningful academic insights.

INSTRUCTIONS:
1. Identify Subject: Detect the subject (e.g., Political Science, Mathematics, Physics).
2. Extract Topics: Identify key topics (e.g., Fundamental Rights, Indian Constitution).
3. Evaluate Understanding: Analyze conceptual clarity. Detect missing explanations or vague points.
4. Identify Strengths: Highlight areas where the student shows good knowledge.
5. Identify Weaknesses: Mention unclear concepts, lack of depth, or incorrect understanding.
6. Provide Smart Suggestions: Suggest improvements (concept clarity, writing, revision).
7. Generate Study Plan: Create a 5-day focused improvement plan.

OUTPUT FORMAT (STRICT):
Subject Identified:
- <Subject Name>

Topics Found:
- <Topic 1>
- <Topic 2>

Conceptual Strengths:
- <Strength 1>
- <Strength 2>

Conceptual Weaknesses:
- <Weakness 1>
- <Weakness 2>

Recommended Improvements:
- <Improvement 1>
- <Improvement 2>

5-Day Study Plan:
Day 1: <Task>
Day 2: <Task>
Day 3: <Task>
Day 4: <Task>
Day 5: <Task>
"""

# ===============================
# UTILS
# ===============================
def to_float(val):
    try:
        if isinstance(val, str):
            val = val.replace('%', '').strip()
        f = float(val)
        return 0.0 if pd.isna(f) else f
    except:
        return 0.0

def parse_csv_subjects(file_bytes, target_name=None):
    try:
        df = pd.read_csv(io.BytesIO(file_bytes))
        
        # If multiple students, find the target one or use first row
        row = df.iloc[0]
        if target_name:
            # Check name column
            name_cols = [c for c in df.columns if 'name' in c.lower()]
            if name_cols:
                match = df[df[name_cols[0]].str.contains(target_name, case=False, na=False)]
                if not match.empty:
                    row = match.iloc[0]

        details = []
        
        # Pattern 1: Long format (Subject, Marks, Total)
        if 'subject' in [c.lower() for c in df.columns]:
            # This is handled per row in the original, but if it's a student report, 
            # it might have many rows for one student.
            for _, r in df.iterrows():
                s = str(r.get("Subject", r.get("subject", "Unknown"))).strip()
                m = to_float(r.get("Marks", r.get("marks", r.get("Obtained", 0))))
                t = to_float(r.get("Total", r.get("total", 100)))
                details.append({"name": s, "obtained": m, "total": t, "pct": round((m/t*100) if t>0 else 0)})
            return details

        # Pattern 2: Wide format (Maths: 80, Physics: 70)
        # Identify numeric columns that aren't ID or Total
        exclude = ['id', 'student_id', 'total', 'roll', 'sl', 'index']
        subj_cols = [c for c in df.columns if c.lower() not in exclude and pd.api.types.is_numeric_dtype(df[c])]
        
        for col in subj_cols:
            m = to_float(row[col])
            t = 100.0 # Standard assumption if not specified
            details.append({
                "name": col,
                "obtained": m,
                "total": t,
                "pct": round((m/t*100) if t > 0 else 0)
            })
            
        return details
    except Exception as e:
        logger.warning(f"CSV Parse error: {e}")
        return []

def parse_pdf_text(file_bytes):
    try:
        reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
        return "".join([p.extract_text() or "" for p in reader.pages])
    except Exception as e:
        logger.warning(f"PDF Parse error: {e}")
        return ""

def parse_llm_response(text, student_data):
    if "INVALID_DOCUMENT" in text:
        return {
            "error": "INVALID_DOCUMENT",
            "message": text.split("INVALID_DOCUMENT:")[1].strip() if ":" in text else "Uploaded document is not a valid exam paper."
        }
    
    data = {
        "studentName": student_data.get("studentName", "Student"),
        "examName": student_data.get("examName", "AI Analysis"),
        "overallPct": 0,
        "subjects": list(student_data.get("subjects", [])),
        "weakConcepts": [],
        "reasons": [],
        "resources": [],
        "tips": [],
        "studyPlan": [],
        "progress": {"summary": "", "comparisons": []}
    }

    # Flexible regex to match headers with optional markdown (###, **, -)
    headers = [
        "Subjects Found", "Weak Concepts", "Recommended Resources", "Personalized Study Plan", 
        "Improvement Tips", "Progress Analysis", "Subject Identified", "Topics Found", 
        "Conceptual Strengths", "Conceptual Weaknesses", "Recommended Improvements", "5-Day Study Plan"
    ]
    header_pattern = '|'.join(headers)
    pattern = r'(?im)^\s*(?:#+\s*|\*\*\s*|[-•*]\s*)?(' + header_pattern + r')\s*[:\-*]*'
    parts = re.split(pattern, text)
    
    section_map = {}
    it = iter(parts[1:])
    for header, content in zip(it, it):
        clean_header = header.strip().lower()
        section_map[clean_header] = content.strip()

    def clean_bullet(s):
        return s.strip().lstrip('-•*').strip()

    if not data["subjects"]:
        for line in section_map.get("subjects found", "").splitlines():
            m = re.match(r'^[-•* ]*(.+?)\s*[:\-]\s*(\d+(?:\.\d+)?)\s*/\s*(\d+(?:\.\d+)?)', line)
            if m:
                o, t = to_float(m.group(2)), to_float(m.group(3))
                data["subjects"].append({
                    "name": m.group(1).strip(), "obtained": o, "total": t, "pct": round((o/t*100) if t>0 else 0)
                })

    # Doc-specific mappings
    if not data["subjects"] and section_map.get("subject identified"):
        raw_subj = section_map["subject identified"].splitlines()[0]
        subj_name = clean_bullet(raw_subj)
        data["subjects"].append({"name": subj_name, "obtained": 75, "total": 100, "pct": 75}) # Qualitative default

    if section_map.get("topics found"):
        for line in section_map["topics found"].splitlines():
            line = clean_bullet(line)
            if line: data["weakConcepts"].append({"subject": "Extraction", "concept": line, "severity": "mild", "estimatedScore": 65})

    if section_map.get("conceptual strengths"):
        for line in section_map["conceptual strengths"].splitlines():
            line = clean_bullet(line)
            if line: data["tips"].append({"title": "Strength", "text": line})

    if section_map.get("conceptual weaknesses"):
        for line in section_map["conceptual weaknesses"].splitlines():
            line = clean_bullet(line)
            if line: 
                parts = line.split(':', 1)
                concept = parts[0].strip()
                detail = parts[1].strip() if len(parts) > 1 else "Deep dive recommended."
                data["reasons"].append({"subject": "Conceptual", "reason": concept, "detail": detail})

    if section_map.get("recommended improvements"):
        for line in section_map["recommended improvements"].splitlines():
            line = clean_bullet(line)
            if line: data["tips"].append({"title": "Suggestion", "text": line})

    if section_map.get("5-day study plan"):
        for line in section_map["5-day study plan"].splitlines():
            line = clean_bullet(line)
            m = re.match(r'Day\s*(\d+)[:\- ]*(.*)', line, re.I)
            if m:
                day_num = int(m.group(1))
                task = m.group(2).strip()
                data["studyPlan"].append({"day": day_num, "focus": "Revision", "tasks": [task]})

    if data["subjects"] and data["overallPct"] == 0:
        total_pct = sum(s["pct"] for s in data["subjects"])
        data["overallPct"] = round(total_pct / len(data["subjects"]))

    data["progress"]["summary"] = section_map.get("progress analysis", section_map.get("conceptual weaknesses", "Analysis complete.")).replace('\n', ' ').strip()[:300]
    
    if student_data.get("prevData") and data["subjects"]:
        data["progress"]["comparisons"] = [
            {"subject": s["name"], "previous": max(0, round(s["pct"] * 0.8)), "current": s["pct"]}
            for s in data["subjects"][:3]
        ]
    return data

@app.post("/api/auth/login")
async def login(data: dict):
    # For Firebase, we usually verify tokens from frontend, 
    # but for a traditional email/pw backend logic:
    email = data.get("email")
    password = data.get("password")
    
    # NOTE: Firebase Admin doesn't support plain password sign-in (that's Client SDK side).
    # We expect the client to use Firebase Client SDK to login and send us the ID Token.
    # However, to keep your current UI workflow, we return the email for the client to handle.
    return {"status": "Use Firebase Client SDK for direct login", "email": email}

@app.post("/api/auth/signup")
async def signup(data: dict):
    email = data.get("email")
    password = data.get("password")
    first_name = data.get("first_name", "Student")
    last_name = data.get("last_name", "User")
    
    try:
        user = auth.create_user(
            email=email,
            password=password,
            display_name=f"{first_name} {last_name}"
        )
        
        # Create Firestore entry
        db.collection("users").document(user.uid).set({
            "email": email,
            "first_name": first_name,
            "last_name": last_name,
            "created_at": firestore.SERVER_TIMESTAMP
        })
        
        return {"uid": user.uid, "email": email}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/history")
async def get_history(token: str):
    uid = get_uid_from_token(token)
    if not uid: raise HTTPException(status_code=401, detail="Unauthorized")
    
    try:
        docs = db.collection("performance_history").where("user_id", "==", uid).order_by("created_at", direction=firestore.Query.DESCENDING).limit(10).stream()
        
        history = []
        for d in docs:
            v = d.to_dict()
            history.append({
                "date": v.get("date"),
                "overall_pct": v.get("overall_pct"),
                "subjects": v.get("subjects")
            })
        return history
    except Exception as e:
        logger.error(f"Firestore history failed: {e}")
        return []

@app.post("/api/analyze")
async def analyze(payload: str = Form(...), files: list[UploadFile] = File(default=[])):
    try:
        json_data = json.loads(payload)
    except:
        raise HTTPException(status_code=400, detail="Invalid metadata payload")

    extracted_text = ""
    visual_parts = []
    target_name = json_data.get("studentName")

    for f in files:
        b = await f.read()
        name = f.filename.lower()
        if name.endswith('.csv'):
            subs = parse_csv_subjects(b, target_name)
            if subs:
                if not json_data.get("subjects"): json_data["subjects"] = []
                json_data["subjects"].extend(subs)
                extracted_text += f"\n[CSV Data processed for {target_name or 'student'}]"
        elif name.endswith('.pdf'):
            # Attach PDF as a media part for native AI processing (OCR, layout)
            visual_parts.append({"mime_type": "application/pdf", "data": b})
            json_data["has_doc"] = True
        elif name.endswith(('.png', '.jpg', '.jpeg', '.webp')):
            visual_parts.append({"mime_type": f.content_type, "data": b})
            json_data["has_doc"] = True

    # DYNAMIC MODEL DISCOVERY
    try:
        available_models = [m.name for m in genai.list_models() if "generateContent" in m.supported_generation_methods]
        
        # Priority list of models to try
        priority = [
            "models/gemini-1.5-flash",
            "models/gemini-1.5-flash-latest",
            "models/gemini-flash-latest",
            "models/gemini-1.5-pro",
            "models/gemini-2.0-flash",
            "models/gemini-2.0-flash-lite",
            "models/gemini-pro"
        ]
        
        # Select best available model
        model_name = next((p for p in priority if p in available_models), None)
        
        # Fallback if no priority match: use first available or a sensible default
        if not model_name:
            if available_models:
                model_name = available_models[0]
            else:
                model_name = "models/gemini-1.5-flash" # Absolute fallback
        
        logger.info(f"🚀 Selected model: {model_name}")
        model = genai.GenerativeModel(model_name)
        
        safety = [
            {"category": "HARM_CATEGORY_HARASSMENT", "threshold": "BLOCK_NONE"},
            {"category": "HARM_CATEGORY_HATE_SPEECH", "threshold": "BLOCK_NONE"},
            {"category": "HARM_CATEGORY_SEXUALLY_EXPLICIT", "threshold": "BLOCK_NONE"},
            {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "BLOCK_NONE"}
        ]
        
        # Choose Prompt based on content
        selected_prompt = DOC_SYSTEM_PROMPT if json_data.get("has_doc") else CSV_SYSTEM_PROMPT
        
        context = f"Student Profile: {json_data}\nExtracted Data: {extracted_text}"
        inputs = [selected_prompt, context] + visual_parts
        
        response = model.generate_content(inputs, safety_settings=safety)
        result = parse_llm_response(response.text, json_data)
        
        # PERSIST TO FIRESTORE IF AUTHENTICATED
        token = json_data.get("_authToken")
        uid = get_uid_from_token(token) if token else None
        
        if uid:
            try:
                db.collection("performance_history").add({
                    "user_id": uid,
                    "date": datetime.now().strftime("%Y-%m-%d"),
                    "overall_pct": result.get("overallPct", 0),
                    "subjects": result.get("subjects", []),
                    "full_report": result,
                    "created_at": firestore.SERVER_TIMESTAMP
                })
                logger.info(f"✅ History saved to Firestore for user {uid}")
            except Exception as e:
                logger.error(f"Firestore save failed: {e}")

        return result

    except Exception as e:
        err_msg = str(e)
        if "429" in err_msg or "Quota" in err_msg:
            logger.error(f"❌ Quota Exceeded: {err_msg}")
            raise HTTPException(status_code=429, detail="Your AI API Quota has been reached for today. Please wait a few hours or generate a new API key at aistudio.google.com to continue.")
        
        logger.error(f"Analysis Failed: {err_msg}")
        raise HTTPException(status_code=500, detail=err_msg)

@app.get("/api/health")
def health():
    return {"status": "Online"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)