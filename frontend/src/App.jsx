import { useState, useRef, useEffect } from "react";
import {
  BrainCircuit,
  FileText,
  Mic,
  ArrowRight,
  ArrowLeft,
  Moon,
  Sun,
  Sparkles,
  ShieldCheck,
  Target,
  Upload,
  User,
  Hash,
  CheckCircle,
} from "lucide-react";

import "./App.css";

function App() {
  
  const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

  
  const [darkMode, setDarkMode] = useState(false);
  const [currentPage, setCurrentPage] = useState("home");
  // Authentication states
const [isLoggedIn, setIsLoggedIn] = useState(false);
const [authPage, setAuthPage] = useState("login");

const [fullName, setFullName] = useState("");
const [email, setEmail] = useState("");
const [mobile, setMobile] = useState("");
const [password, setPassword] = useState("");

const [authMessage, setAuthMessage] = useState("");
const [isAuthLoading, setIsAuthLoading] = useState(false);
const [authToken, setAuthToken] = useState("");

  const [candidateName, setCandidateName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [resume, setResume] = useState(null);
  const [message, setMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [extractedResumeText, setExtractedResumeText] = useState("");
  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  // Voice interview states
const [voiceStatus, setVoiceStatus] = useState("idle");
const [answerTimeLeft, setAnswerTimeLeft] = useState(6);
const [spokenAnswer, setSpokenAnswer] = useState("");
const [interviewAnswers, setInterviewAnswers] = useState([]);
const [evaluationResults, setEvaluationResults] = useState([]);
const [isEvaluating, setIsEvaluating] = useState(false);
const recognitionRef = useRef(null);
const answerTimerRef = useRef(null);
const silenceTimerRef = useRef(null);
const gapCountdownRef = useRef(null);
const answerStartedRef = useRef(false);

  // Device check states
  const videoRef = useRef(null);
  
  const [micReady, setMicReady] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);
  const [focusStatus, setFocusStatus] = useState("focused");
  const [deviceCheckPassed, setDeviceCheckPassed] = useState(false);

  // Interview security states
  const [tabViolations, setTabViolations] = useState(0);
  const [interviewCancelled, setInterviewCancelled] = useState(false);
  const [isInterviewActive, setIsInterviewActive] = useState(false);
  const isInterviewActiveRef = useRef(false);
  const evaluationStartedRef = useRef(false);
  const welcomeIntroPlayedRef = useRef(false);
  const [securityWarning, setSecurityWarning] = useState("");
  useEffect(() => {
  if (videoRef.current && cameraStream) {
    videoRef.current.srcObject = cameraStream;
  }
 }, [cameraStream, currentPage]);

useEffect(() => {
  if (
  currentPage === "interview" &&
  !interviewCancelled &&
  generatedQuestions.length > 0
) {
 if (!welcomeIntroPlayedRef.current) {
  welcomeIntroPlayedRef.current = true;

  playWelcomeIntroduction().then(() => {
    startAutomatedQuestion();
  });
} else if (currentQuestionIndex < generatedQuestions.length) {
  startAutomatedQuestion();
} else {
  evaluateAllAnswers();
}

  }

  return () => {
    clearTimeout(answerTimerRef.current);
    clearTimeout(silenceTimerRef.current);
  };
}, [
  currentPage,
  currentQuestionIndex,
  interviewCancelled,
  generatedQuestions.length
]);
useEffect(() => {
  if (currentPage !== "interview" || interviewCancelled) {
    return;
  }

  let timer;

  const changeFocusStatus = () => {
    const randomStatus =
      Math.random() < 0.5 ? "focused" : "warning";

    setFocusStatus(randomStatus);

    const randomDelay =
      Math.floor(Math.random() * 2 + 7) * 1000;

    timer = setTimeout(changeFocusStatus, randomDelay);
  };

  changeFocusStatus();

  return () => clearTimeout(timer);
}, [currentPage, interviewCancelled]);



async function checkDevices() {
  try {
    setSecurityWarning("");

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: true,
    });
    

    // Check microphone
    const audioTrack = stream.getAudioTracks()[0];
    setMicReady(!!audioTrack && audioTrack.readyState === "live");

    // Check camera
    const videoTrack = stream.getVideoTracks()[0];
    setCameraReady(!!videoTrack && videoTrack.readyState === "live");

    // Keep camera stream for live preview
    setCameraStream(stream);

    setDeviceCheckPassed(
      !!audioTrack &&
      audioTrack.readyState === "live" &&
      !!videoTrack &&
      videoTrack.readyState === "live"
    );

  } catch (error) {
    console.error("Device Check Error:", error);
    setMicReady(false);
    setCameraReady(false);
    setDeviceCheckPassed(false);
    setSecurityWarning(
      "Please allow microphone and camera permissions to continue."
    );
  }
}

