import { ChangeEvent, useCallback, useRef, useEffect, useState } from "react";
import { Button, Card, Form, Spinner, Alert } from "react-bootstrap";
import { AnimatedMicrophone } from "./AnimatedMicrophone";
import axios from "axios";

interface QueryInterfaceProps {
  question: string;
  onQuestionChange: (value: string) => void;
  onGenerate: () => void;
  onClear?: () => void;
  isGenerating: boolean;
}

export const QueryInterface = ({
  question,
  onQuestionChange,
  onGenerate,
  onClear,
  isGenerating,
}: QueryInterfaceProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [suggestions] = useState([
    "Show all databases",
    "Show all tables",
    "What are the top 10 records?",
    "Count total records",
    "Show table structure",
    "Find duplicates",
    "Show recent data"
  ]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleSuggestionClick = (suggestion: string) => {
    onQuestionChange(suggestion);
    textareaRef.current?.focus();
  };

  const handleTranscriptFinal = useCallback(
    (transcript: string) => {
      onQuestionChange(transcript);
    },
    [onQuestionChange]
  );

  const handleTextChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    onQuestionChange(event.target.value);
  };

  const handleClear = useCallback(() => {
    console.log('🗑️ Clear button clicked!');
    if (onClear) {
      console.log('✅ Calling onClear callback');
      onClear();
      // Focus textarea after clearing
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 0);
    } else {
      console.log('❌ onClear is not defined');
    }
  }, [onClear]);

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadMessage(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post('/api/upload-excel', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      setUploadMessage(response.data.message);
      // Clear file input
      if (fileRef.current) fileRef.current.value = '';
    } catch (error: any) {
      setUploadError(error.response?.data?.error || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  // Auto-focus textarea on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Keyboard shortcut: Ctrl+K to clear
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        if (onClear && question) {
          handleClear();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClear, question, handleClear]);

  return (
    <Card className="bg-transparent border-0 shadow-lg" style={{ backdropFilter: "blur(8px)" }}>
      <Card.Body className="p-4 p-lg-5">
          <div className="d-flex flex-column gap-3">
            <div>
              <Card.Title 
                className="fs-4 fw-semibold text-uppercase"
                style={{ 
                  color: "#ffffff",
                  textShadow: "0 1px 6px rgba(0, 0, 0, 0.4)"
                }}
              >
                Ask Your Database
              </Card.Title>
              <Card.Text 
                style={{ 
                  color: "#c0c8e0",
                  fontSize: "0.95rem"
                }}
              >
                Speak or type a business question. The AI analyst converts it into optimized SQL.
                {question && (
                  <span style={{ color: "#9aa8ff", fontSize: "0.85rem", marginLeft: "0.5rem" }}>
                    (Press Ctrl+K to clear)
                  </span>
                )}
              </Card.Text>
            </div>

            {(uploadMessage || uploadError) && (
              <Alert variant={uploadError ? "danger" : "success"} dismissible onClose={() => { setUploadMessage(null); setUploadError(null); }}>
                {uploadMessage || uploadError}
              </Alert>
            )}

            <div className="d-flex gap-3 align-items-start flex-wrap">
              <Form.Control
                as="textarea"
                ref={textareaRef}
                value={question}
                onChange={handleTextChange}
                placeholder="Example: What were the top-selling products last quarter?"
                rows={6}
                className="flex-grow-1 text-light"
                style={{
                  background: "rgba(18, 27, 48, 0.85)",
                  border: "1px solid rgba(90, 103, 243, 0.45)",
                  resize: "vertical",
                }}
              />
              <AnimatedMicrophone onTranscriptFinal={handleTranscriptFinal} />
            </div>

            <div className="d-flex gap-3 align-items-center flex-wrap">
              <Form.Control
                type="file"
                ref={fileRef}
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                disabled={isUploading}
                style={{
                  background: "rgba(18, 27, 48, 0.85)",
                  border: "1px solid rgba(90, 103, 243, 0.45)",
                  color: "#ffffff",
                  maxWidth: "300px"
                }}
              />
              <div style={{ color: "#c0c8e0", fontSize: "0.85rem" }}>
                Upload Excel (.xlsx, .xls) or CSV (.csv) file to create database and import data
              </div>
            </div>

            <div>
              <div style={{ color: "#9aa8ff", fontSize: "0.9rem", marginBottom: "0.5rem" }}>
                💡 Quick Suggestions:
              </div>
              <div className="d-flex flex-wrap gap-2">
                {suggestions.map((suggestion, idx) => (
                  <Button
                    key={idx}
                    variant="outline-primary"
                    size="sm"
                    onClick={() => handleSuggestionClick(suggestion)}
                    disabled={isGenerating}
                    style={{
                      borderColor: "rgba(90, 103, 243, 0.5)",
                      color: "#9aa8ff",
                      fontSize: "0.8rem"
                    }}
                  >
                    {suggestion}
                  </Button>
                ))}
              </div>
            </div>
            <div className="d-flex justify-content-between align-items-center gap-3">
            {onClear && question && (
              <Button
                variant="outline-light"
                size="lg"
                onClick={handleClear}
                disabled={isGenerating}
                style={{
                  borderColor: "rgba(154, 168, 255, 0.5)",
                }}
              >
                🗑️ Clear & New Query
              </Button>
            )}
            <Button
              variant="primary"
              size="lg"
              className="px-5 ms-auto"
              onClick={onGenerate}
              disabled={isGenerating || !question.trim()}
              style={{
                background: "linear-gradient(135deg, rgba(90, 103, 243, 0.85), rgba(39, 232, 167, 0.85))",
                border: "none",
              }}
            >
              {isGenerating ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Listening to AI...
                </>
              ) : (
                "Generate Query"
              )}
            </Button>
          </div>
        </div>
      </Card.Body>
    </Card>
  );
};
