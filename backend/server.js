const db = require("./db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const { PDFParse } = require("pdf-parse");
require("dotenv").config();
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      process.env.FRONTEND_URL
    ].filter(Boolean)
  })
);
app.use(express.json());
// REGISTER API
app.post("/api/auth/register", async (req, res) => {
  try {
    const { full_name, email, mobile, roll_number, password } = req.body;

    if (!full_name || !email || !mobile || !roll_number || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters.",
      });
    }

    const [existing] = await db.execute(
      "SELECT id FROM users WHERE email = ?",
      [email.trim().toLowerCase()]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await db.execute(
      `INSERT INTO users
       (full_name, email, mobile, roll_number, password_hash)
       VALUES (?, ?, ?, ?, ?)`,
      [
        full_name.trim(),
        email.trim().toLowerCase(),
        mobile.trim(),
        roll_number.trim(),
        passwordHash,
      ]
    );

    res.status(201).json({
      success: true,
      message: "Registration successful!",
      userId: result.insertId,
    });

  } catch (error) {
    console.error("Registration Error:", error);
    res.status(500).json({
      success: false,
      message: "Registration failed.",
    });
  }
});

// LOGIN API
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const [users] = await db.execute(
      "SELECT * FROM users WHERE email = ?",
      [email.trim().toLowerCase()]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const user = users[0];

    const passwordMatch = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      success: true,
      message: "Login successful!",
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        roll_number: user.roll_number,
      },
    });

  } catch (error) {
    console.error("Login Error:", error);
    res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
});



// Store uploaded PDF temporarily in memory
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // Maximum 5 MB
  },
  fileFilter: (req, file, callback) => {
    if (
      file.mimetype === "application/pdf" &&
      file.originalname.toLowerCase().endsWith(".pdf")
    ) {
      callback(null, true);
    } else {
      callback(new Error("Only PDF files are allowed."));
    }
  },
});

// Test API
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to DAKSHYA AI Backend!",
  });
});

// Test Gemini API
app.get("/api/test-gemini", async (req, res) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: "Say hello to DAKSHYA in one sentence.",
    });

    res.json({
      success: true,
      message: response.text,
    });
  }  catch (error) {
  console.error("Gemini Error:", error);

  res.status(500).json({
    success: false,
    message: error.message,
  });
}
});


// Generate Interview Questions using Gemini
app.post("/api/interview/generate-questions", async (req, res) => {
  try {
    const { candidateName, resumeText } = req.body;

    if (!candidateName || !resumeText) {
      return res.status(400).json({
        success: false,
        message: "Candidate name and resume text are required.",
      });
    }

    const prompt = `
You are DAKSHYA, a professional AI interviewer.

Generate exactly 10 personalized interview questions
for candidate: ${candidateName}.

Analyze this resume:
${resumeText}

Follow this exact distribution:
1. 4 Technical Knowledge questions.
2. 3 Projects and Experience questions.
3. 2 HR and Behavioural questions.
4. 1 Problem Solving question.

Rules:
- Questions must be based on the candidate's resume.
- Keep questions clear and professional.
- Avoid duplicate questions.
- Do not invent experience or skills.
- Return exactly 10 questions.

Return ONLY valid JSON in this format:
{
  "questions": [
    {
      "id": 1,
      "category": "Technical Knowledge",
      "question": "Your question here"
    }
  ]
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const result = JSON.parse(response.text);

    if (!Array.isArray(result.questions) ||
        result.questions.length !== 10) {
      throw new Error("AI did not generate exactly 10 questions.");
    }

    res.json({
      success: true,
      message: "Interview questions generated successfully!",
      candidateName,
      questions: result.questions,
    });

  } catch (error) {
    console.error("Question Generation Error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});


// Evaluate Interview Answer using Gemini
app.post("/api/interview/evaluate-answer", async (req, res) => {
  try {
    const { question, category, answer } = req.body;

    if (!question || !answer || !answer.trim()) {
      return res.status(400).json({
        success: false,
        message: "Interview question and candidate answer are required.",
      });
    }

    const prompt = `
You are DAKSHYA, a professional AI interview evaluator.

Evaluate the candidate's answer fairly.

Interview Question:
${question}

Question Category:
${category || "General"}

Candidate's Answer:
${answer}

Evaluation Rules:
- Give a score between 0 and 10.
- Evaluate relevance, technical accuracy, clarity and completeness.
- Be fair to beginner-level candidates.
- Do not award marks for incorrect information.
- Give constructive and polite feedback.
- Do not invent anything about the candidate.

Return ONLY valid JSON in this format:
{
  "score": 7,
  "strengths": "What the candidate explained well.",
  "feedback": "What could be improved.",
  "idealAnswer": "A concise example of a strong answer."
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const evaluation = JSON.parse(response.text);

    if (
      typeof evaluation.score !== "number" ||
      evaluation.score < 0 ||
      evaluation.score > 10
    ) {
      throw new Error("Invalid evaluation score received from AI.");
    }

    res.json({
      success: true,
      message: "Answer evaluated successfully!",
      evaluation,
    });

  } catch (error) {
    console.error("Answer Evaluation Error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Resume PDF extraction API
app.post("/api/resume/parse", upload.single("resume"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Please upload a PDF resume.",
    });
  }

  let parser;

  try {
    // Read PDF directly from uploaded file buffer
    parser = new PDFParse({
      data: req.file.buffer,
    });

    const result = await parser.getText();
    const extractedText = result.text.trim();

    if (!extractedText) {
      return res.status(422).json({
        success: false,
        message:
          "No readable text found. This PDF may be scanned or image-based.",
      });
    }

    res.json({
      success: true,
      message: "Resume text extracted successfully!",
      fileName: req.file.originalname,
      totalPages: result.total,
      characterCount: extractedText.length,
      resumeText: extractedText,
    });
  } catch (error) {
    console.error("PDF extraction error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to read this PDF. Please try another file.",
    });
  } finally {
    if (parser) {
      await parser.destroy();
    }
  }
});

// Handle upload errors
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      message:
        error.code === "LIMIT_FILE_SIZE"
          ? "PDF must be smaller than 5 MB."
          : error.message,
    });
  }

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  next();
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`DAKSHYA Backend running on port ${PORT}`);
});