async function startInterview() {
  if (!deviceCheckPassed || !micReady || !cameraReady) {
    setSecurityWarning(
      "Please complete microphone and camera checks first."
    );
    return;
  }

  try {
    isInterviewActiveRef.current = true;
    await document.documentElement.requestFullscreen();

    setInterviewCancelled(false);
    setTabViolations(0);
    setSecurityWarning("");
    setIsInterviewActive(true);
    
    setCurrentPage("interview");
  } catch (error) {
    console.error("Fullscreen Error:", error);
    isInterviewActiveRef.current = false;
    setSecurityWarning(
      "Fullscreen permission is required to start the interview."
    );
  }
}


function registerViolation(reason) {
  const nextCount = tabViolations + 1;

  setTabViolations(nextCount);

  if (nextCount >= 3) {
    setInterviewCancelled(true);
    setIsInterviewActive(false);
    setSecurityWarning(
      "Interview cancelled due to 3 security violations."
    );
  } else {
    setSecurityWarning(
      `Warning ${nextCount}/2: ${reason}. Please do not leave the interview screen.`
    );
  }
}

useEffect(() => {
  function handleVisibilityChange() {
    if (
      document.hidden &&
      isInterviewActive &&
      !interviewCancelled
    ) {
      registerViolation("You switched tabs or minimized the window");
    }
  }

  document.addEventListener(
    "visibilitychange",
    handleVisibilityChange
  );

  return () => {
    document.removeEventListener(
      "visibilitychange",
      handleVisibilityChange
    );
  };
}, [isInterviewActive, interviewCancelled, tabViolations]);

useEffect(() => {
  function handleFullscreenChange() {
  if (isInterviewActiveRef.current && !document.fullscreenElement) {
    isInterviewActiveRef.current = false;

    setInterviewCancelled(true);
    setIsInterviewActive(false);

    window.speechSynthesis.cancel();

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    clearTimeout(answerTimerRef.current);
    clearTimeout(silenceTimerRef.current);

    setSecurityWarning(
      "Interview cancelled because fullscreen mode was exited."
    );
  }
}

  document.addEventListener(
    "fullscreenchange",
    handleFullscreenChange
  );

  return () => {
    document.removeEventListener(
      "fullscreenchange",
      handleFullscreenChange
    );
  };
}, [isInterviewActive]);




function speakCurrentQuestion() {
  const question = generatedQuestions[currentQuestionIndex]?.question;

  if (!question) return;

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(question);
  speech.lang = "en-IN";
  speech.rate = 0.82;
speech.pitch = 1.05;
speech.volume = 1;
  

  speech.onstart = () => {
    setVoiceStatus("speaking");
  };

  speech.onend = () => {
    setVoiceStatus("idle");
  };

  speech.onerror = () => {
    setVoiceStatus("idle");
  };

  window.speechSynthesis.speak(speech);
}

function startListeningForAnswer() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    setSecurityWarning(
      "Voice recognition is not supported. Please use Google Chrome."
    );
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.continuous = true;
  recognition.interimResults = true;

  recognitionRef.current = recognition;
  answerStartedRef.current = false;
  setSpokenAnswer("");
  setVoiceStatus("listening");

  

    
