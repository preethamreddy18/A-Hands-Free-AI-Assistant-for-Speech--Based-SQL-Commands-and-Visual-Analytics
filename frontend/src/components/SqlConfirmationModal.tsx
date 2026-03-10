import { Modal, Button } from "react-bootstrap";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

interface SqlConfirmationModalProps {
  show: boolean;
  sqlQuery: string;
  isExecuting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onGenerateAnother?: () => void;
}

export const SqlConfirmationModal = ({
  show,
  sqlQuery,
  isExecuting,
  onCancel,
  onConfirm,
  onGenerateAnother,
}: SqlConfirmationModalProps) => {
  return (
    <Modal show={show} onHide={onCancel} centered backdrop="static" size="lg">
      <Modal.Header closeButton className="bg-dark text-light border-secondary">
        <Modal.Title>Review Generated SQL</Modal.Title>
      </Modal.Header>
      <Modal.Body className="bg-dark text-light">
        <p style={{ color: "#c0c8e0", fontSize: "0.95rem" }}>
          Confirm the query before execution. Only read-only statements are permitted.
        </p>
        <div className="rounded" style={{ overflow: "hidden", border: "1px solid rgba(90, 103, 243, 0.4)" }}>
          <SyntaxHighlighter language="sql" style={oneDark} customStyle={{ margin: 0, background: "rgba(12, 21, 38, 0.95)" }}>
            {sqlQuery}
          </SyntaxHighlighter>
        </div>
      </Modal.Body>
      <Modal.Footer className="bg-dark border-secondary">
        <div className="d-flex justify-content-between w-100">
          <div>
            {onGenerateAnother && (
              <Button variant="outline-secondary" onClick={onGenerateAnother} disabled={isExecuting}>
                ← Generate Another
              </Button>
            )}
          </div>
          <div className="d-flex gap-2">
            <Button variant="outline-light" onClick={onCancel} disabled={isExecuting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={onConfirm}
              disabled={isExecuting}
              style={{
                background: "linear-gradient(135deg, rgba(90, 103, 243, 0.9), rgba(127, 90, 240, 0.9))",
                border: "none",
              }}
            >
              {isExecuting ? "Running..." : "✓ Approve & Run"}
            </Button>
          </div>
        </div>
      </Modal.Footer>
    </Modal>
  );
};
