import { useCallback, useMemo, useState } from "react";
import axios, { AxiosError } from "axios";
import { Alert, Col, Container, Row, Spinner } from "react-bootstrap";
import { motion } from "framer-motion";
import { QueryInterface } from "./components/QueryInterface";
import { SqlConfirmationModal } from "./components/SqlConfirmationModal";
import { DataVisualizer } from "./components/DataVisualizer";
import { LandingPage } from "./components/LandingPage";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || "http://localhost:5000";

// Configure axios defaults
axios.defaults.baseURL = API_BASE_URL;

const motionVariants = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
};

const pageVariants = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0 },
};

interface QueryResult {
  columns?: string[];
  rows?: Array<Array<string | number | null>>;
  affected_rows?: number;
  message?: string;
  query_type?: string;
}

function App() {
  const [hasStarted, setHasStarted] = useState(false);
  const [question, setQuestion] = useState("");
  const [sqlQuery, setSqlQuery] = useState("");
  const [queryResult, setQueryResult] = useState<QueryResult>({ columns: [], rows: [] });
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const resetError = useCallback(() => setError(null), []);

  const handleClearQuery = useCallback(() => {
    console.log('🔄 handleClearQuery called in App.tsx');
    setQuestion("");
    setSqlQuery("");
    setQueryResult({ columns: [], rows: [] });
    setError(null);
    setSuccessMessage(null);
    console.log('✅ State cleared successfully');
  }, []);

  const handleQuestionChange = useCallback((value: string) => {
    console.log('📝 Question changed to:', value);
    setQuestion(value);
  }, []);

  const handleGenerateAnother = useCallback(() => {
    setShowModal(false);
    setSqlQuery("");
    // Keep the question so user can modify it
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!question.trim()) {
      return;
    }

    resetError();
    setSuccessMessage(null);
    setIsGenerating(true);
    setSqlQuery("");
    setQueryResult({ columns: [], rows: [] });
    
    try {
      const { data } = await axios.post<{ sql_query: string }>(
        `${API_BASE_URL}/api/generate-sql`, 
        { question },
        {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache'
          }
        }
      );
      setSqlQuery(data.sql_query);
      setShowModal(true);
    } catch (err: unknown) {
      let message = "Failed to generate SQL query. Please check your backend connection.";
      if (axios.isAxiosError(err)) {
        const axiosErr = err as AxiosError<{ error?: string }>;
        if (axiosErr.response?.data?.error) {
          message = axiosErr.response.data.error;
        } else if (axiosErr.code === 'ERR_NETWORK') {
          message = "Cannot connect to backend server. Please ensure Flask is running on port 5000.";
        } else {
          message = `Request failed: ${axiosErr.message}`;
        }
      } else if (err instanceof Error) {
        message = err.message;
      }
      setError(message);
    } finally {
      setIsGenerating(false);
    }
  }, [question, resetError]);

  const handleExecute = useCallback(async () => {
    if (!sqlQuery) {
      return;
    }
    resetError();
    setIsExecuting(true);
    try {
      const { data } = await axios.post<QueryResult>(`${API_BASE_URL}/api/execute-sql`, {
        query: sqlQuery,
      });
      
      // Handle different response types
      if (data.columns && data.rows) {
        // SELECT query result (including multi-query with SELECT)
        setQueryResult({ columns: data.columns, rows: data.rows });
        setShowModal(false);
        
        // Show multi-query messages if present
        if ((data as any).multi_query && (data as any).messages) {
          const messages = (data as any).messages as string[];
          setSuccessMessage(messages.join('\n'));
          setTimeout(() => setSuccessMessage(null), 6000);
        } else if (data.rows.length === 0) {
          setSuccessMessage("Query executed successfully but returned no results.");
          setTimeout(() => setSuccessMessage(null), 3000);
        }
      } else if (data.message) {
        // Write query result (INSERT, UPDATE, DELETE, CREATE, etc.)
        setQueryResult({ 
          affected_rows: data.affected_rows, 
          message: data.message,
          query_type: data.query_type,
          columns: [],
          rows: []
        });
        setShowModal(false);
        setSuccessMessage(data.message);
        setTimeout(() => setSuccessMessage(null), 6000);
      }
    } catch (err: unknown) {
      let message = "Failed to execute SQL query.";
      if (axios.isAxiosError(err)) {
        const axiosErr = err as AxiosError<{ error?: string }>;
        if (axiosErr.response?.data?.error) {
          message = `Database Error: ${axiosErr.response.data.error}`;
        } else if (axiosErr.code === 'ERR_NETWORK') {
          message = "Cannot connect to backend server. Please ensure Flask is running on port 5000.";
        } else {
          message = `Request failed: ${axiosErr.message}`;
        }
      } else if (err instanceof Error) {
        message = err.message;
      }
      setError(message);
      setShowModal(false);
    } finally {
      setIsExecuting(false);
    }
  }, [sqlQuery, resetError]);

  const headerSubtitle = useMemo(
    () =>
      "Speak to your data warehouse. Review the SQL. Approve and visualize instant insights, all in a single, immersive workspace.",
    []
  );

  const handleStart = useCallback(() => {
    setHasStarted(true);
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 150);
  }, []);

  const workspace = (
    <motion.div
      key="workspace"
      className="flex-grow-1 d-flex"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      <Container fluid className="py-5 px-4 px-lg-5">
        <Row className="g-4 align-items-stretch" style={{ minHeight: "100%" }}>
          <Col lg={6} className="d-flex">
            <motion.div variants={motionVariants} initial="initial" animate="animate" className="w-100">
              <div className="mb-4">
                <motion.h1
                  className="display-5 fw-bold mb-3"
                  style={{ 
                    color: "#ffffff", 
                    textShadow: "0 2px 10px rgba(0, 0, 0, 0.5), 0 0 25px rgba(90, 103, 243, 0.3)" 
                  }}
                  initial={{ opacity: 0, y: -15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 }}
                >
                  AI SQL Analyst
                </motion.h1>
                <motion.p
                  className="lead"
                  style={{ 
                    color: "#d0d8ff", 
                    textShadow: "0 1px 6px rgba(0, 0, 0, 0.4)",
                    fontSize: "1.1rem"
                  }}
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                >
                  {headerSubtitle}
                </motion.p>
              </div>

              {error && (
                <Alert variant="danger" onClose={() => setError(null)} dismissible>
                  {error}
                </Alert>
              )}

              {successMessage && (
                <Alert variant="success" onClose={() => setSuccessMessage(null)} dismissible>
                  {successMessage}
                </Alert>
              )}

              <QueryInterface
                question={question}
                onQuestionChange={handleQuestionChange}
                onGenerate={handleGenerate}
                onClear={handleClearQuery}
                isGenerating={isGenerating}
              />
            </motion.div>
          </Col>

          <Col lg={6} className="d-flex">
            <motion.div
              className="w-100"
              variants={motionVariants}
              initial="initial"
              animate="animate"
              transition={{ delay: 0.2 }}
            >
              <div className="d-flex flex-column h-100 gap-3">
                <motion.div
                  className="p-3 rounded-3"
                  style={{ background: "rgba(18, 27, 48, 0.75)", border: "1px solid rgba(90, 103, 243, 0.4)" }}
                  initial={{ opacity: 0.4 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                >
                  <div className="d-flex justify-content-between align-items-center">
                    <div className="flex-grow-1">
                      <div className="text-uppercase small mb-1" style={{ color: "#9aa8ff", fontSize: "0.75rem", letterSpacing: "0.05em" }}>
                        Proposed SQL
                      </div>
                      <div 
                        className="fw-medium" 
                        style={{ 
                          color: sqlQuery ? "#27e8a7" : "#7a8299",
                          fontSize: "0.9rem",
                          wordBreak: "break-word",
                          fontFamily: "monospace"
                        }}
                      >
                        {sqlQuery || "No query generated yet"}
                      </div>
                    </div>
                    {(isGenerating || isExecuting) && <Spinner animation="border" variant="light" size="sm" className="ms-3" />}
                  </div>
                </motion.div>

                <div className="flex-grow-1">
                  <DataVisualizer data={queryResult} />
                </div>
              </div>
            </motion.div>
          </Col>
        </Row>
      </Container>
    </motion.div>
  );

  return (
    <>
      {!hasStarted ? (
        <motion.div
          key="landing"
          variants={pageVariants}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <LandingPage onStart={handleStart} />
        </motion.div>
      ) : (
        workspace
      )}

      <SqlConfirmationModal
        show={showModal}
        sqlQuery={sqlQuery}
        isExecuting={isExecuting}
        onCancel={() => setShowModal(false)}
        onConfirm={handleExecute}
        onGenerateAnother={handleGenerateAnother}
      />
    </>
  );
}

export default App;