recognition.onresult = (event) => {
  let transcript = "";

  for (let i = 0; i < event.results.length; i++) {
    transcript += event.results[i][0].transcript + " ";
  }

  transcript = transcript.trim();
  setSpokenAnswer(transcript);

  if (transcript) {
    answerStartedRef.current = true;

    clearTimeout(answerTimerRef.current);
clearTimeout(silenceTimerRef.current);
clearInterval(gapCountdownRef.current);

setAnswerTimeLeft(6);

let secondsLeft = 6;

gapCountdownRef.current = setInterval(() => {
  secondsLeft -= 1;
  setAnswerTimeLeft(secondsLeft);

  if (secondsLeft <= 0) {
    clearInterval(gapCountdownRef.current);

    recognition.stop();
    setVoiceStatus("idle");

    setInterviewAnswers((previous) => [
      ...previous,
      {
        question: generatedQuestions[currentQuestionIndex]?.question,
        category: generatedQuestions[currentQuestionIndex]?.category,
        answer: transcript,
      },
    ]);

    setCurrentQuestionIndex((previous) => previous + 1);
  }
}, 1000);
  }
};


  recognition.onerror = (event) => {
    console.error("Speech recognition error:", event.error);
    setVoiceStatus("idle");
  };

  recognition.start();
}

function handleNoResponse() {
  if (answerStartedRef.current) return;

  if (recognitionRef.current) {
    recognitionRef.current.stop();
  }

  setVoiceStatus("speaking");

  const message = new SpeechSynthesisUtterance(
    "No worries! Let's move on to the next question."
  );

  message.lang = "en-IN";
  message.rate = 0.9;

  message.onend = () => {
    setVoiceStatus("idle");
    setCurrentQuestionIndex((previous) => previous + 1);
  };

  window.speechSynthesis.speak(message);
}
function playWelcomeIntroduction() {
  return new Promise((resolve) => {
    const intro = new SpeechSynthesisUtterance(
      `Hello ${candidateName}! Welcome to your interview.
      I'm DAKSHYA, and I'll be guiding you through today's interview.
      I'm here to understand your skills, projects, and problem-solving abilities.
      Don't worry, take a deep breath and give your best.
      Let's begin with your first question.`
    );

    intro.lang = "en-IN";
    intro.rate = 0.82;
    intro.pitch = 1.05;
    intro.volume = 1;

    intro.onstart = () => setVoiceStatus("speaking");

    intro.onend = () => {
      setVoiceStatus("idle");
      resolve();
    };

    intro.onerror = () => {
      setVoiceStatus("idle");
      resolve();
    };

    window.speechSynthesis.speak(intro);
  });
}
function startAutomatedQuestion() {
  const question = generatedQuestions[currentQuestionIndex]?.question;

  if (!question) return;

  setSpokenAnswer("");
  answerStartedRef.current = false;
  setVoiceStatus("speaking");

  const speech = new SpeechSynthesisUtterance(question);
  speech.lang = "en-IN";
  speech.rate = 0.82;
speech.pitch = 1.05;
speech.volume = 1;

  speech.onend = () => {
    startListeningForAnswer();

    answerTimerRef.current = setTimeout(() => {
      if (!answerStartedRef.current) {
        handleNoResponse();
      }
    }, 6000);
  };

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(speech);
}

