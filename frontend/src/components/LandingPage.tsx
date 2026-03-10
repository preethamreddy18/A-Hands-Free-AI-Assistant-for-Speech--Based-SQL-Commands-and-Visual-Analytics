import { motion } from "framer-motion";
import { Button, Container, Row, Col, Card } from "react-bootstrap";

interface LandingPageProps {
  onStart: () => void;
}

const cardVariants = {
  hidden: { opacity: 0, y: 25 },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.25 + index * 0.12, duration: 0.6, ease: "easeOut" },
  }),
};

const featureCards = [
  {
    title: "Speak Naturally",
    description: "Ask business questions with your voice. Let the AI do the interpretation and heavy lifting.",
  },
  {
    title: "Approve Every Query",
    description: "Review the generated SQL, stay in control, and run it safely against your warehouse.",
  },
  {
    title: "Visual Insights",
    description: "Instant charts, metrics, and tables tuned to your results for decision-ready storytelling.",
  },
];

export const LandingPage = ({ onStart }: LandingPageProps) => {
  return (
    <div className="landing-hero d-flex align-items-center justify-content-center text-light">
      <div className="landing-overlay" />
      <Container className="position-relative">
        <Row className="align-items-center g-5">
          <Col lg={6}>
            <motion.div initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
              <motion.h1
                className="display-3 fw-bold mb-4"
                style={{ 
                  color: "#ffffff", 
                  textShadow: "0 2px 12px rgba(0, 0, 0, 0.6), 0 0 30px rgba(90, 103, 243, 0.4)" 
                }}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.9 }}
              >
                Voice-Driven SQL Intelligence
              </motion.h1>
              <motion.p
                className="lead mb-4"
                style={{ 
                  color: "#e0e6ff", 
                  textShadow: "0 1px 8px rgba(0, 0, 0, 0.5)",
                  fontSize: "1.25rem",
                  lineHeight: "1.8"
                }}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.9 }}
              >
                Ask questions the way you think. Our AI analyst transforms speech into SQL, secures your approvals, and
                delivers visual analytics on the fly.
              </motion.p>
              <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
                <Button
                  size="lg"
                  className="px-5 py-3 text-uppercase fw-semibold"
                  style={{
                    background: "linear-gradient(135deg, rgba(90, 103, 243, 0.95), rgba(39, 232, 167, 0.95))",
                    border: "none",
                  }}
                  onClick={onStart}
                >
                  Get Started
                </Button>
              </motion.div>
            </motion.div>
          </Col>
          <Col lg={6}>
            <Row className="g-4">
              {featureCards.map((card, index) => (
                <Col sm={6} key={card.title}>
                  <motion.div custom={index} initial="hidden" animate="visible" variants={cardVariants}>
                    <Card
                      className="bg-transparent text-light h-100 border-0 shadow-lg"
                      style={{ 
                        backdropFilter: "blur(12px)", 
                        borderRadius: "18px",
                        backgroundColor: "rgba(18, 27, 48, 0.75)",
                        border: "1px solid rgba(90, 103, 243, 0.3)"
                      }}
                    >
                      <Card.Body className="p-4">
                        <Card.Title 
                          className="h5 mb-3 text-uppercase" 
                          style={{ 
                            letterSpacing: "0.08em",
                            color: "#ffffff",
                            textShadow: "0 1px 6px rgba(0, 0, 0, 0.4)"
                          }}
                        >
                          {card.title}
                        </Card.Title>
                        <Card.Text 
                          style={{ 
                            color: "#d0d8ff",
                            fontSize: "0.95rem",
                            lineHeight: "1.6"
                          }}
                        >
                          {card.description}
                        </Card.Text>
                      </Card.Body>
                    </Card>
                  </motion.div>
                </Col>
              ))}
            </Row>
          </Col>
        </Row>
      </Container>
      <div className="landing-backdrop" />
    </div>
  );
};
