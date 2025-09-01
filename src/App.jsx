import React, { useMemo, useState } from "react";
import "./App.css"; 

// --- Utilities ---
const decodeHTML = (str) => {
  if (!str) return "";
  const txt = typeof window !== "undefined" ? document.createElement("textarea") : null;
  if (!txt) return str;
  txt.innerHTML = str;
  return txt.value;
};

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// --- Static category options from OpenTDB ---
const CATEGORY_OPTIONS = [
  { id: 9, name: "General Knowledge" },
  { id: 17, name: "Science & Nature" },
  { id: 21, name: "Sports" },
  { id: 23, name: "History" },
  { id: 22, name: "Geography" },
  { id: 12, name: "Music" },
];

// --- Parent App ---
export default function App() {
  const [formData, setFormData] = useState({ name: "", category: "", difficulty: "" });
  const [stage, setStage] = useState("home");
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [question, setQuestion] = useState(null);
  const [selected, setSelected] = useState("");
  const [answerError, setAnswerError] = useState("");
  const [isCorrect, setIsCorrect] = useState(null);

  const startOver = () => {
    setStage("home");
    setApiError("");
    setLoading(false);
    setQuestion(null);
    setSelected("");
    setAnswerError("");
    setIsCorrect(null);
  };

  const fetchQuestion = async () => {
    setLoading(true);
    setApiError("");
    setSelected("");
    try {
      const params = new URLSearchParams({ amount: "1", type: "multiple" });
      if (formData.category) params.set("category", String(formData.category));
      if (formData.difficulty) params.set("difficulty", formData.difficulty);
      const url = `https://opentdb.com/api.php?${params.toString()}`;

      const res = await fetch(url);
      if (res.status === 429) {
        throw new Error("Too many requests. Wait and retry.");
      }
      if (!res.ok) {
        throw new Error(`Network error: ${res.status}`);
      }
      const data = await res.json();
      if (data.response_code !== 0 || !data.results || !data.results[0]) {
        throw new Error("No questions found for that category/difficulty.");
      }
      const q = data.results[0];
      const correct = decodeHTML(q.correct_answer);
      const answers = shuffle([correct, ...q.incorrect_answers.map(decodeHTML)]);
      setQuestion({ prompt: decodeHTML(q.question), answers, correct });
      setStage("question");
    } catch (e) {
      setApiError(e.message || "Something went wrong fetching the question.");
      setStage("question");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = (e) => {
    e.preventDefault();
    if (!selected) {
      setAnswerError("Please choose an answer.");
      return;
    }
    setAnswerError("");
    setIsCorrect(selected === question.correct);
    setStage("result");
  };

  return (
    <div className="app-container">
      <div className="card">
        {stage === "home" && (
          <HomeForm formData={formData} setFormData={setFormData} onSubmit={fetchQuestion} />
        )}
        {stage === "question" && (
          <QuestionForm
            name={formData.name}
            loading={loading}
            apiError={apiError}
            question={question}
            selected={selected}
            setSelected={setSelected}
            answerError={answerError}
            onSubmit={handleSubmitAnswer}
            onBack={startOver}
          />
        )}
        {stage === "result" && (
          <Results
            name={formData.name}
            isCorrect={isCorrect}
            correctAnswer={question?.correct}
            onRestart={startOver}
          />
        )}
      </div>
    </div>
  );
}

// --- Home Page / Config Form ---
function HomeForm({ formData, setFormData, onSubmit }) {
  const [formError, setFormError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.category || !formData.difficulty) {
      setFormError("All fields are required.");
      return;
    }
    setFormError("");
    await onSubmit();
  };

  return (
    <section>
      <header className="header">
        <h1>Knowledge Check – Mini Quiz</h1>
        <p>Welcome! Configure your quiz and let's test your skills. 🧠</p>
        <details>
          <summary>How it works</summary>
          <ol>
            <li>Enter your first name.</li>
            <li>Select a question category and difficulty.</li>
            <li>Submit to get one multiple-choice question.</li>
            <li>Choose an answer and submit to see your results.</li>
            <li>Start over to try another question.</li>
          </ol>
        </details>
      </header>

      <form onSubmit={handleSubmit} className="form">
        <div className="form-group">
          <label htmlFor="name">First Name</label>
          <input id="name" name="name" type="text" value={formData.name} onChange={handleChange} />
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="category">Category</label>
            <select id="category" name="category" value={formData.category} onChange={handleChange}>
              <option value="">Select a category…</option>
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="difficulty">Difficulty</label>
            <select id="difficulty" name="difficulty" value={formData.difficulty} onChange={handleChange}>
              <option value="">Select difficulty…</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>

        {formError && <p className="error">{formError}</p>}

        <button type="submit" className="btn">Get Question</button>
      </form>
    </section>
  );
}

// --- Question Form ---
function QuestionForm({ name, loading, apiError, question, selected, setSelected, answerError, onSubmit, onBack }) {
  const content = useMemo(() => {
    if (loading) return <p>Fetching your question…</p>;
    if (apiError) return <div><p className="error">{apiError}</p><button onClick={onBack}>Back</button></div>;
    if (!question) return <div><p>No question available.</p><button onClick={onBack}>Back</button></div>;

    return (
      <form onSubmit={onSubmit} className="form">
        <header>
          <h2>Good luck{name ? `, ${name}` : ""}! ✨</h2>
          <p>Choose the correct answer below.</p>
        </header>

        <div className="question-box">
          <p>{question.prompt}</p>
        </div>

        <fieldset className="answers">
          {question.answers.map((ans, idx) => (
            <label key={idx} className="answer-option">
              <input
                type="radio"
                name="answer"
                value={ans}
                checked={selected === ans}
                onChange={(e) => setSelected(e.target.value)}
              />
              <span>{ans}</span>
            </label>
          ))}
        </fieldset>

        {answerError && <p className="error">{answerError}</p>}

        <div className="btn-group">
          <button type="submit" className="btn">Submit Answer</button>
          <button type="button" onClick={onBack} className="btn-secondary">Start Over</button>
        </div>
      </form>
    );
  }, [loading, apiError, question, selected, answerError, name, onSubmit, onBack,setSelected]);

  return (
    <section>
      <h1>Your Question</h1>
      {content}
    </section>
  );
}

// --- Results Section ---
function Results({ name, isCorrect, correctAnswer, onRestart }) {
  return (
    <section className="results">
      <h1>Results</h1>
      {isCorrect ? (
        <p>{name ? `${name}, y` : "Y"}ou got it right! 🎉</p>
      ) : (
        <div>
          <p>{name ? `${name}, t` : "T"}hat wasn't correct.</p>
          {correctAnswer && <p>Correct answer: <strong>{correctAnswer}</strong></p>}
        </div>
      )}
      <button onClick={onRestart} className="btn">Get Another Question</button>
    </section>
  );
}