async function evaluateAllAnswers() {
  if (evaluationStartedRef.current) return;

evaluationStartedRef.current = true;
setIsEvaluating(true);
  setSecurityWarning("");
  setCurrentPage("scorecard");

  try {
    const results = [];
    console.log("SAVED INTERVIEW ANSWERS:", interviewAnswers);

    for (let i = 0; i < generatedQuestions.length; i++) {
      const currentQuestion = generatedQuestions[i];

      const savedAnswer = interviewAnswers.find(
        (item) => item.question === currentQuestion.question
      );

      // If the candidate skipped the question
      if (!savedAnswer || !savedAnswer.answer.trim()) {
        results.push({
          question: currentQuestion.question,
          category: currentQuestion.category,
          answer: "No response provided",
          score: 0,
          strengths: "No answer was provided.",
          feedback: "Try to attempt every interview question.",
          idealAnswer: "No answer submitted.",
        });

        continue;
      }

      const response = await fetch(
        `${API_BASE}/api/interview/evaluate-answer`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question: currentQuestion.question,
            category: currentQuestion.category,
            answer: savedAnswer.answer,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Answer evaluation failed.");
      }

      results.push({
        question: currentQuestion.question,
        category: currentQuestion.category,
        answer: savedAnswer.answer,
        ...data.evaluation,
      });
    }

    setEvaluationResults(results);
    console.log("Interview Evaluation Results:", results);
    setCurrentPage("scorecard");

  } catch (error) {
    console.error("Evaluation Error:", error);
    setSecurityWarning(
      "Unable to evaluate interview answers. Please try again."
    );
  } finally {
    setIsEvaluating(false);
  }
}
async function handleRegister(event) {
  event.preventDefault();

  setAuthMessage("");

  try {
    setIsAuthLoading(true);

    const response = await fetch(
      `${API_BASE}/api/auth/register`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: fullName,
          email,
          mobile,
          roll_number: rollNumber,
          password,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Registration failed.");
    }

    setAuthMessage("Registration successful! Please login.");
    setAuthPage("login");
    setPassword("");

  } catch (error) {
    setAuthMessage(error.message);
  } finally {
    setIsAuthLoading(false);
  }
}
async function handleLogin(event) {
  event.preventDefault();

  setAuthMessage("");

  try {
    setIsAuthLoading(true);

    const response = await fetch(
      `${API_BASE}/api/auth/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Login failed.");
    }

    setAuthToken(data.token);
    setIsLoggedIn(true);
    setAuthMessage("Login successful!");

    setCurrentPage("home");

  } catch (error) {
    setAuthMessage(error.message);
  } finally {
    setIsAuthLoading(false);
  }
}
  function handleResumeChange(event) {
    const selectedFile = event.target.files[0];

    if (!selectedFile) return;

    if (selectedFile.type !== "application/pdf") {
      setResume(null);
      setMessage("Please upload a PDF file only.");
      event.target.value = "";
      return;
    }

    setResume(selectedFile);
    setMessage("");
  }

  
async function handleContinue(event) {
  event.preventDefault();

  if (!candidateName.trim() || !rollNumber.trim() || !resume) {
    setMessage("Please fill in all details and upload your PDF resume.");
    return;
  }

  try {
    setIsUploading(true);
    setMessage("");

    // Step 1: Upload resume PDF
    const formData = new FormData();
    formData.append("resume", resume);

    const resumeResponse = await fetch(
      `${API_BASE}/api/resume/parse`,
      {
        method: "POST",
        body: formData,
      }
    );

    const resumeResult = await resumeResponse.json();

    if (!resumeResponse.ok || !resumeResult.success) {
      throw new Error(resumeResult.message || "Resume upload failed.");
    }

    // Step 2: Store extracted resume text
    const resumeText = resumeResult.resumeText;
    setExtractedResumeText(resumeText);

    // Step 3: Generate personalized questions using Gemini
    const questionResponse = await fetch(
      `${API_BASE}/api/interview/generate-questions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          candidateName: candidateName.trim(),
          resumeText: resumeText,
        }),
      }
    );

    const questionResult = await questionResponse.json();

    if (!questionResponse.ok || !questionResult.success) {
      throw new Error(
        questionResult.message || "Question generation failed."
      );
    }

    // Step 4: Save generated questions
    setGeneratedQuestions(questionResult.questions);

    console.log("Generated Interview Questions:", questionResult.questions);

    setMessage("Resume processed and 10 interview questions generated successfully!");
    setCurrentPage("welcome");

  } catch (error) {
    console.error("Interview Preparation Error:", error);
    setMessage(error.message || "Something went wrong. Please try again.");
  } finally {
    setIsUploading(false);
  }
}
if (!isLoggedIn) {
  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>DAKSHYA</h1>
        <p>Discover Your Potential</p>

        <h2>
          {authPage === "register" ? "Create Account" : "Welcome Back"}
        </h2>

        <form onSubmit={authPage === "register" ? handleRegister : handleLogin}>
          {authPage === "register" && (
            <>
              <input
                type="text"
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />

              <input
                type="text"
                placeholder="Roll Number"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                required
              />

              <input
                type="tel"
                placeholder="Mobile Number"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                required
              />
            </>
          )}

          <input
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit" disabled={isAuthLoading}>
            {isAuthLoading
              ? "Please wait..."
              : authPage === "register"
              ? "Register"
              : "Login"}
          </button>
        </form>

        {authMessage && <p>{authMessage}</p>}

        <p>
          {authPage === "register"
            ? "Already have an account?"
            : "Don't have an account?"}

          <button
            type="button"
            onClick={() => {
              setAuthPage(authPage === "register" ? "login" : "register");
              setAuthMessage("");
            }}
          >
            {authPage === "register" ? "Login" : "Register"}
          </button>
        </p>
      </div>
    </div>
  );
}

  return (
    <div className={`app ${darkMode ? "dark" : ""}`}>
      {/* Navigation */}
      <header className="navbar">
        <div className="logo">
          <div className="logo-icon">
            <img src="/dakshya-bot.png" alt="DAKSHYA Logo" />
          </div>
          <span>DAKSHYA</span>
        </div>

        <div className="nav-right">
          <span className="nav-label">AI Interview Platform</span>

          <button
            className="theme-button"
            onClick={() => setDarkMode(!darkMode)}
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>
      </header>

      <main>
        {currentPage === "home" ? (
          <>
            {/* Home Page */}
            <section className="hero">
              <div className="hero-content">
                <div className="announcement">
                  <Sparkles size={15} />
                  YOUR PERSONAL AI INTERVIEWER
                </div>

                <h1>
                  Discover Your
                  <br />
                  Potential with <span>DAKSHYA.</span>
                </h1>

                <p className="hero-description">
                  Experience smarter interviews with artificial
                  intelligence. Upload your resume, answer
                  personalized questions and discover your strengths.
                </p>

                <button
                  className="start-button"
                  onClick={() => {
                    setCurrentPage("details");
                    setMessage("");
                  }}
                >
                  Start Your Interview
                  <ArrowRight size={19} />
                </button>

                <div className="trust-note">
                  <ShieldCheck size={17} />
                  Simple. Smart. Personalized.
                </div>
              </div>

              <div className="hero-visual">
                <div className="visual-glow"></div>

                <div className="ai-card">
                  <div className="ai-avatar">
                    <img
                      src="/dakshya-bot.png"
                      alt="DAKSHYA AI Interviewer"
                    />
                  </div>

                  <h3>Meet Your AI Interviewer</h3>
                  <p>Ready to start your interview?</p>

                  <div className="voice-bars">
                    {[20, 35, 50, 28, 43, 60, 30, 45, 24].map(
                      (height, index) => (
                        <span
                          key={index}
                          style={{ height: `${height}px` }}
                        />
                      )
                    )}
                  </div>

                  <div className="ai-status">
                    <span></span>
                    AI Assistant Ready
                  </div>
                </div>
              </div>
            </section>

            {/* Features */}
            <section className="features">
              <div className="feature-card">
                <div className="feature-icon">
                  <FileText size={23} />
                </div>
                <h3>Resume Based Questions</h3>
                <p>
                  Get personalized interview questions based on your resume.
                </p>
              </div>

              <div className="feature-card">
                <div className="feature-icon">
                  <Mic size={23} />
                </div>
                <h3>Voice Interview</h3>
                <p>
                  Answer naturally using your microphone and experience
                  a real interview.
                </p>
              </div>

              <div className="feature-card">
                <div className="feature-icon">
                  <Target size={23} />
                </div>
                <h3>AI Evaluation</h3>
                <p>
                  Receive marks, feedback and a personalized performance
                  scorecard.
                </p>
              </div>
            </section>
          </>
        ) : currentPage === "details" ? (
          /* Candidate Details Page */
          <section className="details-section">
            <button
              className="back-button"
              onClick={() => {
                setCurrentPage("home");
                setMessage("");
              }}
            >
              <ArrowLeft size={18} />
              Back to Home
            </button>

            <div className="details-card">
              <div className="details-heading">
                <div className="details-icon">
                  <User size={27} />
                </div>

                <div>
                  <h1>Let's get to know you.</h1>
                  <p>
                    Enter your details and upload your resume to begin.
                  </p>
                </div>
              </div>

              <form onSubmit={handleContinue}>
                <label htmlFor="candidateName">Candidate Name</label>
                <div className="form-input-wrap">
                  <User size={19} />
                  <input
                    id="candidateName"
                    type="text"
                    placeholder="Enter your full name"
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    required
                  />
                </div>

                <label htmlFor="rollNumber">Roll Number</label>
                <div className="form-input-wrap">
                  <Hash size={19} />
                  <input
                    id="rollNumber"
                    type="text"
                    placeholder="Enter your roll number"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    required
                  />
                </div>

                <label>Upload Resume</label>

                <label className="upload-area" htmlFor="resume">
                  <div className="upload-icon">
                    {resume ? (
                      <CheckCircle size={30} />
                    ) : (
                      <Upload size={30} />
                    )}
                  </div>

                  <strong>
                    {resume ? resume.name : "Choose your PDF resume"}
                  </strong>

                  <span>
                    {resume
                      ? "Resume selected successfully"
                      : "PDF format only"}
                  </span>

                  <input
                    id="resume"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleResumeChange}
                  />
                </label>

                {message && (
                  <p className="form-message" role="status">
                    {message}
                  </p>
                )}

                <button
                  className="continue-button"
                  type="submit"
                  disabled={isUploading}
                  >
                  {isUploading ? "Processing Resume..." : "Continue"}

                  {!isUploading && <ArrowRight size={19} />}
                </button>
              </form>
            </div>
          </section>
        
) : currentPage === "welcome" ? (
  /* Welcome Screen */
  <section className="welcome-section">
    <div className="welcome-card">
      <div className="welcome-bot">
        <img src="/dakshya-bot.png" alt="DAKSHYA AI" />
      </div>

      <h1>
        Welcome to Your <span>Interview!</span>
      </h1>

      <p className="welcome-intro">
        Hello! I'm DAKSHYA, and I'll be guiding you through today's
        interview. I'm here to understand your skills, projects, and
        problem-solving abilities. Don't worry—take a deep breath
        and give your best. Let's begin when you're ready!
      </p>

      <div className="instructions-box">
        <h2>Before We Begin</h2>
        <ul>
          <li>Ensure your microphone is working properly.</li>
          <li>Choose a quiet environment for your interview.</li>
          <li>Listen carefully and speak clearly in your own words.</li>
          <li>Take a few seconds to think before answering.</li>
          <li>Avoid refreshing or closing the browser during the interview.</li>
        </ul>
      </div>

      <button
        className="welcome-start-button"
        onClick={() => setCurrentPage("device-check")}
        >
        Start Interview →
      </button>
    </div>
  </section>

) : currentPage === "device-check" ? (
   /* Device Check Screen */
  /* Device Check Screen */
  <section className="welcome-section">
    <div className="welcome-card">
      <h1>System <span>Check</span></h1>

      <p className="welcome-intro">
        Before starting your interview, let's check your devices.
      </p>

      <div className="instructions-box">
        <h2>Microphone Status</h2>
        <p>
          {micReady ? "Microphone is working!" : "Microphone not checked yet."}
        </p>
      </div>

      <div className="instructions-box">
        <h2>Camera Preview (Optional)</h2>
        {cameraReady ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ width: "100%", maxWidth: "400px", borderRadius: "12px" }}
          />
        ) : (
          <p>Camera not connected or not checked yet.</p>
        )}
      </div>

      {securityWarning && (
        <p className="form-message">{securityWarning}</p>
      )}

      <button
        className="welcome-start-button"
        onClick={checkDevices}
      >
        Check Microphone & Camera
      </button>

      <p style={{ marginTop: "15px" }}>
        {deviceCheckPassed
          ? "Microphone check passed!"
          : "Please complete the microphone check."}
      </p>

          {deviceCheckPassed && (
            <button
              className="welcome-start-button"
              onClick={startInterview}
              style={{ marginTop: "20px" }}
              >
              Start Interview →
            </button>
          )}

    </div>

</section>
) : currentPage === "interview" ? (
  <section className="welcome-section">
    <div className="welcome-card">
      <div className={`proctor-camera ${focusStatus}`}>
  <video
    ref={videoRef}
    autoPlay
    muted
    playsInline
  />
</div>
{focusStatus === "warning" && (
  <div className="focus-warning">
    ⚠️ Please focus on the screen. Do not move away from the camera.
  </div>
)}
      <div className={`welcome-bot ${voiceStatus}`}>
        <img src="/dakshya-bot.png" alt="DAKSHYA" />
      </div>

      <h1>DAKSHYA <span>Interview</span></h1>

      <p className="welcome-intro">
        Welcome, {candidateName}! Let's begin your interview.
      </p>

      {interviewCancelled ? (
                <div className="instructions-box">
              <h2>Interview Cancelled</h2>
            <p>
      Your interview has been cancelled because fullscreen mode was exited.
            </p>
            <p>Please contact the administrator to restart.</p>
          </div>
      ): currentQuestionIndex >= generatedQuestions.length ? (
  <div className="instructions-box">
    <h2>Interview Completed!</h2>
    <p>Thank you for participating in your DAKSHYA interview.</p>
  </div>

) : generatedQuestions.length > 0 ? (
        <>
          <div className="instructions-box">
            <h2>
              Question {currentQuestionIndex + 1} of {generatedQuestions.length}
            </h2>

            <p>
              {generatedQuestions[currentQuestionIndex]?.category}
            </p>

            <h3>
              {generatedQuestions[currentQuestionIndex]?.question}
            </h3>
          </div>
          {spokenAnswer && (
  <div className="instructions-box">
    <h2>Your Answer</h2>
    <p>{spokenAnswer}</p>

    {voiceStatus === "listening" && (
      <h3>
        You can continue speaking — Pause Timer: {answerTimeLeft}s
      </h3>
    )}
  </div>
)}
        </>
      ) : (
        <p>No interview questions available.</p>
      )}
    </div>
  </section>
) : currentPage === "scorecard" ? (
  <section className="welcome-section">
    <div className="welcome-card">
      <div className="welcome-bot">
        <img src="/dakshya-bot.png" alt="DAKSHYA" />
      </div>

      <h1>Interview <span>Scorecard</span></h1>
      {isEvaluating && (
  <div className="instructions-box">
    <h2>DAKSHYA is evaluating your answers...</h2>
    <p>
      Please wait while AI reviews your responses
      and prepares your scorecard.
    </p>
  </div>
)}
      <p className="welcome-intro">
        Congratulations, {candidateName}! Your interview evaluation is complete.
      </p>

      <div className="instructions-box">
        <h2>Candidate Details</h2>
        <p><strong>Name:</strong> {candidateName}</p>
        <p><strong>Roll Number:</strong> {rollNumber}</p>
      </div>
        {!isEvaluating && (
          <>
      <div className="instructions-box">
        <h2>Your Performance</h2>

        <h1>
          {evaluationResults.reduce(
  (total, item) => total + (Number(item.score) || 0), 0
)} / {evaluationResults.length * 10}
        </h1>

        <h2>
  {evaluationResults.length > 0
    ? (
        evaluationResults.reduce(
          (total, item) => total + (Number(item.score) || 0), 0
        ) / (evaluationResults.length * 10) * 100
      ).toFixed(1) + "%"
    : "0%"}
</h2>
      </div>

      <div className="instructions-box">
        <h2>Question-wise Evaluation</h2>

        {evaluationResults.map((item, index) => (
          <div key={index}>
            <h3>Question {index + 1}: {item.question}</h3>
            <p><strong>Category:</strong> {item.category}</p>
            <p><strong>Your Answer:</strong> {item.answer}</p>
            <p><strong>Marks:</strong> {item.score} / 10</p>
            <p><strong>Strengths:</strong> {item.strengths}</p>
            <p><strong>Feedback:</strong> {item.feedback}</p>
            <p><strong>Ideal Answer:</strong> {item.idealAnswer}</p>
            <hr />
          </div>
        ))}
      </div>

      <button onClick={() => window.print()}>
        Download / Save Scorecard as PDF
      </button>
        </>
)}
    </div>
  </section>
) : null}





        <footer>
          © 2026 DAKSHYA AI. Discover Your Potential.
        </footer>
      </main>
    </div>
  );
}

export default App;